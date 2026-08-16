// Assumption: model served at /model/model.json with shard files alongside it.
// Assumption: Background Sync tag = "scream-alert-sync" for offline alert queuing.

const CACHE_VERSION = "sheildher-v1";
const MODEL_CACHE   = "sheildher-model-v1";

const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/offline.html",
  "/worklets/pcm-processor.js",
];

const MODEL_URLS = [
  "/model/model.json",
  "/model/group1-shard1of1.bin",
];

// ─── Install ──────────────────────────────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_VERSION).then((c) => c.addAll(PRECACHE_URLS)),
      caches.open(MODEL_CACHE).then((c) =>
        Promise.all(
          MODEL_URLS.map((url) =>
            c.match(url).then((hit) => (hit ? null : c.add(url)))
          )
        )
      ),
    ]).then(() => self.skipWaiting())
  );
});

// ─── Activate ─────────────────────────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_VERSION && k !== MODEL_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ─── Fetch strategy ───────────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept SOS dispatch — must hit network live.
  if (url.pathname.startsWith("/api/sos")) return;

  // Model files: cache-first (immutable weights).
  if (url.pathname.startsWith("/model/")) {
    event.respondWith(
      caches
        .open(MODEL_CACHE)
        .then((c) => c.match(request).then((hit) => hit || fetch(request)))
    );
    return;
  }

  // App shell: stale-while-revalidate.
  event.respondWith(
    caches.open(CACHE_VERSION).then((c) =>
      c.match(request).then((cached) => {
        const network = fetch(request)
          .then((res) => {
            if (res.ok) c.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});

// ─── Background Sync (offline alert queue) ────────────────────────────────────
self.addEventListener("sync", (event) => {
  if (event.tag === "scream-alert-sync") {
    event.waitUntil(flushAlertQueue());
  }
});

async function flushAlertQueue() {
  const cache = await caches.open(CACHE_VERSION);
  const queued = await cache.match("/__alert_queue__");
  if (!queued) return;

  const alerts = await queued.json();
  for (const alert of alerts) {
    try {
      await fetch("/api/scream-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(alert),
      });
    } catch {
      return; // still offline — leave queue intact, retry on next sync
    }
  }
  await cache.delete("/__alert_queue__");
}

// ─── Push notifications (future: server-push re-engagement) ───────────────────
self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? "SheildHer Alert", {
      body: data.body ?? "Stay safe.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "sheildher-push",
      renotify: true,
    })
  );
});
