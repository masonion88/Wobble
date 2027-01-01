// sw.js: opens the app without internet, and never with half an update or a broken one.
//
// Every start downloads all files together, as one set. Only a complete set is used.
// When the network is slow or gone, the app opens with the newest set on the phone.
// A set is "good" once the app has started with it. When a newer one does not start
// (a typo in plan.js), index.html opens "?good" and gets the good one back.
//
// Editing a file needs no change here. Only a NEW file has to be added to this list.

const FILES = [
  './',
  'index.html',
  'app.js',
  'engine.js',
  'plan.js',
  'deck.js',
  'finds.js',
  'future.js',
  'post.js',
  'store.js',
  'sprites.js',
  'scene.js',
  'wall.js',
  'style.css',
  'manifest.webmanifest',
  'fonts/pixelify-sans-latin-700-normal.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
const PATIENCE = 2500;   // ms to wait for a slow network
const NOTES = 'wobble-notes';

// The notes say which set is which: { now, next, good }. They live in a cache, because
// iOS stops this worker whenever it likes. One change at a time.
const read = async () => (await caches.match('notes', { cacheName: NOTES }))?.json() ?? {};
let line = Promise.resolve();
const write = (change) => (line = line.catch(() => {}).then(async () => {
  const before = await read();
  const notes = { ...before, ...change(before) };
  await (await caches.open(NOTES)).put('notes', new Response(JSON.stringify(notes)));
  return notes;
}));

async function download() {
  const files = await Promise.all(FILES.map(async (file) => {
    const answer = await fetch(new Request(file, { cache: 'no-cache' }));
    if (!answer.ok) throw new Error(file);
    return [file, answer];
  }));
  const name = `wobble-${Date.now()}`;
  const set = await caches.open(name);
  await Promise.all(files.map(([file, answer]) => set.put(file, answer)));
  const keep = [NOTES, ...Object.values(await write(() => ({ next: name })))];
  for (const old of await caches.keys()) if (!keep.includes(old)) await caches.delete(old);
}

async function openPage(request, fetching) {
  if (fetching) await Promise.race([fetching, new Promise((go) => setTimeout(go, PATIENCE))]);
  const sets = await caches.keys();
  const { now } = await write(({ next, good }) => (fetching
    ? { now: [next, good].find((set) => sets.includes(set)) }
    : { now: good, next: null }));
  return (now && await caches.match('./', { cacheName: now })) || fetch(request).catch(() => caches.match('./'));
}

async function openFile(request, url) {
  const { now } = await read();
  const key = url.origin + url.pathname;
  const saved = now && await caches.match(key, { cacheName: now });
  return saved || fetch(request).catch(async () => await caches.match(key) ?? Response.error());
}

self.addEventListener('install', (event) => {
  event.waitUntil(download().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());   // takes over quietly. A running page is never reloaded
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;      // the mailbox is never stored
  if (request.mode !== 'navigate') return event.respondWith(openFile(request, url));
  const fetching = url.searchParams.has('good') ? null : download().catch(() => {});
  event.waitUntil(fetching);
  event.respondWith(openPage(request, fetching));
});

// The app says it has started, so the set it runs on is good.
self.addEventListener('message', (event) => {
  if (event.data !== 'started') return;
  event.waitUntil(write(({ now, next }) => (now ? { good: now, next: next === now ? null : next } : {})));
});

// A text from future me. Newer iPhones show it by themselves (event.notification is there). The others need this.
self.addEventListener('push', (event) => {
  const show = () => {
    let text = {};
    try { text = event.data.json().notification; } catch { /* then without words */ }
    return self.registration.showNotification(text.title ?? 'You, at 80', { body: text.body ?? '', lang: 'en-US', dir: 'ltr', data: text.navigate });
  };
  event.waitUntil(Promise.all([event.notification ? null : show(), navigator.setAppBadge?.(1).catch(() => {})]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.navigate ?? event.notification.data ?? './'));
});
