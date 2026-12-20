/* Time Sheet: keep the application shell (not the user's records) available offline. */
const root = new URL(self.registration.scope);
const index = new URL('index.html', root).href;
const prefix = `time-sheet-shell:${root.pathname}:`;
const cacheName = `${prefix}v1`;
const assets = ['index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png'].map(path=>new URL(path,root).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== root.origin) return;
  const isApp = req.mode === 'navigate' && (url.pathname === root.pathname || url.pathname === new URL(index).pathname);
  const key = isApp ? index : assets.includes(url.href) ? url.href : null;
  if (!key) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(key);
    if (saved) return saved;
    const response = await fetch(req);
    if (response.ok && !response.redirected) {
      try { await cache.put(key,response.clone()); } catch { /* A full cache must not prevent online use. */ }
    }
    return response;
  })());
});
