const cacheName = "grocio-__HASH__";
const assets = ["/", "/style.css", "/app.js", "/sync.js", "/ui.js", "/i18n.js", "/locales.js", "/settings.js", "/transfer.js",
  "/mark.svg", "/mark-192.png", "/mark-512.png", "/groceries.svg", "/manifest.webmanifest"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("grocio-") && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || !assets.includes(url.pathname)) return;
  event.respondWith(caches.open(cacheName).then(async cache => await cache.match(url.pathname) || fetch(event.request)));
});
