// AI Configuration and Utilities
// This file centralizes model mapping and CORS handling for the AI API proxy.

export const MODELS = [
  // GPT Models
  {
    id: "gpt-5",
    internal: "/integrations/chat-gpt/conversationgpt4",
    created: 1712275200,
  },
  {
    id: "gpt-5-turbo",
    internal: "/integrations/chat-gpt/conversationgpt4",
    created: 1712275200,
  },
  {
    id: "chat-gpt",
    internal: "/integrations/chat-gpt/conversationgpt4",
    created: 1712275200,
  },

  // Claude Opus 4.6
  {
    id: "claude-opus-4.6",
    internal: "/integrations/anthropic-claude-opus-4-6",
    created: 1712275200,
  },
  {
    id: "claude-opus-4-6",
    internal: "/integrations/anthropic-claude-opus-4-6",
    created: 1712275200,
  },
  {
    id: "anthropic-claude-opus-4-6",
    internal: "/integrations/anthropic-claude-opus-4-6",
    created: 1712275200,
  },

  // Claude Opus 4.1
  {
    id: "claude-opus-4.1",
    internal: "/integrations/anthropic-claude-opus-4-1",
    created: 1712275200,
  },
  {
    id: "claude-opus-4-1",
    internal: "/integrations/anthropic-claude-opus-4-1",
    created: 1712275200,
  },
  {
    id: "anthropic-claude-opus-4-1",
    internal: "/integrations/anthropic-claude-opus-4-1",
    created: 1712275200,
  },

  // Claude Sonnet 4.5
  {
    id: "claude-sonnet-4.5",
    internal: "/integrations/anthropic-claude-sonnet-4-5",
    created: 1712275200,
  },
  {
    id: "claude-sonnet-4-5",
    internal: "/integrations/anthropic-claude-sonnet-4-5",
    created: 1712275200,
  },
  {
    id: "claude-4.6-sonnet",
    internal: "/integrations/anthropic-claude-sonnet-4-5",
    created: 1712275200,
  },
  {
    id: "claude-4-6-sonnet",
    internal: "/integrations/anthropic-claude-sonnet-4-5",
    created: 1712275200,
  },
  {
    id: "anthropic-claude-sonnet-4-5",
    internal: "/integrations/anthropic-claude-sonnet-4-5",
    created: 1712275200,
  },

  // Claude Sonnet 4
  {
    id: "claude-sonnet-4",
    internal: "/integrations/anthropic-claude-sonnet-4",
    created: 1712275200,
  },
  {
    id: "anthropic-claude-sonnet-4",
    internal: "/integrations/anthropic-claude-sonnet-4",
    created: 1712275200,
  },

  // Gemini 2.5 Pro
  {
    id: "gemini-2.5-pro",
    internal: "/integrations/google-gemini-2-5-pro",
    created: 1712275200,
  },
  {
    id: "gemini-2-5-pro",
    internal: "/integrations/google-gemini-2-5-pro",
    created: 1712275200,
  },
  {
    id: "google-gemini-2-5-pro",
    internal: "/integrations/google-gemini-2-5-pro",
    created: 1712275200,
  },

  // Gemini 2.5 Flash
  {
    id: "gemini-2.5-flash",
    internal: "/integrations/google-gemini-2-5-flash",
    created: 1712275200,
  },
  {
    id: "gemini-2-5-flash",
    internal: "/integrations/google-gemini-2-5-flash",
    created: 1712275200,
  },
  {
    id: "google-gemini-2-5-flash",
    internal: "/integrations/google-gemini-2-5-flash",
    created: 1712275200,
  },

  // Gemini 3.0 Pro
  {
    id: "gemini-3.0-pro",
    internal: "/integrations/google-gemini-3-0-pro",
    created: 1712275200,
  },
  {
    id: "gemini-3-0-pro",
    internal: "/integrations/google-gemini-3-0-pro",
    created: 1712275200,
  },
  {
    id: "google-gemini-3-0-pro",
    internal: "/integrations/google-gemini-3-0-pro",
    created: 1712275200,
  },

  // Other Models
  { id: "o3", internal: "/integrations/openai-o3", created: 1712275200 },
  { id: "openai-o3", internal: "/integrations/openai-o3", created: 1712275200 },
  { id: "grok-4", internal: "/integrations/grok-4-0709", created: 1712275200 },
  { id: "gpt-oss", internal: "/integrations/gpt-oss", created: 1712275200 },
  {
    id: "gpt-oss-120b",
    internal: "/integrations/gpt-oss",
    created: 1712275200,
  },
];

export const DEFAULT_INTERNAL_PATH = "/integrations/chat-gpt/conversationgpt4";

export function getInternalPath(modelId) {
  const model = MODELS.find((m) => m.id === modelId);
  return model ? model.internal : DEFAULT_INTERNAL_PATH;
}

export function getCorsHeaders(methods = "GET, POST, OPTIONS") {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, x-api-key, anthropic-version",
    "Access-Control-Max-Age": "86400",
  };
}

export function errorResponse(message, type, status, format = "openai") {
  const headers = getCorsHeaders();
  if (format === "anthropic") {
    return Response.json(
      {
        error: {
          type: type || "api_error",
          message: message,
        },
      },
      { status, headers },
    );
  }
  return Response.json(
    {
      error: {
        message: message,
        type: type || "invalid_request_error",
        param: null,
        code: null,
      },
    },
    { status, headers },
  );
}
