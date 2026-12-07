/**
 * What the Windows app (electron/) offers the page (src/). The page never sees the API key:
 * it hands the key over once to be checked and stored encrypted, and after that only asks
 * whether one is saved. Chat requests go to the desktop side, which adds the key.
 */
import type { ChatErrorBody, ChatRequestBody, ChatResponseBody } from "./protocol.js";

/** The claude.ai version of the app, where Talk runs on the person's own Claude account. */
export const TALK_ON_CLAUDE_AI_URL = "https://claude.ai/artifact/JBVgUhkHV7tomtb8SnwhXR";

export interface TalkSetup {
  /** An API key is saved on this computer. */
  hasKey: boolean;
  /** They chose "I don't have an API key", so Talk sends them to claude.ai. */
  usesClaudeAi: boolean;
}

/** Why a key wasn't saved. */
export type SaveKeyProblem = "format" | "rejected" | "unchecked" | "storage";

export type SaveKeyResult = { ok: true } | { ok: false; problem: SaveKeyProblem };

export interface ChatReply {
  status: number;
  body: ChatResponseBody | ChatErrorBody;
}

export interface DesktopBridge {
  talkSetup(): Promise<TalkSetup>;
  /** Checks the key with Anthropic, then stores it encrypted. */
  saveApiKey(key: string): Promise<SaveKeyResult>;
  /** Remembers "I don't have an API key". */
  useClaudeAi(): Promise<void>;
  /** Removes the key and the choice. */
  forgetTalkSetup(): Promise<void>;
  /** Opens the claude.ai version in the person's web browser. */
  openClaudeAi(): Promise<void>;
  chat(body: ChatRequestBody): Promise<ChatReply>;
  /** Brings the window back from the tray, for a clicked medication reminder. */
  showWindow(): Promise<void>;
  /** Whether the app starts (quietly, in the tray) when the person signs in to Windows. */
  startWithWindows(): Promise<StartWithWindows>;
  /** Turns starting with Windows on or off; resolves with the new state. */
  setStartWithWindows(on: boolean): Promise<StartWithWindows>;
}

export interface StartWithWindows {
  /** False in a copy run from the project folder, which must never start with Windows. */
  available: boolean;
  on: boolean;
}

/** The name the bridge has on `window`. */
export const DESKTOP_BRIDGE_NAME = "desktopApp";

/** A rough check before asking Anthropic: Anthropic keys start with "sk-ant-". */
export function looksLikeApiKey(key: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{20,200}$/.test(key.trim());
}
