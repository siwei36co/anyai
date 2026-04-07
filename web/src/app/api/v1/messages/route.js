import {
  getInternalPath,
  getCorsHeaders,
  errorResponse,
} from "../utils/ai-config";

// POST /api/v1/messages (Anthropic format)
export async function POST(request) {
  const headers = getCorsHeaders("POST, OPTIONS");

  // 1. Authenticate (any token value accepted)
  const apiKey =
    request.headers.get("x-api-key") || request.headers.get("Authorization");
  if (!apiKey) {
    return errorResponse(
      "Authentication required. Use 'x-api-key' or 'Authorization' header",
      "authentication_error",
      401,
      "anthropic",
    );
  }

  // 2. Parse body
  let body;
  try {
    body = await request.json();
  } catch (err) {
    return errorResponse(
      "Invalid JSON in request body",
      "invalid_request_error",
      400,
      "anthropic",
    );
  }

  const {
    model: requestedModel,
    messages: anthropicMessages,
    max_tokens,
    temperature,
    stream = false,
  } = body;
  const integrationPath = getInternalPath(requestedModel);

  console.log(
    `[Anthropic Proxy] Model: ${requestedModel} -> ${integrationPath} (Stream: ${stream})`,
  );

  // 3. Convert Anthropic messages to OpenAI format
  const openaiMessages = anthropicMessages.map((msg) => {
    let content = "";
    if (typeof msg.content === "string") {
      content = msg.content;
    } else if (Array.isArray(msg.content)) {
      content = msg.content
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n");
    }
    return { role: msg.role, content };
  });

  try {
    // 4. Call Integration (Always non-streaming)
    const response = await fetch(integrationPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: openaiMessages,
        temperature: temperature || 0.7,
        max_tokens: max_tokens || 4096,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[Anthropic Proxy] Integration error: ${response.status} - ${errorText}`,
      );
      return errorResponse(
        `AI Integration error: ${response.status}`,
        "api_error",
        response.status,
        "anthropic",
      );
    }

    const data = await response.json();

    // 5. Extract content
    const fullContent =
      data.choices?.[0]?.message?.content || data.result || "";
    console.log(
      `[Anthropic Proxy] Extracted content length: ${fullContent.length}`,
    );

    const messageId = `msg_${Math.random().toString(36).substring(7)}`;

    // 6. Handle Non-Streaming Response
    if (!stream) {
      return Response.json(
        {
          id: messageId,
          type: "message",
          role: "assistant",
          content: [{ type: "text", text: fullContent }],
          model: requestedModel,
          stop_reason: "end_turn",
          usage: {
            input_tokens: 0,
            output_tokens: 0,
          },
        },
        { headers },
      );
    }

    // 7. Handle Pseudo-Streaming (Anthropic SSE format)
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event, data) => {
          controller.enqueue(
            encoder.encode(
              `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
            ),
          );
        };

        // message_start
        sendEvent("message_start", {
          type: "message_start",
          message: {
            id: messageId,
            type: "message",
            role: "assistant",
            content: [],
            model: requestedModel,
          },
        });

        // content_block_start
        sendEvent("content_block_start", {
          type: "content_block_start",
          index: 0,
          content_block: { type: "text", text: "" },
        });

        // Split content (3 words per chunk)
        const parts = fullContent.split(/(\s+)/);
        const chunks = [];
        for (let i = 0; i < parts.length; i += 6) {
          chunks.push(parts.slice(i, i + 6).join(""));
        }

        for (const chunkText of chunks) {
          if (!chunkText) continue;
          sendEvent("content_block_delta", {
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text: chunkText },
          });
          await new Promise((r) => setTimeout(r, 20));
        }

        // content_block_stop
        sendEvent("content_block_stop", {
          type: "content_block_stop",
          index: 0,
        });

        // message_delta
        sendEvent("message_delta", {
          type: "message_delta",
          delta: { stop_reason: "end_turn" },
          usage: { output_tokens: 0 },
        });

        // message_stop
        sendEvent("message_stop", { type: "message_stop" });

        controller.close();
      },
    });

    return new Response(readableStream, {
      headers: {
        ...headers,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error(`[Anthropic Proxy] Fatal error:`, err);
    return errorResponse(
      `Internal Server Error: ${err.message}`,
      "api_error",
      500,
      "anthropic",
    );
  }
}

// OPTIONS /api/v1/messages
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders("POST, OPTIONS"),
  });
}
