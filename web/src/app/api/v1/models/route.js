import { MODELS, getCorsHeaders } from "../utils/ai-config";

// GET /api/v1/models
// Returns a list of all available models in OpenAI-compatible format.
export async function GET() {
  const data = MODELS.map((model) => ({
    id: model.id,
    object: "model",
    created: model.created || 1712275200,
    owned_by: "anything",
  }));

  return Response.json(
    {
      object: "list",
      data: data,
    },
    {
      status: 200,
      headers: getCorsHeaders("GET, OPTIONS"),
    },
  );
}

// OPTIONS /api/v1/models
// Handles CORS preflight requests.
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders("GET, OPTIONS"),
  });
}
