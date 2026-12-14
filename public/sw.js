// SNI Portal Service Worker - PWA Compliant (Non-interfering network pass-through)
const CACHE_NAME = 'sni-pwa-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Pass through all requests natively to avoid stale bundles or Firestore/Auth interference
self.addEventListener('fetch', () => {
  return;
});
