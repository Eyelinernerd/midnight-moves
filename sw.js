/* Midnight Moves offline cache. Bump CACHE_VERSION whenever the app assets change. */
const CACHE_VERSION = "midnight-moves-static-20261222-instructions-1";
const CACHE_PREFIX = "midnight-moves-static-";
const APP_SCOPE = new URL("./", self.registration.scope);
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png",
  "./app-chunks/workout-tidy-00.txt",
  "./app-chunks/workout-tidy-01.txt",
  "./app-chunks/workout-tidy-02.txt",
  "./app-chunks/workout-tidy-03.txt",
  "./app-chunks/workout-tidy-04.txt",
  "./app-chunks/workout-tidy-05.txt",
  "./app-chunks/workout-tidy-06.txt",
  "./app-chunks/workout-tidy-07.txt",
  "./app-chunks/workout-tidy-08.txt",
  "./app-chunks/workout-tidy-09.txt",
  "./app-chunks/workout-tidy-10.txt",
  "./app-chunks/workout-tidy-11.txt",
  "./app-chunks/workout-tidy-12.txt",
  "./app-chunks/workout-tidy-13.txt",
  "./app-chunks/workout-tidy-14.txt",
  "./app-chunks/workout-tidy-15.txt",
  "./app-chunks/workout-tidy-16.txt",
  "./app-chunks/workout-tidy-17.txt",
  "./app-chunks/workout-tidy-18.txt"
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
