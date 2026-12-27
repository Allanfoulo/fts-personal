const CACHE = "fts-personal-v2";
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const html = await (await fetch("/")).text();
      const assets = [
        ...html.matchAll(/(?:src|href)="(\/assets\/[^\"]+)"/g),
      ].map((match) => match[1]);
      const cache = await caches.open(CACHE);
      await cache.addAll([
        ...new Set([
          "/",
          "/icon.svg",
          "/manifest.webmanifest",
          "/fonts/Inter-Regular.woff2",
          "/fonts/Inter-SemiBold.woff2",
          "/fonts/Inter-Bold.woff2",
          ...assets,
        ]),
      ]);
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })()),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin
  )
    return;
  const sensitive = url.searchParams.has("code") || ["/validate-email", "/reset-password", "/confirm-email-change"].includes(url.pathname);
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        if (response.ok && !sensitive) {
          const copy = response.clone();
          try {
            const cache = await caches.open(CACHE);
            await cache.put(event.request, copy);
          } catch {}
        }
        return response;
      })
      .catch(() =>
        sensitive ? caches.match("/") :
        caches
          .match(event.request)
          .then(
            (cached) =>
              cached ||
              (event.request.mode === "navigate"
                ? caches.match("/")
                : Response.error()),
          ),
      ),
  );
});
