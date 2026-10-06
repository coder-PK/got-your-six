/** Lets the app install to a home screen and open offline. Skipped in development so edits show up immediately. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // The app works fine without it; it just won't open offline.
    });
  });
}
