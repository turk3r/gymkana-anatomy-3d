importScripts('./offline-files.js');
const prefix = 'gymkana-anatomy-' + encodeURIComponent(new URL(self.registration.scope).pathname) + '-';
const cacheKey = prefix + self.GYMKANA_VERSION;
const index = new URL('./index.html',self.registration.scope).href;
const offlineResources = self.GYMKANA_FILES.map((file) => new URL(file,self.registration.scope).href);
const allowed = new Set(offlineResources);

self.addEventListener('install',(event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheKey);
    try {
      await cache.addAll(offlineResources.map((path) => new Request(path,{cache:'reload'})));
    } catch (error) {
      await caches.delete(cacheKey);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',(event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((key) => key.startsWith(prefix) && key !== cacheKey)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',(event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(self.registration.scope) || url.origin !== self.location.origin) return;
  const scopedIndex = url.pathname === new URL(self.registration.scope).pathname;
  const key = scopedIndex || event.request.mode === 'navigate' ? index : url.href;
  if (!allowed.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheKey);
    const saved = await cache.match(key);
    return saved || fetch(event.request);
  })());
});
