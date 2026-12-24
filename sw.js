// sw.js: makes the app open without internet.
// Network first, the saved copy when that fails or takes too long.
// Editing plan.js needs no change here: every online start saves the new files.
// Only a NEW file has to be added to this list.

const CACHE = 'wobble-1';
const FILES = [
  './',
  'index.html',
  'app.js',
  'engine.js',
  'plan.js',
  'deck.js',
  'store.js',
  'sprites.js',
  'style.css',
  'manifest.webmanifest',
  'fonts/pixelify-sans-latin-700-normal.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
const PATIENCE = 2500;   // ms to wait for a slow network
let slowUntil = 0;       // after one slow answer, use saved copies for a while

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();   // takes over quietly. The page never reloads itself
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  const page = request.mode === 'navigate';
  const key = page ? new URL('./', self.registration.scope).href : url.origin + url.pathname;

  const network = (async () => {
    const answer = await fetch(page ? key : request.url, { cache: 'no-cache' });
    if (answer.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(key, answer.clone());
    }
    return answer;
  })();
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const saved = await caches.match(key);
    if (!saved) return network;
    if (Date.now() < slowUntil) return saved;
    const tooSlow = new Promise((resolve) => setTimeout(resolve, PATIENCE, 'slow'));
    const answer = await Promise.race([network.catch(() => null), tooSlow]);
    if (answer === 'slow') { slowUntil = Date.now() + 30000; return saved; }
    return answer?.ok ? answer : saved;
  })());
});
