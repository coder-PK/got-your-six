import { desktopApp } from "./desktop.js";

/**
 * Lets the app install to a home screen and open offline. Skipped in development so edits
 * show up immediately, and in the Windows app, whose files are already on the computer.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || desktopApp()) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // The app works fine without it; it just won't open offline.
    });
  });
}
