// Lets the game open without a connection. The network always comes first, so a new version
// arrives on the next visit. The stored copy is only ever a complete one: files of two
// versions do not work together.
const PREFIX = `doro-${self.registration.scope}-`;
const DONE = './stored-completely';
const PATIENCE = 6000; // ms before a slow connection counts as none, if there is a copy

const fromStore = new Set(); // pages opened from the stored copy take everything from there

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const ownCaches = async () => (await caches.keys()).filter((name) => name.startsWith(PREFIX)).sort().reverse();

async function stored(url) {
  try {
    for (const name of await ownCaches()) {
      const cache = await caches.open(name);
      if (await cache.match(DONE)) return await cache.match(url);
    }
  } catch (_) { /* storage refused: play online only */ }
  return undefined;
}

/** The whole answer, not only its first bytes */
async function complete(request) {
  const answer = await fetch(request, { cache: 'no-cache' });
  if (answer.type === 'opaqueredirect') return answer; // the browser follows it itself
  return new Response(await answer.arrayBuffer(), { status: answer.status, statusText: answer.statusText, headers: answer.headers });
}

async function openPage(e) {
  const copy = await stored(self.registration.scope);
  if (!copy) return fetch(e.request); // nothing to fall back on, so wait as long as it takes
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE));
  const answer = await Promise.race([complete(e.request).catch(() => null), late]);
  if (answer && answer.status < 500) return answer;
  fromStore.add(e.resultingClientId);
  return copy;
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

// ==================== STORING ====================
const LINKS = {
  html: /(?:src|href)="([^":#?]+)"/g,
  css: /url\('([^':]+)'\)/g,
  js: /(?:from|import)\s*'(\.[^']+)'/g,
  webmanifest: /"src":\s*"([^":]+)"/g,
};

/** Every file of the game, found by following the links from the page: Map of url -> { answer, bytes } */
async function collect() {
  const files = new Map();
  const visit = async (url, kind) => {
    if (files.has(url) || !url.startsWith(self.registration.scope)) return;
    files.set(url, null);
    const answer = await fetch(url, { cache: 'no-cache' });
    if (!answer.ok || answer.redirected) throw new Error(`cannot store ${url}`);
    const bytes = await answer.arrayBuffer();
    files.set(url, { answer, bytes });
    const links = LINKS[kind] ? [...new TextDecoder().decode(bytes).matchAll(LINKS[kind])] : [];
    await Promise.all(links.map(([, link]) => visit(new URL(link, url).href, link.split('.').pop())));
  };
  await visit(self.registration.scope, 'html');
  return files;
}

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)];
  return x.every((byte, i) => byte === y[i]);
}

async function keep() {
  const files = await collect();
  // A new version may be going online right now. Twice the same means all files belong together.
  const again = await collect();
  if (files.size !== again.size) return;
  for (const [url, { bytes }] of files) if (!again.has(url) || !sameBytes(bytes, again.get(url).bytes)) return;

  const name = PREFIX + Date.now();
  try {
    const cache = await caches.open(name);
    await Promise.all([...files].map(([url, { answer, bytes }]) => cache.put(url, new Response(bytes, { headers: answer.headers }))));
    await cache.put(DONE, new Response('yes'));
    for (const other of await ownCaches()) if (other < name) await caches.delete(other);
  } catch (_) {
    await caches.delete(name); // no room: the older copy stays
  }
}

let storing = Promise.resolve(); // one at a time, two tabs may ask together
self.addEventListener('message', (e) => {
  if (e.data !== 'keep') return;
  storing = storing.then(keep).catch(() => {}); // offline or refused: the older copy stays
  e.waitUntil(storing);
});
