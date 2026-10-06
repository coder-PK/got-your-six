import { normalizeState } from "./normalize.js";
import { todayKey } from "./time.js";
import type { AppState } from "./types.js";

const BACKUP_APP = "got-your-six";
const BACKUP_VERSION = 1;

export interface BackupFile {
  filename: string;
  text: string;
}

export type BackupResult = { ok: true; state: AppState } | { ok: false; error: string };

export function createBackup(state: AppState, now: Date = new Date()): BackupFile {
  const text = JSON.stringify(
    { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data: state },
    null,
    2,
  );
  return { filename: `got-your-six-backup-${todayKey(now)}.json`, text };
}

export function parseBackup(text: string): BackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't a Got Your Six backup (it couldn't be read)." };
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as Record<string, unknown>).app !== BACKUP_APP
  ) {
    return { ok: false, error: "That file isn't a Got Your Six backup." };
  }
  const data = (parsed as Record<string, unknown>).data;
  if (typeof data !== "object" || data === null) {
    return { ok: false, error: "That backup is empty or damaged." };
  }
  return { ok: true, state: normalizeState(data) };
}
