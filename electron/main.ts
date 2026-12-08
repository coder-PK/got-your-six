// The Windows app: one window showing the same app as the website, plus Talk on the
// person's own key: a free University of Illinois Lumen key, or an Anthropic API key. The key
// is checked with its service, stored encrypted with Windows' own protection (safeStorage), and
// only ever used here, never handed to the page.
import Anthropic from "@anthropic-ai/sdk";
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  Notification as SystemNotification,
  safeStorage,
  shell,
  Tray,
} from "electron";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { handleChat } from "../server/chat.js";
import { checkLumenKey } from "../server/lumen.js";
import {
  keyService,
  pastedMoreThanOnce,
  TALK_ON_CLAUDE_AI_URL,
  type KeyService,
  type SaveKeyResult,
  type StartWithWindows,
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
  const key = await readKey();
  const keyFrom = key === null ? null : keyService(key);
  return {
    hasKey: key !== null,
    ...(keyFrom ? { keyFrom } : {}),
    usesClaudeAi: await usesClaudeAi(),
  };
}

/** Listing models costs nothing, so it's a free way to ask Anthropic whether a key works. */
async function checkAnthropicKey(key: string): Promise<SaveKeyResult> {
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

async function checkKey(key: string, service: KeyService): Promise<SaveKeyResult> {
  if (service === "anthropic") return checkAnthropicKey(key);
  const checked = await checkLumenKey(key);
  return checked === "ok" ? { ok: true } : { ok: false, problem: checked };
}

/** Saves an Anthropic or a Lumen key; which one is told apart by how the key starts. */
async function saveKey(raw: unknown): Promise<SaveKeyResult> {
  const key = typeof raw === "string" ? raw.trim() : "";
  if (pastedMoreThanOnce(key)) return { ok: false, problem: "twice" };
  const service = keyService(key);
  if (!service) return { ok: false, problem: "format" };
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, problem: "storage" };
  const checked = await checkKey(key, service);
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
ipcMain.handle("talk:chat", async (_event, body: unknown) => {
  const key = (await readKey()) ?? undefined;
  const lumen = key !== undefined && keyService(key) === "lumen";
  return handleChat(body, "desktop", lumen ? { lumenKey: key } : { apiKey: key });
});

/* ---------- starting with Windows ---------- */

/** Added when Windows starts the app at sign-in, so it opens in the tray without a window. */
const STARTED_BY_WINDOWS = "--started-by-windows";
/** The name of its entry in Windows' list of programs to start at sign-in. */
const LOGIN_ITEM = { name: "Got Your Six", path: process.execPath, args: [STARTED_BY_WINDOWS] };

function startWithWindows(): StartWithWindows {
  // A copy run from the project folder is bare Electron and must never start with Windows.
  if (!app.isPackaged) return { available: false, on: false };
  return { available: true, on: app.getLoginItemSettings(LOGIN_ITEM).openAtLogin };
}

function setStartWithWindows(on: unknown): StartWithWindows {
  if (app.isPackaged) app.setLoginItemSettings({ ...LOGIN_ITEM, openAtLogin: on === true });
  return startWithWindows();
}

/** Starting with Windows is on by default, set once; after that the switch in Setup decides. */
async function startWithWindowsByDefault(): Promise<void> {
  if (!app.isPackaged) return;
  const decidedFile = join(app.getPath("userData"), "start-with-windows-set");
  try {
    await readFile(decidedFile);
    return;
  } catch {
    // Not set yet.
  }
  setStartWithWindows(true);
  await writeFile(decidedFile, "");
}

ipcMain.handle("startup:get", () => startWithWindows());
ipcMain.handle("startup:set", (_event, on: unknown) => setStartWithWindows(on));

/* ---------- the window ---------- */

/** Set once the person really means to quit (the tray's Quit, or Windows shutting down). */
let quitting = false;
/** Kept in a variable so Windows doesn't drop the tray icon. */
let tray: Tray | null = null;
let trayNotice: SystemNotification | null = null;

/** Web links open in the person's browser; the app window only ever shows the app. */
function openOutside(url: string): void {
  if (url.startsWith("https://")) void shell.openExternal(url);
}

function showMainWindow(): void {
  const [window] = BrowserWindow.getAllWindows();
  if (!window) {
    createWindow();
    return;
  }
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

/** The first time the window is closed, say where the app went and how to quit for real. */
async function explainTrayOnce(): Promise<void> {
  const shownFile = join(app.getPath("userData"), "tray-explained");
  try {
    await readFile(shownFile);
    return;
  } catch {
    // Not explained yet.
  }
  await writeFile(shownFile, "");
  if (!SystemNotification.isSupported()) return;
  // Held onto, because Electron can drop a notification that nothing refers to before Windows
  // shows it. Sent a moment after the window hides, rather than in the same instant.
  trayNotice = new SystemNotification({
    title: "Got Your Six is still running",
    body: "So medication reminders can still reach you. Its icon is by the clock (click ^ there if you don't see it): click the icon to open, or right-click it to quit.",
  });
  trayNotice.on("click", showMainWindow);
  const notice = trayNotice;
  setTimeout(() => notice.show(), 1000);
}

/** `visible` is false when Windows starts the app at sign-in: the page runs, the window waits. */
function createWindow(visible = true): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 360,
    minHeight: 520,
    title: "Got Your Six",
    // The program file keeps Electron's own icon (see package.json), so the window sets ours.
    icon: join(here, "app", "icon-512.png"),
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#15171c",
    webPreferences: {
      preload: join(here, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Reminders are checked by the page every 30 seconds, including while it's hidden in the tray.
      backgroundThrottling: false,
    },
  });
  if (visible) window.once("ready-to-show", () => window.show());
  // Closing the window hides it in the tray, so reminders keep coming. Quit is in the tray menu.
  window.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
    void explainTrayOnce();
  });
  // Never hold up Windows shutting down or restarting.
  window.on("session-end", () => {
    quitting = true;
  });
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

function createTray(): void {
  const icon = nativeImage
    .createFromPath(join(here, "app", "icon-192.png"))
    .resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip("Got Your Six (running, so reminders can reach you)");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Got Your Six", click: showMainWindow },
      { type: "separator" },
      {
        label: "Quit (medication reminders stop)",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", showMainWindow);
}

ipcMain.handle("window:show", () => showMainWindow());

// One copy at a time, so two windows never write over each other's data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Lets Windows show medication notifications under the app's own name. A copy run from the
  // project folder (npm run desktop) gets its own ID: when it shows a notification, Windows adds
  // an "Electron" Start menu entry for that ID, and sharing the installed app's ID would send the
  // installed app's notifications, and clicks on them, to bare Electron instead.
  app.setAppUserModelId(app.isPackaged ? "edu.illinois.gotyoursix" : "edu.illinois.gotyoursix.dev");
  // Opening it again (Start menu, desktop shortcut) brings back the hidden window.
  app.on("second-instance", showMainWindow);
  app.on("before-quit", () => {
    quitting = true;
  });
  void app.whenReady().then(() => {
    createWindow(!process.argv.includes(STARTED_BY_WINDOWS));
    createTray();
    void startWithWindowsByDefault();
  });
}
