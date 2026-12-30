// Lets the game open without a connection. The network always comes first, so a new
// version arrives on the next visit; the stored copy is only for when there is none.
const CACHE = 'doro-survivors';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request.url, { cache: 'no-cache' }); // ask the server, not the browser's own copy
      if (fresh.ok) await cache.put(request.url, fresh.clone());
      return fresh;
    } catch (err) {
      const stored = await cache.match(request, { ignoreSearch: true });
      if (stored) return stored;
      throw err;
    }
  })());
});
