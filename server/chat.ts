import Anthropic from "@anthropic-ai/sdk";
import {
  TOOL_NAMES,
  type ChatBlock,
  type ChatErrorBody,
  type ChatRequestBody,
  type ChatResponseBody,
  type ChatTurn,
} from "../shared/protocol.js";
import { askLumen } from "./lumen.js";
import { CRISIS_NOTE, RULES, TOOLS } from "./prompt.js";

export const DEFAULT_MODEL = "claude-opus-5-5";

const MAX_TURNS = 40;
const MAX_BLOCKS_PER_TURN = 24;
const MAX_TEXT_CHARS = 4_000;
const MAX_CONTEXT_CHARS = 4_000;
const MAX_REQUEST_CHARS = 80_000;
const RATE_LIMIT_REQUESTS = 60;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export interface ChatDeps {
  /** An Anthropic API key: Talk runs on Claude. */
  apiKey?: string;
  /** A Lumen key (server/lumen.ts) instead: Talk runs on the University of Illinois's models. */
  lumenKey?: string;
  /** Replaced in tests so no network call is made to Lumen. */
  fetchLumen?: typeof fetch;
  model?: string;
  now?: () => number;
  /** Replaced in tests so no network call is made. */
  createMessage?: (params: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>;
}

export interface ChatResult {
  status: number;
  body: ChatResponseBody | ChatErrorBody;
}

const failure = (status: number, error: ChatErrorBody["error"]): ChatResult => ({
  status,
  body: { error },
});

/* ---------- validation ---------- */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function parseBlock(raw: unknown): ChatBlock | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "text":
      return typeof raw.text === "string" && raw.text.length <= MAX_TEXT_CHARS
        ? { type: "text", text: raw.text }
        : null;
    case "tool_use":
      return typeof raw.id === "string" &&
        typeof raw.name === "string" &&
        (TOOL_NAMES as readonly string[]).includes(raw.name) &&
        isRecord(raw.input)
        ? { type: "tool_use", id: raw.id, name: raw.name, input: raw.input }
        : null;
    case "tool_result":
      return typeof raw.tool_use_id === "string" &&
        typeof raw.content === "string" &&
        raw.content.length <= MAX_TEXT_CHARS
        ? {
            type: "tool_result",
            tool_use_id: raw.tool_use_id,
            content: raw.content,
            ...(raw.is_error === true ? { is_error: true } : {}),
          }
        : null;
    case "thinking":
      return typeof raw.thinking === "string" && typeof raw.signature === "string"
        ? { type: "thinking", thinking: raw.thinking, signature: raw.signature }
        : null;
    case "redacted_thinking":
      return typeof raw.data === "string" ? { type: "redacted_thinking", data: raw.data } : null;
    default:
      return null;
  }
}

function parseTurn(raw: unknown): ChatTurn | null {
  if (!isRecord(raw) || (raw.role !== "user" && raw.role !== "assistant")) return null;
  if (typeof raw.content === "string") {
    return raw.content.length <= MAX_TEXT_CHARS ? { role: raw.role, content: raw.content } : null;
  }
  if (!Array.isArray(raw.content) || raw.content.length > MAX_BLOCKS_PER_TURN) return null;
  const blocks: ChatBlock[] = [];
  for (const item of raw.content) {
    const block = parseBlock(item);
    if (!block) return null;
    blocks.push(block);
  }
  return { role: raw.role, content: blocks };
}

/** Returns the cleaned request, or null if anything about it is out of shape or too large. */
export function parseChatRequest(input: unknown): ChatRequestBody | null {
  if (!isRecord(input) || !Array.isArray(input.messages)) return null;
  if (input.messages.length === 0 || input.messages.length > MAX_TURNS) return null;
  if (JSON.stringify(input).length > MAX_REQUEST_CHARS) return null;

  const messages: ChatTurn[] = [];
  for (const item of input.messages) {
    const turn = parseTurn(item);
    if (!turn) return null;
    messages.push(turn);
  }
  const first = messages[0];
  const last = messages[messages.length - 1];
  if (first?.role !== "user" || last?.role !== "user") return null;

  const context = typeof input.context === "string" ? input.context : "";
  if (context.length > MAX_CONTEXT_CHARS) return null;

  return { messages, context, crisis: input.crisis === true };
}

/* ---------- rate limiting (best effort: each server instance keeps its own memory) ---------- */

const recentRequests = new Map<string, number[]>();

export function isRateLimited(clientId: string, nowMs: number): boolean {
  const recent = (recentRequests.get(clientId) ?? []).filter(
    (t) => nowMs - t < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= RATE_LIMIT_REQUESTS) {
    recentRequests.set(clientId, recent);
    return true;
  }
  recent.push(nowMs);
  recentRequests.set(clientId, recent);
  if (recentRequests.size > 5_000) {
    for (const [id, times] of recentRequests) {
      if (times.every((t) => nowMs - t >= RATE_LIMIT_WINDOW_MS)) recentRequests.delete(id);
    }
  }
  return false;
}

/* ---------- the call to Claude ---------- */

/** Models that accept `output_config.effort`. Older ones (Haiku 4.5, Sonnet 4.5) reject it. */
const supportsEffort = (model: string) => /^claude-(opus-5|sonnet-5|fable)/.test(model);

function toResponseBlocks(content: Anthropic.ContentBlock[]): ChatBlock[] {
  const blocks: ChatBlock[] = [];
  for (const block of content) {
    if (block.type === "text") blocks.push({ type: "text", text: block.text });
    else if (block.type === "tool_use" && isRecord(block.input))
      blocks.push({ type: "tool_use", id: block.id, name: block.name, input: block.input });
    else if (block.type === "thinking")
      blocks.push({ type: "thinking", thinking: block.thinking, signature: block.signature });
    else if (block.type === "redacted_thinking")
      blocks.push({ type: "redacted_thinking", data: block.data });
  }
  return blocks;
}

let cachedClient: { key: string; client: Anthropic } | null = null;

function defaultCreateMessage(apiKey: string): NonNullable<ChatDeps["createMessage"]> {
  if (cachedClient?.key !== apiKey) {
    cachedClient = { key: apiKey, client: new Anthropic({ apiKey, timeout: 45_000 }) };
  }
  const { client } = cachedClient;
  return (params) => client.messages.create(params);
}

const LUMEN_FAILURE_STATUS: Partial<Record<ChatErrorBody["error"], number>> = {
  not_configured: 503,
  rate_limited: 429,
};

export async function handleChat(
  input: unknown,
  clientId: string,
  deps: ChatDeps,
): Promise<ChatResult> {
  const nowMs = (deps.now ?? Date.now)();

  const request = parseChatRequest(input);
  if (!request) return failure(400, "bad_request");

  const createMessage =
    deps.createMessage ?? (deps.apiKey ? defaultCreateMessage(deps.apiKey) : null);
  if (!createMessage && !deps.lumenKey) return failure(503, "not_configured");

  if (isRateLimited(clientId, nowMs)) return failure(429, "rate_limited");

  const appState = [
    "Current app state (do not read this back verbatim; use it only when relevant):",
    request.context || "(none shared)",
    ...(request.crisis ? ["", CRISIS_NOTE] : []),
  ].join("\n");

  if (deps.lumenKey) {
    const result = await askLumen(
      deps.lumenKey,
      `${RULES}\n\n${appState}`,
      request.messages,
      deps.fetchLumen,
    );
    if (result.ok) return { status: 200, body: result.body };
    return failure(LUMEN_FAILURE_STATUS[result.error] ?? 502, result.error);
  }
  if (!createMessage) return failure(503, "not_configured");

  const model = deps.model || DEFAULT_MODEL;
  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: RULES },
    { type: "text", text: appState },
  ];

  try {
    const response = await createMessage({
      model,
      max_tokens: 4096,
      system,
      tools: TOOLS,
      messages: request.messages as Anthropic.MessageParam[],
      ...(supportsEffort(model) ? { output_config: { effort: "low" as const } } : {}),
    });
    return {
      status: 200,
      body: { content: toResponseBlocks(response.content), stopReason: response.stop_reason },
    };
  } catch (error) {
    // Log only the kind of failure, never the conversation.
    const kind = error instanceof Anthropic.APIError ? `status ${error.status}` : "unknown";
    console.error(`chat request failed (${kind})`);
    if (error instanceof Anthropic.RateLimitError) return failure(429, "rate_limited");
    if (error instanceof Anthropic.AuthenticationError) return failure(503, "not_configured");
    return failure(502, "upstream");
  }
}
