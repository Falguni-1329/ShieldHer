/* ===================================================================
   SheildHer — Service Worker v1.0.0
   Cache-first strategy with network fallback for offline PWA support
   =================================================================== */

const CACHE_NAME = 'sheildher-pwa-v3';
const OFFLINE_URL = './offline.html';

/* --- Assets to pre-cache on install --- */
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './offline.html',
  './assets/logo.jpeg',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png',
  // AI model files — precached for offline distress detection
  './models/tfjs_model/model.json',
  './models/tfjs_model/group1-shard1of1.bin',
  './models/mel_filterbank.json',
  // AudioWorklet processor — needed for mic capture
  './audio-capture-processor.js',
];

/* --- External resources to cache on first fetch --- */
const EXTERNAL_CACHEABLE = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
];

/* ------------------------------------------------------------------ */
/*  INSTALL — Pre-cache critical assets                                */
/* ------------------------------------------------------------------ */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing SheildHer Service Worker v2...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Pre-caching critical assets');
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(() => {
        // Skip waiting — activate immediately
        return self.skipWaiting();
      })
      .catch((err) => {
        console.error('[SW] Pre-cache failed:', err);
      })
  );
});

/* ------------------------------------------------------------------ */
/*  ACTIVATE — Clean up old caches                                     */
/* ------------------------------------------------------------------ */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating SheildHer Service Worker v2...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        // Claim all open tabs immediately
        return self.clients.claim();
      })
  );
});

/* ------------------------------------------------------------------ */
/*  FETCH — Network-first for JS/HTML, Cache-first with revalidate for static  */
/* ------------------------------------------------------------------ */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // Strategy: Navigation and JS requests → Network-first (always get latest code)
  if (request.mode === 'navigate' || url.pathname.endsWith('.js') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(request)
            .then((cached) => cached || caches.match(OFFLINE_URL));
        })
    );
    return;
  }

  // Strategy: Static assets → Cache-first with network fallback
  const isExternal = EXTERNAL_CACHEABLE.some((domain) => url.hostname.includes(domain));

  if (url.origin === self.location.origin || isExternal) {
    event.respondWith(
      caches.match(request)
        .then((cached) => {
          if (cached) {
            // Return cached version, but also update cache in background (stale-while-revalidate)
            const fetchPromise = fetch(request)
              .then((response) => {
                if (response && response.status === 200) {
                  const clone = response.clone();
                  caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                }
                return response;
              })
              .catch(() => cached);

            return cached;
          }

          // Not in cache — fetch from network and cache it
          return fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                const clone = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
              }
              return response;
            })
            .catch(() => {
              // If it's an image, return a placeholder
              if (request.destination === 'image') {
                return new Response(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect fill="#5C1620" width="200" height="200"/><text fill="#C99A3E" x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="14">Offline</text></svg>',
                  { headers: { 'Content-Type': 'image/svg+xml' } }
                );
              }
            });
        })
    );
  }
});

/* ------------------------------------------------------------------ */
/*  MESSAGE HANDLERS — Guard notification + keepalive (persistence.js)  */
/* ------------------------------------------------------------------ */
self.addEventListener('message', (event) => {
  const { type } = event.data || {};

  // Guard notification: Android treat renderer with visible notification
  // as a foreground service, preventing process kill.
  if (type === 'show-guard') {
    self.registration.showNotification('🛡️ SheildHer Active', {
      body: 'Audio distress detection is running in the background.',
      icon: './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
      tag: 'sheildher-guard',
      silent: true,
      requireInteraction: true,
      actions: [{ action: 'open', title: 'Open SheildHer' }],
    }).catch(() => {});
  }

  if (type === 'dismiss-guard') {
    self.registration.getNotifications({ tag: 'sheildher-guard' })
      .then((notifications) => {
        notifications.forEach((n) => n.close());
      })
      .catch(() => {});
  }

  // Keepalive ping: prevents browser from suspending the event loop
  // while the app is backgrounded. No-op by design — just the act of
  // receiving the message keeps the SW alive.
  if (type === 'keepalive') {
    // Intentional no-op — the message delivery itself is the keepalive.
  }

  // SOS dispatch notification: show urgent alert with vibration
  if (type === 'sos-dispatched') {
    self.registration.showNotification('🚨 SOS DISPATCHED', {
      body: event.data.message || 'Emergency alert sent to your contacts.',
      icon: './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
      tag: 'sheildher-sos',
      vibrate: [200, 100, 200, 100, 500, 200, 500],
      requireInteraction: true,
      actions: [
        { action: 'open', title: 'Open SheildHer' },
        { action: 'cancel', title: 'Cancel SOS' },
      ],
    }).catch(() => {});
  }
});

/* ------------------------------------------------------------------ */
/*  PUSH NOTIFICATION — Ready for future use                           */
/* ------------------------------------------------------------------ */
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};

  const options = {
    body: data.body || 'SheildHer safety alert',
    icon: './icons/icon-192x192.png',
    badge: './icons/icon-72x72.png',
    vibrate: [200, 100, 200, 100, 200],
    tag: data.tag || 'sheildher-alert',
    requireInteraction: true,
    actions: [
      { action: 'open', title: 'Open SheildHer' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(
      data.title || '🛡️ SheildHer Alert',
      options
    )
  );
});

/* Handle notification click */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        // Focus existing window if open
        for (const client of clients) {
          if (client.url.includes('index.html') && 'focus' in client) {
            return client.focus();
          }
        }
        // Otherwise open new window
        return self.clients.openWindow('./index.html');
      })
  );
});
