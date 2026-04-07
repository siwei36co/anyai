import {
  getInternalPath,
  getCorsHeaders,
  errorResponse,
} from "../../utils/ai-config";

// POST /api/v1/chat/completions (OpenAI format)
export async function POST(request) {
  const headers = getCorsHeaders("POST, OPTIONS");

  // 1. Authenticate (any Bearer token accepted as per requirements)
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return errorResponse(
      "Authentication required. Use 'Authorization: Bearer <any-token>'",
      "invalid_request_error",
      401,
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
    );
  }

  const {
    model: requestedModel,
    messages,
    temperature,
    max_tokens,
    stream = false,
  } = body;
  const integrationPath = getInternalPath(requestedModel);

  console.log(
    `[OpenAI Proxy] Model: ${requestedModel} -> ${integrationPath} (Stream: ${stream})`,
  );

  try {
    // 3. Call Integration (Always non-streaming)
    const response = await fetch(integrationPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages,
        temperature: temperature || 0.7,
        max_tokens: max_tokens || 4096,
        stream: false, // CRITICAL: integration native streaming is unreliable
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[OpenAI Proxy] Integration error: ${response.status} - ${errorText}`,
      );
      return errorResponse(
        `AI Integration error: ${response.status}`,
        "api_error",
        response.status,
      );
    }

    const data = await response.json();

    // 4. Extract content
    const fullContent =
      data.choices?.[0]?.message?.content || data.result || "";
    console.log(
      `[OpenAI Proxy] Extracted content length: ${fullContent.length}`,
    );

    const created = Math.floor(Date.now() / 1000);
    const chatId = `chatcmpl-${Math.random().toString(36).substring(7)}`;

    // 5. Handle Non-Streaming Response
    if (!stream) {
      return Response.json(
        {
          id: chatId,
          object: "chat.completion",
          created,
          model: requestedModel,
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: fullContent },
              finish_reason: "stop",
            },
          ],
          usage: {
            prompt_tokens: 0,
            completion_tokens: 0,
            total_tokens: 0,
          },
        },
        { headers },
      );
    }

    // 6. Handle Pseudo-Streaming (Manual SSE)
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        const sendChunk = (chunkData) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(chunkData)}\n\n`),
          );
        };

        // First chunk (role)
        sendChunk({
          id: chatId,
          object: "chat.completion.chunk",
          created,
          model: requestedModel,
          choices: [
            { index: 0, delta: { role: "assistant" }, finish_reason: null },
          ],
        });

        // Split into chunks (3 words each)
        const parts = fullContent.split(/(\s+)/); // Preserve spaces
        const chunks = [];
        for (let i = 0; i < parts.length; i += 6) {
          // 3 words + 3 spaces = 6 parts
          chunks.push(parts.slice(i, i + 6).join(""));
        }

        for (const chunkText of chunks) {
          if (!chunkText) continue;
          sendChunk({
            id: chatId,
            object: "chat.completion.chunk",
            created,
            model: requestedModel,
            choices: [
              { index: 0, delta: { content: chunkText }, finish_reason: null },
            ],
          });
          await new Promise((r) => setTimeout(r, 20)); // Simulated natural delay
        }

        // Final chunk
        sendChunk({
          id: chatId,
          object: "chat.completion.chunk",
          created,
          model: requestedModel,
          choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        });

        // End marker
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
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
    console.error(`[OpenAI Proxy] Fatal error:`, err);
    return errorResponse(
      `Internal Server Error: ${err.message}`,
      "api_error",
      500,
    );
  }
}

// OPTIONS /api/v1/chat/completions
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders("POST, OPTIONS"),
  });
}
