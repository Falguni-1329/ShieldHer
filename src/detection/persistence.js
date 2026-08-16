// Assumption: Notification permission must be granted before calling startPersistence().
// Assumption: HTTPS origin required for both Wake Lock and Notification APIs.

const NOTIF_TAG     = "sheildher-guard";
const REACQUIRE_MS  = 30_000; // re-acquire Wake Lock if released

let _wakeLock      = null;
let _reacquireTimer = null;
let _guardNotif    = null;

// ─── Wake Lock ────────────────────────────────────────────────────────────────
async function acquireWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    _wakeLock = await navigator.wakeLock.request("screen");
    _wakeLock.addEventListener("release", onWakeLockReleased);
  } catch {
    /* silently fail — e.g. battery saver forced it off */
  }
}

function onWakeLockReleased() {
  _wakeLock = null;
  // Page still visible? Reacquire immediately; otherwise wait.
  if (document.visibilityState === "visible") {
    acquireWakeLock();
  } else {
    _reacquireTimer = setTimeout(acquireWakeLock, REACQUIRE_MS);
  }
}

async function releaseWakeLock() {
  clearTimeout(_reacquireTimer);
  if (_wakeLock) {
    _wakeLock.removeEventListener("release", onWakeLockReleased);
    await _wakeLock.release();
    _wakeLock = null;
  }
}

// ─── Persistent notification (Android: keeps renderer process alive) ──────────
async function showGuardNotification() {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  // On Android Chrome, a visible notification prevents the browser process
  // from being killed by the OS while the PWA is in the background.
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification("SheildHer is active", {
      body: "Listening for distress signals. Tap to open.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: NOTIF_TAG,
      renotify: false,
      silent: true,
      // requireInteraction keeps it pinned on desktop/Android
      requireInteraction: true,
    });
  }
}

async function dismissGuardNotification() {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  const notifs = await reg.getNotifications({ tag: NOTIF_TAG });
  notifs.forEach((n) => n.close());
}

// ─── Visibility change handler ────────────────────────────────────────────────
function onVisibilityChange() {
  if (document.visibilityState === "visible") {
    clearTimeout(_reacquireTimer);
    acquireWakeLock();
  }
  // Do NOT stop detection on hide — that is the whole point.
}

// ─── Public API ───────────────────────────────────────────────────────────────
/**
 * startPersistence() — call once after mic permission is granted.
 * Returns a stop() function to clean everything up.
 */
export async function startPersistence() {
  await acquireWakeLock();
  await showGuardNotification();
  document.addEventListener("visibilitychange", onVisibilityChange);

  return async function stop() {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    await releaseWakeLock();
    await dismissGuardNotification();
  };
}

/**
 * requestNotificationPermission() → "granted" | "denied" | "default"
 * Call this during an explicit user gesture (button click).
 */
export async function requestNotificationPermission() {
  if (!("Notification" in window)) return "denied";
  if (Notification.permission === "granted") return "granted";
  return Notification.requestPermission();
}
