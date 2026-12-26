// service-worker.js - KohiLog PWA Offline Cache & Fast Load
const CACHE_NAME = 'kohilog-pwa-v1';
const RUNTIME_CACHE = 'kohilog-runtime-v1';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './db.js',
  './sample-data.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

// Install: pre-cache the core app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
  self.skipWaiting();
});

// Activate: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch strategy:
// - Skip live geocoding / local API requests (always network)
// - Same-origin app shell: network-first with cache fallback (fast updates on GitHub Pages + offline ready)
// - External static assets (Google Fonts, Leaflet CDN, CartoDB tiles): stale-while-revalidate
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never cache live search / geocoding / local API calls
  if (
    url.pathname.includes('/api/') ||
    url.hostname.includes('photon.komoot.io') ||
    url.hostname.includes('nominatim.openstreetmap.org')
  ) {
    return;
  }

  // Same-origin files: Network-first, fallback to cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // External CDN assets (fonts, Leaflet, map tiles): Cache-first / Stale-while-revalidate
  const isCacheableExternal =
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('unpkg.com') ||
    url.hostname.includes('basemaps.cartocdn.com');

  if (isCacheableExternal) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && (res.status === 200 || res.type === 'opaque')) {
                cache.put(req, res.clone());
              }
              return res;
            })
            .catch(() => cached);

          return cached || networkFetch;
        })
      )
    );
  }
});
