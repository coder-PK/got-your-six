import { DESKTOP_BRIDGE_NAME, type DesktopBridge } from "../shared/desktop.js";

/** The Windows app's abilities (electron/preload.ts), or null in a web browser or on claude.ai. */
export function desktopApp(): DesktopBridge | null {
  const bridge = (window as unknown as Record<string, unknown>)[DESKTOP_BRIDGE_NAME];
  return typeof bridge === "object" && bridge !== null ? (bridge as DesktopBridge) : null;
}
