import type { ChatTurn } from "../shared/protocol.js";
import type { ChatMessage } from "./types.js";

const MAX_TURNS = 14;
const MAX_TURN_CHARS = 4000;

/**
 * The part of the saved conversation sent to Claude. The server requires it to start and end
 * with the person's own message, so any leading or trailing replies (including the crisis note
 * the page adds itself) are left out.
 */
export function buildHistory(chat: ChatMessage[]): ChatTurn[] {
  const turns = chat
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_TURN_CHARS) }));
  while (turns[0]?.role === "assistant") turns.shift();
  while (turns[turns.length - 1]?.role === "assistant") turns.pop();
  return turns;
}
