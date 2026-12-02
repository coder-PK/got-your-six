// The Windows app: one window showing the same app as the website, plus Talk on the
// person's own Anthropic API key. The key is checked with Anthropic, stored encrypted with
// Windows' own protection (safeStorage), and only ever used here, never handed to the page.
import Anthropic from "@anthropic-ai/sdk";
import { app, BrowserWindow, ipcMain, safeStorage, shell } from "electron";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { handleChat } from "../server/chat.js";
import {
  looksLikeApiKey,
  TALK_ON_CLAUDE_AI_URL,
  type SaveKeyResult,
  type TalkSetup,
} from "../shared/desktop.js";

const here = import.meta.dirname;
const keyFile = () => join(app.getPath("userData"), "talk-key.bin");
const choiceFile = () => join(app.getPath("userData"), "talk-choice.json");

/* ---------- the API key and the "I don't have an API key" choice ---------- */

async function readKey(): Promise<string | null> {
  try {
    return safeStorage.decryptString(await readFile(keyFile()));
  } catch {
    return null;
  }
}

async function usesClaudeAi(): Promise<boolean> {
  try {
    const saved: unknown = JSON.parse(await readFile(choiceFile(), "utf8"));
    return (saved as { usesClaudeAi?: unknown }).usesClaudeAi === true;
  } catch {
    return false;
  }
}

async function talkSetup(): Promise<TalkSetup> {
  return { hasKey: (await readKey()) !== null, usesClaudeAi: await usesClaudeAi() };
}

/** Listing models costs nothing, so it's a free way to ask Anthropic whether a key works. */
async function checkKey(key: string): Promise<SaveKeyResult> {
  try {
    await new Anthropic({ apiKey: key, timeout: 15_000 }).models.list({ limit: 1 });
    return { ok: true };
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    )
      return { ok: false, problem: "rejected" };
    return { ok: false, problem: "unchecked" };
  }
}

async function saveKey(raw: unknown): Promise<SaveKeyResult> {
  const key = typeof raw === "string" ? raw.trim() : "";
  if (!looksLikeApiKey(key)) return { ok: false, problem: "format" };
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, problem: "storage" };
  const checked = await checkKey(key);
  if (!checked.ok) return checked;
  await writeFile(keyFile(), safeStorage.encryptString(key));
  await rm(choiceFile(), { force: true });
  return { ok: true };
}

async function forgetTalkSetup(): Promise<void> {
  await rm(keyFile(), { force: true });
  await rm(choiceFile(), { force: true });
}

ipcMain.handle("talk:setup", () => talkSetup());
ipcMain.handle("talk:save-key", (_event, key: unknown) => saveKey(key));
ipcMain.handle("talk:use-claude-ai", async () => {
  await writeFile(choiceFile(), JSON.stringify({ usesClaudeAi: true }));
});
ipcMain.handle("talk:forget", () => forgetTalkSetup());
ipcMain.handle("talk:open-claude-ai", () => shell.openExternal(TALK_ON_CLAUDE_AI_URL));
// handleChat checks the request's shape and size before anything is sent, as on the website.
ipcMain.handle("talk:chat", async (_event, body: unknown) =>
  handleChat(body, "desktop", { apiKey: (await readKey()) ?? undefined }),
);

/* ---------- the window ---------- */

/** Web links open in the person's browser; the app window only ever shows the app. */
function openOutside(url: string): void {
  if (url.startsWith("https://")) void shell.openExternal(url);
}

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 360,
    minHeight: 520,
    title: "Got Your Six",
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#15171c",
    webPreferences: {
      preload: join(here, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file:")) return;
    event.preventDefault();
    openOutside(url);
  });
  void window.loadFile(join(here, "app", "index.html"));
  return window;
}

// One copy at a time, so two windows never write over each other's data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Lets Windows show medication notifications under the app's own name.
  app.setAppUserModelId("edu.illinois.gotyoursix");
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  void app.whenReady().then(() => {
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on("window-all-closed", () => app.quit());
}
