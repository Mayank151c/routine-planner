const BUILD_ID = "__BUILD_ID__";
const CACHE_NAME = `rhythm-${BUILD_ID}`;
const CORE_ASSETS = ["/", "/manifest.webmanifest", "/icons/rhythm-192.svg", "/icons/rhythm-512.svg"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const navigationResponse = await fetch(`/?build=${BUILD_ID}`, { cache: "no-store" });
    const navigationHtml = await navigationResponse.clone().text();
    const assetPaths = [...navigationHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(match => match[1]);
    await cache.put("/", navigationResponse);
    await Promise.all([...CORE_ASSETS.slice(1), ...assetPaths].map(async assetPath => {
      const response = await fetch(assetPath, { cache: "no-store" });
      if (!response.ok) throw new Error(`Unable to cache ${assetPath}`);
      await cache.put(assetPath, response);
    }));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("rhythm-") && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        await cache.put("/", response.clone());
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match("/")) || new Response("Rhythm is offline and has not been cached yet.", { status: 503 });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(new URL(request.url).pathname, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(new URL(request.url).pathname, response.clone());
    }
    return response;
  })());
});
