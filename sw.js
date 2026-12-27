/* Midnight Moves offline cache. Bump CACHE_VERSION whenever the app assets change. */
const CACHE_VERSION = "midnight-moves-static-equipment-unified-20261227-1";
const CACHE_PREFIX = "midnight-moves-static-";
const APP_SCOPE = new URL("./", self.registration.scope);
// Keep this release directory immutable. For future app builds, publish a new directory and update this ID.
const CHUNK_RELEASE = "mm-20261227-equipment-unified-1";
const PREVIOUS_RELEASE = "mm-20261224-band-y2k-3";
const CHANGED = new Set([0, 2, 7, 9, 24]);
const CHUNK_ASSETS = Array.from({length: 28}, (_, i) => {
  const name = `workout-tidy-${String(i).padStart(2, "0")}`;
  const base = `./app-chunks/releases/${CHANGED.has(i) ? CHUNK_RELEASE : PREVIOUS_RELEASE}/${name}`;
  return i === 7 || i === 24 ? [`${base}-a.txt`, `${base}-b.txt`] : [`${base}.txt`];
}).flat();
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png",
  `./app-chunks/releases/${PREVIOUS_RELEASE}/base.css`, `./app-chunks/releases/${PREVIOUS_RELEASE}/y2k-1.css`, `./app-chunks/releases/${PREVIOUS_RELEASE}/y2k-2.css`,
  ...CHUNK_ASSETS
];
const assetURL = path => new URL(path, APP_SCOPE).href;
const inScope = url => url.origin === APP_SCOPE.origin && url.pathname.startsWith(APP_SCOPE.pathname);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // Reload each same-origin asset so an update does not reuse an old HTTP-cache copy.
    await Promise.all(ASSETS.map(async path => {
      const url = assetURL(path);
      const response = await fetch(new Request(url, { cache: "reload" }));
      if (!response.ok) throw new Error(`Offline precache failed (${response.status}): ${url}`);
      await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_VERSION).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!inScope(url)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_VERSION);
          await cache.put(assetURL("./index.html"), response.clone());
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE_VERSION);
        return await cache.match(request, { ignoreSearch: true })
          || await cache.match(assetURL("./index.html"))
          || await cache.match(assetURL("./"));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && inScope(new URL(response.url || request.url))) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      return new Response("This Midnight Moves file is not available offline yet. Open the app once online to finish saving it.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
