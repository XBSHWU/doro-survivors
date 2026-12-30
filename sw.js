// Lets the game open without a connection. The network always comes first, so a new version
// arrives on the next visit. The stored copy is only ever a complete one: files of two
// versions do not work together.
const PREFIX = 'doro-';
const DONE = './stored-completely';
const PATIENCE = 6000; // ms before a stalled connection counts as none

const fromStore = new Set(); // pages opened from the stored copy take everything from there

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function stored(url) {
  try {
    for (const name of (await caches.keys()).filter((n) => n.startsWith(PREFIX)).sort().reverse()) {
      const cache = await caches.open(name);
      if (await cache.match(DONE)) return await cache.match(url);
    }
  } catch (_) { /* storage refused: play online only */ }
  return undefined;
}

async function openPage(e) {
  let answer = null;
  try {
    answer = await fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(PATIENCE) });
    if (answer.status < 500) return answer;
  } catch (_) { /* no connection */ }
  const copy = await stored(self.registration.scope);
  if (copy) fromStore.add(e.resultingClientId);
  return copy || answer || Response.error();
}

async function loadFile(e) {
  if (fromStore.has(e.clientId)) {
    const copy = await stored(e.request.url);
    if (copy) return copy;
  }
  try {
    return await fetch(e.request.url, { cache: 'no-cache' }); // ask the server, not the browser's own copy
  } catch (err) {
    const copy = await stored(e.request.url);
    if (copy) return copy;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(e.request.mode === 'navigate' ? openPage(e) : loadFile(e));
});

/** The page started well and names its files: store them all, then drop the older copy */
async function keep(urls) {
  const name = PREFIX + Date.now();
  try {
    const answers = await Promise.all(urls.map((url) => fetch(url, { cache: 'no-cache' })));
    if (!answers.every((a) => a.ok && !a.redirected)) return;
    const cache = await caches.open(name);
    await Promise.all(urls.map((url, i) => cache.put(url, answers[i])));
    await cache.put(DONE, new Response('yes'));
    for (const old of await caches.keys()) if (old.startsWith(PREFIX) && old !== name) await caches.delete(old);
  } catch (_) {
    await caches.delete(name).catch(() => {}); // offline or no room: the older copy stays
  }
}

self.addEventListener('message', (e) => {
  if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data.keep));
});
