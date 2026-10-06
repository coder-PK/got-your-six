import { handleChat } from "../server/chat.js";

/** Vercel function for POST /api/chat. The API key lives only in the server's environment. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const clientId = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const result = await handleChat(body, clientId, {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.CHAT_MODEL,
  });
  return Response.json(result.body, { status: result.status });
}
