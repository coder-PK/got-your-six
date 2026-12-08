/**
 * Talk on the website: the person's own Lumen key, kept in this browser's storage and sent
 * straight from the browser to Lumen (which allows that), so the website needs no server.
 * It's stored apart from the app's data, so it never ends up in a backup file, and
 * "Erase everything" removes it.
 */
import { checkLumenKey, type LumenKeyCheck } from "../server/lumen.js";
import {
  looksLikeApiKey,
  looksLikeLumenKey,
  pastedMoreThanOnce,
  type SaveKeyResult,
  type TalkSetup,
} from "../shared/desktop.js";

export const LUMEN_KEY_STORAGE = "gotyoursix.lumenKey";
/** Set when they chose "I'm not at Illinois and don't have a key". */
export const CLAUDE_AI_CHOICE_STORAGE = "gotyoursix.talkOnClaudeAi";

function read(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

/** The saved Lumen key, or null if there isn't a usable one. */
export function browserLumenKey(): string | null {
  const key = read(LUMEN_KEY_STORAGE);
  return key && looksLikeLumenKey(key) ? key : null;
}

export function browserTalkSetup(): TalkSetup {
  return browserLumenKey()
    ? { hasKey: true, keyFrom: "lumen", usesClaudeAi: false }
    : { hasKey: false, usesClaudeAi: read(CLAUDE_AI_CHOICE_STORAGE) === "yes" };
}

/** Checks the key with Lumen (free: it only lists models), then keeps it in this browser. */
export async function saveBrowserLumenKey(
  raw: string,
  check: (key: string) => Promise<LumenKeyCheck> = checkLumenKey,
): Promise<SaveKeyResult> {
  const key = raw.trim();
  if (pastedMoreThanOnce(key)) return { ok: false, problem: "twice" };
  if (looksLikeApiKey(key)) return { ok: false, problem: "lumenOnly" };
  if (!looksLikeLumenKey(key)) return { ok: false, problem: "format" };
  const checked = await check(key);
  if (checked !== "ok") return { ok: false, problem: checked };
  try {
    localStorage.setItem(LUMEN_KEY_STORAGE, key);
    localStorage.removeItem(CLAUDE_AI_CHOICE_STORAGE);
  } catch {
    return { ok: false, problem: "storage" };
  }
  return { ok: true };
}

export function rememberClaudeAiChoice(): void {
  try {
    localStorage.setItem(CLAUDE_AI_CHOICE_STORAGE, "yes");
  } catch {
    // Storage blocked: the choice just isn't remembered next time.
  }
}

export function forgetBrowserKey(): void {
  try {
    localStorage.removeItem(LUMEN_KEY_STORAGE);
    localStorage.removeItem(CLAUDE_AI_CHOICE_STORAGE);
  } catch {
    // Nothing stored, or storage is blocked: either way there is nothing to remove.
  }
}
