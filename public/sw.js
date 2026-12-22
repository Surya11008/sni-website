// SNI Portal Service Worker — PWA Compliant + Push & Device Notifications
const DEFAULT_ICON = '/Images/pwa-icon-192.png';
const DEFAULT_BADGE = '/Images/favicon-64.png';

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

// Pass through network requests natively to avoid stale bundles or Firestore/Auth interference
self.addEventListener('fetch', () => {
  return;
});

function showSniNotification(payload = {}) {
  const title = payload.title || 'SNI Update';
  const targetUrl = payload.url || '/';
  const options = {
    body: payload.body || 'New update available on SNI.',
    icon: payload.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_BADGE,
    image: payload.image || undefined,
    tag: payload.tag || payload.id || `sni-${Date.now()}`,
    renotify: true,
    vibrate: [140, 60, 140],
    data: {
      url: targetUrl,
      id: payload.id || '',
    },
    actions: [
      { action: 'open', title: 'Open' },
    ],
  };
  return self.registration.showNotification(title, options);
}

// Handle real Web Push / FCM background push messages
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      const json = event.data.json();
      const notif = json.notification || {};
      const data = json.data || {};
      payload = {
        id: data.id || json.messageId || `push-${Date.now()}`,
        title: notif.title || data.title || 'SNI Update',
        body: notif.body || data.body || 'New update available on SNI.',
        image: notif.image || data.image || undefined,
        icon: notif.icon || data.icon || DEFAULT_ICON,
        url: data.url || notif.click_action || '/',
      };
    } catch {
      payload = {
        title: 'SNI Update',
        body: event.data.text() || 'New update available on SNI.',
        url: '/',
      };
    }
  }
  event.waitUntil(showSniNotification(payload));
});

// Allow client app to display OS/device notifications through the Service Worker
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SNI_SHOW_NOTIFICATION') {
    event.waitUntil(showSniNotification(event.data.payload || {}));
  }
});

// Open the exact linked page/album when user taps the phone notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          if (client.url.includes(self.location.origin)) {
            client.navigate(targetUrl).catch(() => {});
            return client.focus();
          }
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
