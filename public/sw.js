// Service worker for Got Your Six: lets the app open with no connection after the first visit.
// Strategy: ask the network first so updates arrive, fall back to the saved copy when offline.
const CACHE = "got-your-six-v2";
const SHELL = ["/", "/manifest.webmanifest", "/icon-180.png", "/icon-192.png", "/icon-512.png"];

/**
 * The page's script, styles and fonts, read from the page itself. Saving them at install means
 * the app opens offline straight after it's added to a home screen, not only after a later visit.
 */
async function filesThePageUses() {
  const page = await (await fetch("/", { cache: "no-cache" })).text();
  const files = [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  for (const styles of files.filter((file) => file.endsWith(".css"))) {
    const css = await (await fetch(styles)).text();
    for (const match of css.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)) files.push(match[1]);
  }
  return files;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(SHELL);
      // If this part fails, the files are still saved the first time the page asks for them.
      await cache.addAll(await filesThePageUses()).catch(() => {});
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only the app's own files are cached. Talk's requests go to Lumen, another site, and stay live.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const saved = await caches.match(request);
        if (saved) return saved;
        if (request.mode === "navigate") {
          const home = await caches.match("/");
          if (home) return home;
        }
        return Response.error();
      }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((windows) => {
      for (const client of windows) if ("focus" in client) return client.focus();
      return self.clients.openWindow("/");
    }),
  );
});
