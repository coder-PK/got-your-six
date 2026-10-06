/** The shape of messages between the browser (src/chat.ts) and the server function (server/chat.ts). */

export type ChatBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean }
  | { type: "thinking"; thinking: string; signature: string }
  | { type: "redacted_thinking"; data: string };

export interface ChatTurn {
  role: "user" | "assistant";
  content: string | ChatBlock[];
}

export interface ChatRequestBody {
  messages: ChatTurn[];
  /** A short summary of the app's current state (medications, tasks, care team). */
  context: string;
  /** True when the page's own detector found crisis language in the latest message. */
  crisis: boolean;
}

export interface ChatResponseBody {
  content: ChatBlock[];
  stopReason: string | null;
}

export type ChatErrorCode = "not_configured" | "bad_request" | "rate_limited" | "upstream";

export interface ChatErrorBody {
  error: ChatErrorCode;
}

export const TOOL_NAMES = [
  "add_task",
  "add_medication",
  "add_provider",
  "start_call",
  "open_grounding",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export const CALL_REASON_IDS = [
  "refill",
  "outnow",
  "side",
  "dose",
  "sooner",
  "worse",
  "records",
  "other",
] as const;

export const GROUNDING_TECHNIQUE_IDS = ["breathe", "senses", "orient", "release", "move"] as const;

export const PROVIDER_ROLES = [
  "Prescriber",
  "Therapist",
  "Primary care",
  "Pharmacy",
  "Scheduling",
  "Nurse line",
  "Other",
] as const;
