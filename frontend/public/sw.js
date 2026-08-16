/* ===================================================================
   SheildHer Service Worker — v3.0.0
   Adds: model cache, worklet cache, Background Sync queue,
         persistent guard notification for Android background keep-alive.
   =================================================================== */

const APP_CACHE   = 'sheildher-app-v3';
const MODEL_CACHE = 'sheildher-model-v1'; // immutable — never bust this
const OFFLINE_URL = './offline.html';
const GUARD_TAG   = 'sheildher-guard';

const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './offline.html',
  './audio-capture-processor.js',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png',
];

// Model files cached separately — cache-first forever (weights never change)
const MODEL_FILES = [
  './models/tfjs_model/model.json',
  './models/tfjs_model/group1-shard1of1.bin',
  './models/mel_filterbank.json',
];

/* ── INSTALL ─────────────────────────────────────────────────────────────── */
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(APP_CACHE).then((c) => c.addAll(APP_SHELL)),
      caches.open(MODEL_CACHE).then((c) =>
        Promise.all(
          MODEL_FILES.map((url) =>
            c.match(url).then((hit) => (hit ? null : c.add(url)))
          )
        )
      ),
    ]).then(() => self.skipWaiting())
  );
});

/* ── ACTIVATE ────────────────────────────────────────────────────────────── */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== APP_CACHE && k !== MODEL_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* ── FETCH ───────────────────────────────────────────────────────────────── */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  // Never intercept SOS dispatch
  if (url.pathname.includes('/api/sos')) return;

  // Model files: cache-first, never revalidate (immutable weights)
  if (url.pathname.includes('/models/')) {
    event.respondWith(
      caches.open(MODEL_CACHE).then((c) =>
        c.match(request).then((hit) => hit || fetch(request).then((res) => {
          if (res.ok) c.put(request, res.clone());
          return res;
        }))
      )
    );
    return;
  }

  // App shell + JS/HTML: network-first, fallback to cache
  if (
    request.mode === 'navigate' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.html')
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            caches.open(APP_CACHE).then((c) => c.put(request, res.clone()));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then((hit) => hit || caches.match(OFFLINE_URL))
        )
    );
    return;
  }

  // Static assets: stale-while-revalidate
  event.respondWith(
    caches.open(APP_CACHE).then((c) =>
      c.match(request).then((cached) => {
        const fresh = fetch(request).then((res) => {
          if (res.ok) c.put(request, res.clone());
          return res;
        }).catch(() => cached);
        return cached || fresh;
      })
    )
  );
});

/* ── BACKGROUND SYNC — flush queued SOS alerts when back online ──────────── */
self.addEventListener('sync', (event) => {
  if (event.tag === 'sheildher-sos-sync') {
    event.waitUntil(flushSOSQueue());
  }
  if (event.tag === 'sheildher-alert-sync') {
    event.waitUntil(flushAlertQueue());
  }
});

async function flushSOSQueue() {
  const cache  = await caches.open(APP_CACHE);
  const queued = await cache.match('/__sos_queue__');
  if (!queued) return;
  const items = await queued.json();
  for (const item of items) {
    try {
      await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch {
      return; // still offline — leave queue, retry on next sync
    }
  }
  await cache.delete('/__sos_queue__');
}

async function flushAlertQueue() {
  const cache  = await caches.open(APP_CACHE);
  const queued = await cache.match('/__alert_queue__');
  if (!queued) return;
  const items = await queued.json();
  for (const item of items) {
    try {
      await fetch('/api/scream-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch {
      return;
    }
  }
  await cache.delete('/__alert_queue__');
}

/* ── PERSISTENT GUARD NOTIFICATION (Android background keep-alive) ────────
   Called from the main thread via: reg.active.postMessage({type:'show-guard'})
   A visible notification prevents Android Chrome from killing the renderer
   process. requireInteraction:true keeps it pinned until explicitly dismissed. */
self.addEventListener('message', async (event) => {
  if (event.data?.type === 'show-guard') {
    const notifs = await self.registration.getNotifications({ tag: GUARD_TAG });
    if (notifs.length > 0) return; // already showing
    await self.registration.showNotification('SheildHer is active', {
      body: 'Listening for distress signals. Tap to open.',
      icon: './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
      tag: GUARD_TAG,
      silent: true,
      requireInteraction: true,
    });
  }

  if (event.data?.type === 'dismiss-guard') {
    const notifs = await self.registration.getNotifications({ tag: GUARD_TAG });
    notifs.forEach((n) => n.close());
  }

  // Main thread posts a scream alert payload here when offline
  if (event.data?.type === 'queue-alert') {
    const cache = await caches.open(APP_CACHE);
    const existing = await cache.match('/__alert_queue__');
    const queue = existing ? await existing.json() : [];
    queue.push(event.data.payload);
    await cache.put(
      '/__alert_queue__',
      new Response(JSON.stringify(queue), { headers: { 'Content-Type': 'application/json' } })
    );
  }
});

/* ── PUSH — server-triggered re-engagement ───────────────────────────────── */
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? '🛡️ SheildHer Alert', {
      body:               data.body ?? 'SheildHer safety alert',
      icon:               './icons/icon-192x192.png',
      badge:              './icons/icon-72x72.png',
      vibrate:            [200, 100, 200, 100, 200],
      tag:                data.tag ?? 'sheildher-push',
      requireInteraction: true,
      actions: [
        { action: 'open',    title: 'Open SheildHer' },
        { action: 'dismiss', title: 'Dismiss' },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const c of clients) {
          if ('focus' in c) return c.focus();
        }
        return self.clients.openWindow('./index.html');
      })
  );
});
