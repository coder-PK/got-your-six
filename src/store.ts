import { forgetBrowserKey } from "./browserKey.js";
import { desktopApp } from "./desktop.js";
import { defaultState, normalizeState } from "./normalize.js";
import type { AppState } from "./types.js";

export const STORAGE_KEY = "gotyoursix.v1";
export const LOCK_KEY = "gotyoursix.lock";
export const PROBLEM_LOG_KEY = "gotyoursix.problems";

/** The one live copy of everything the app knows. Change it, then call save(). */
export const state: AppState = defaultState();

/** False when the browser refuses to store data (private mode, blocked site data). */
export let storageWorks = true;

const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

/** Run `listener` after every save(). The views use this to redraw themselves. */
export function subscribe(listener: () => void): void {
  listeners.add(listener);
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageWorks = true;
  } catch {
    storageWorks = false;
  }
}

export function save(): void {
  listeners.forEach((listener) => listener());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    persist();
  }, 120);
}

/** Write immediately. Used when the page is about to be hidden or closed. */
export function flushSave(): void {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  persist();
}

export function replaceState(next: AppState): void {
  Object.assign(state, next);
  save();
}

export function load(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) Object.assign(state, normalizeState(JSON.parse(raw)));
    // Prove writing works too, so a blocked browser can be told about it up front.
    localStorage.setItem(`${STORAGE_KEY}.probe`, "1");
    localStorage.removeItem(`${STORAGE_KEY}.probe`);
  } catch {
    // Corrupt JSON keeps defaults; a throwing localStorage means saving will not work.
    try {
      localStorage.getItem(STORAGE_KEY);
    } catch {
      storageWorks = false;
    }
  }
}

/** Wipe the saved data and the PIN, then start over from a clean page. */
export function eraseAll(): void {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LOCK_KEY);
    localStorage.removeItem(PROBLEM_LOG_KEY);
  } catch {
    // nothing stored, or storage is blocked: either way there is nothing to erase
  }
  // Talk's key is kept apart from the app's data (encrypted in the Windows app, separately in a
  // browser), so erase it too.
  forgetBrowserKey();
  void desktopApp()?.forgetTalkSetup();
  location.reload();
}
