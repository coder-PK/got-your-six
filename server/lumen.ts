/**
 * Talk on Lumen, the University of Illinois's free AI service (run by NCSA), with the person's
 * own Lumen key. Lumen speaks the OpenAI chat format, so this file turns Talk's conversation
 * (the same blocks the Claude path uses) into that format and the reply back again. Nothing
 * else in the app needs to know which service answered.
 */
import {
  TOOL_NAMES,
  type ChatBlock,
  type ChatErrorCode,
  type ChatResponseBody,
  type ChatTurn,
} from "../shared/protocol.js";
import { LUMEN_API_URL } from "../shared/desktop.js";
import { TOOLS } from "./prompt.js";

/**
 * Tried in order. Both need no "Acknowledge" click on Lumen, so any NetID can use them. Chosen
 * on 2026-12-07 by trying Talk's instructions and tools on each: ornith followed the rules most
 * closely (it opened breathing for a panic message) and is the cheapest; gemma is close behind.
 */
export const LUMEN_MODELS = ["ornith-1.0-35b", "gemma-4-31b-it"] as const;

const TIMEOUT_MS = 45_000;

interface OpenAiToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

type OpenAiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: OpenAiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export const LUMEN_TOOLS = TOOLS.map((tool) => ({
  type: "function" as const,
  function: { name: tool.name, description: tool.description, parameters: tool.input_schema },
}));

/** Talk's turns in the OpenAI format. Claude's thinking blocks have no equivalent and are left out. */
export function toLumenMessages(system: string, turns: ChatTurn[]): OpenAiMessage[] {
  const messages: OpenAiMessage[] = [{ role: "system", content: system }];
  for (const turn of turns) {
    if (typeof turn.content === "string") {
      messages.push({ role: turn.role, content: turn.content });
      continue;
    }
    const text = turn.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");
    if (turn.role === "assistant") {
      const calls: OpenAiToolCall[] = [];
      for (const block of turn.content) {
        if (block.type !== "tool_use") continue;
        calls.push({
          id: block.id,
          type: "function",
          function: { name: block.name, arguments: JSON.stringify(block.input) },
        });
      }
      messages.push({
        role: "assistant",
        content: text,
        ...(calls.length ? { tool_calls: calls } : {}),
      });
      continue;
    }
    // Tool results must come straight after the assistant turn that asked for them.
    for (const block of turn.content) {
      if (block.type !== "tool_result") continue;
      messages.push({
        role: "tool",
        tool_call_id: block.tool_use_id,
        content: block.is_error ? `Error: ${block.content}` : block.content,
      });
    }
    if (text) messages.push({ role: "user", content: text });
  }
  return messages;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Lumen's finish reasons as Claude's, for a reply with no usable tool call left in it. */
const STOP_REASONS: Record<string, string> = {
  tool_calls: "end_turn",
  stop: "end_turn",
  length: "max_tokens",
  content_filter: "refusal",
};

/** Lumen's reply as Talk's blocks. Tool calls for tools the app doesn't have are dropped. */
export function fromLumenReply(body: unknown): ChatResponseBody | null {
  if (!isRecord(body) || !Array.isArray(body.choices)) return null;
  const choice: unknown = body.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) return null;
  const { message } = choice;
  const blocks: ChatBlock[] = [];
  if (typeof message.content === "string" && message.content.trim()) {
    blocks.push({ type: "text", text: message.content.trim() });
  }
  const calls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  calls.forEach((call: unknown, index) => {
    if (!isRecord(call) || !isRecord(call.function)) return;
    const { name, arguments: args } = call.function;
    if (typeof name !== "string" || !(TOOL_NAMES as readonly string[]).includes(name)) return;
    let input: unknown;
    try {
      input = typeof args === "string" && args.trim() ? JSON.parse(args) : {};
    } catch {
      return;
    }
    if (!isRecord(input)) return;
    const id = typeof call.id === "string" && call.id ? call.id : `lumen-call-${index}`;
    blocks.push({ type: "tool_use", id, name, input });
  });
  const hasToolCall = blocks.some((block) => block.type === "tool_use");
  const finish = typeof choice.finish_reason === "string" ? choice.finish_reason : "";
  return {
    content: blocks,
    // Some models finish with "stop" even when they called a tool; the app should still run it.
    // And when every tool call was dropped above, there's nothing to run: the reply is finished.
    stopReason: hasToolCall ? "tool_use" : (STOP_REASONS[finish] ?? (finish || null)),
  };
}

export type LumenResult =
  { ok: true; body: ChatResponseBody } | { ok: false; error: ChatErrorCode };

/** Asks Lumen, trying the next model if one is missing or unwell. */
export async function askLumen(
  key: string,
  system: string,
  turns: ChatTurn[],
  fetchLumen: typeof fetch = fetch,
): Promise<LumenResult> {
  const messages = toLumenMessages(system, turns);
  let error: ChatErrorCode = "upstream";
  for (const model of LUMEN_MODELS) {
    let response: Response;
    try {
      response = await fetchLumen(`${LUMEN_API_URL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 2048, messages, tools: LUMEN_TOOLS }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      // Log only the kind of failure, never the conversation.
      console.error(`Lumen request failed (no response, ${model})`);
      error = "upstream";
      continue;
    }
    if (response.ok) {
      const reply = fromLumenReply(await response.json().catch(() => null));
      if (reply) return { ok: true, body: reply };
      console.error(`Lumen reply was out of shape (${model})`);
      error = "upstream";
      continue;
    }
    console.error(`Lumen request failed (status ${response.status}, ${model})`);
    if (response.status === 401 || response.status === 403)
      return { ok: false, error: "not_configured" };
    // Out of coins for the hour, or too many requests: another model costs coins too.
    if (response.status === 402 || response.status === 429)
      return { ok: false, error: "rate_limited" };
    error = "upstream";
  }
  return { ok: false, error };
}

export type LumenKeyCheck = "ok" | "rejected" | "unchecked";

/** Listing models costs no coins, so it's a free way to ask Lumen whether a key works. */
export async function checkLumenKey(
  key: string,
  fetchLumen: typeof fetch = fetch,
): Promise<LumenKeyCheck> {
  try {
    const response = await fetchLumen(`${LUMEN_API_URL}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return "ok";
    return response.status === 401 || response.status === 403 ? "rejected" : "unchecked";
  } catch {
    return "unchecked";
  }
}
