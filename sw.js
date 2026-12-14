// sw.js - Service Worker do Capri para funcionamento 100% off-line (sem dependência de servidor)
const CACHE_NAME = 'capri-v68';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './assets/globe-art.png',
  './assets/globe-art-light.png',
  './assets/capri-brand.png',
  './assets/folder-emerald.png',
  './assets/avatars/avatar-1.jpg',
  './assets/avatars/avatar-2.jpg',
  './assets/avatars/avatar-3.jpg',
  './assets/avatars/avatar-4.jpg',
  './assets/avatars/avatar-5.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-192.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS_TO_CACHE.map((url) =>
          fetch(new Request(url, { cache: 'no-store' }))
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

// Network-first ignorando HTTP cache (cache: 'no-store') para atualizar imediatamente no mobile/PWA
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  event.respondWith(
    fetch(event.request, { signal: controller.signal, cache: 'no-store' })
      .then((networkResponse) => {
        clearTimeout(timeoutId);
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        clearTimeout(timeoutId);
        return caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});
