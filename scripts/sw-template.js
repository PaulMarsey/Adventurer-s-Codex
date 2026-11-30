// Service worker for the installed web app. scripts/build-web.mjs fills in the
// placeholders and writes the result to dist/sw.js.
//
// - Install: store every file of this build so the app opens offline.
// - Pages: try the network first so you get the newest version when online,
//   fall back to the stored copy when offline or the network is slow.
// - Everything else (scripts, fonts, icons): use the stored copy.

const VERSION = '__VERSION__';
const BASE = '__BASE__';
const PRECACHE = [/*__PRECACHE__*/];
const CACHE = `codex-${VERSION}`;
const SHELL = `${BASE}/`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('codex-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(`${BASE}/`)) return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request));
  } else {
    event.respondWith(stored(request));
  }
});

async function page(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).catch(() => null);
  // Don't keep someone waiting on a slow connection if we can open offline.
  const slow = new Promise((resolve) => setTimeout(resolve, 3500, 'slow'));
  const first = await Promise.race([network, slow]);
  if (first && first !== 'slow') return first;
  const shell = await cache.match(SHELL);
  if (shell) return shell;
  return (await network) ?? Response.error();
}

async function stored(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}
