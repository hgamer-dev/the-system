const CACHE_NAME = 'the-system-v1';
const urlsToCache = [
  '/',
  '/style.css',
  '/script.js',
  '/manifest.json'
];

// Install hone pe files cache karo
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache);
    })
  );
});

// Fetch requests ko intercept karo
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Agar cache mein hai, wahi do; nahi to network se lao
      return response || fetch(event.request);
    })
  );
});

// Purane caches clean karo
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
});