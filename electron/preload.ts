// Runs before the page loads. Hands the page a small, fixed set of desktop abilities
// (shared/desktop.ts) and nothing else: no file access, no Node.
import { contextBridge, ipcRenderer } from "electron";
import type { ChatRequestBody } from "../shared/protocol.js";
import { DESKTOP_BRIDGE_NAME, type DesktopBridge } from "../shared/desktop.js";

const bridge: DesktopBridge = {
  talkSetup: () => ipcRenderer.invoke("talk:setup"),
  saveApiKey: (key: string) => ipcRenderer.invoke("talk:save-key", key),
  useClaudeAi: () => ipcRenderer.invoke("talk:use-claude-ai"),
  forgetTalkSetup: () => ipcRenderer.invoke("talk:forget"),
  openClaudeAi: () => ipcRenderer.invoke("talk:open-claude-ai"),
  chat: (body: ChatRequestBody) => ipcRenderer.invoke("talk:chat", body),
  showWindow: () => ipcRenderer.invoke("window:show"),
  startWithWindows: () => ipcRenderer.invoke("startup:get"),
  setStartWithWindows: (on: boolean) => ipcRenderer.invoke("startup:set", on),
};

contextBridge.exposeInMainWorld(DESKTOP_BRIDGE_NAME, bridge);
