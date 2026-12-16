/* Service worker : met tout le site en cache pour qu'il marche sans internet.
   La liste des fichiers et la version viennent de precache.js, généré par
   tools/build.mjs. Ce fichier-ci n'a pas besoin d'être modifié. */
importScripts('precache.js');

const CACHE = `hub-noel-${self.PRECACHE_VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(self.PRECACHE_FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hub-noel-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll())
      .then((clients) => clients.forEach((c) => c.postMessage({ type: 'updated', version: self.PRECACHE_VERSION })))
  );
});

/* Cache d'abord : instantané et hors ligne. Ce qui n'est pas en cache est demandé au réseau. */
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(() => {
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
