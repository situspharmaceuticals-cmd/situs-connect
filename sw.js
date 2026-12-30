const CACHE_NAME = 'situs-pharma-v134';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './css/screens.css',
  './css/print.css',
  './config/site-config.js',
  './data/catalog.js',
  './js/app.js',
  './js/state.js',
  './js/supabase-sync.js',
  './js/icons.js',
  './js/packaging-art.js',
  './js/qr-generator.js',
  './js/pdf-generator.js',
  './js/components/header-nav.js',
  './js/components/modals.js',
  './js/components/product-card.js',
  './js/components/toast.js',
  './js/screens/home.js',
  './js/screens/services.js',
  './js/screens/speciality.js',
  './js/screens/products.js',
  './js/screens/orders.js',
  './js/screens/visuals.js',
  './js/screens/about.js',
  './js/screens/customizer.js',
  './assets/icon-192.svg',
  './assets/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
