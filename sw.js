// sw.js - Service Worker para funcionamento 100% off-line (PWA)
const CACHE_NAME = 'capri-v21';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './assets/globe-art.png',
  './assets/capri-brand.png',
  './assets/padlock-emerald.png',
  './assets/avatars/avatar-1.jpg',
  './assets/avatars/avatar-2.jpg',
  './assets/avatars/avatar-3.jpg',
  './assets/avatars/avatar-4.jpg',
  './assets/avatars/avatar-5.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Removendo cache antigo:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Estratégia Network First com fallback para cache:
// Garante que qualquer atualização no código seja carregada imediatamente quando online,
// e garante funcionamento 100% off-line quando desconectado.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Bypassa requisições de API para nunca salvar dados de usuários no cache de estáticos
  if (event.request.url.includes('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});
