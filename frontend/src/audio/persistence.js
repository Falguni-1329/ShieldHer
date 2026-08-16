/**
 * persistence.js
 * Keeps the browser alive in background via:
 *   1. Screen Wake Lock (prevents screen dimming → process stays warm)
 *   2. Persistent "guard" notification via SW (Android: pins renderer process)
 *   3. visibilitychange handler to re-acquire Wake Lock on foreground
 *   4. Periodic keepalive ping every 20s (fights aggressive background throttle)
 *
 * PLATFORM REALITY:
 *   Android Chrome: Wake Lock + notification = best-effort minutes/hours background
 *   iOS Safari:     Wake Lock unsupported; JS throttles after ~5-10min on lock screen
 *   Desktop:        Full support; screen lock has no effect on browser tabs
 */

const KEEPALIVE_MS   = 20_000;   // ping interval while backgrounded
const REACQUIRE_MS   = 5_000;    // delay before re-acquiring dropped Wake Lock

let _wakeLock        = null;
let _visHandler      = null;
let _keepaliveTimer  = null;
let _reacquireTimer  = null;
let _swReg           = null;

/* ── Wake Lock ────────────────────────────────────────────────────── */
async function acquireWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    _wakeLock = await navigator.wakeLock.request('screen');
    _wakeLock.addEventListener('release', _onWakeLockReleased);
  } catch {
    // Battery saver or low power mode blocked it — not fatal
  }
}

function _onWakeLockReleased() {
  _wakeLock = null;
  clearTimeout(_reacquireTimer);
  if (document.visibilityState === 'visible') {
    // Immediate re-acquire when visible
    acquireWakeLock();
  } else {
    // Delayed re-acquire — attempt even when hidden (may be denied, that's ok)
    _reacquireTimer = setTimeout(acquireWakeLock, REACQUIRE_MS);
  }
}

async function releaseWakeLock() {
  clearTimeout(_reacquireTimer);
  if (_wakeLock) {
    _wakeLock.removeEventListener('release', _onWakeLockReleased);
    try { await _wakeLock.release(); } catch {}
    _wakeLock = null;
  }
}

/* ── Guard notification (Android keep-alive) ───────────────────────
   SW shows a pinned silent notification. Android's process manager
   treats a process with a visible notification as foreground service.  */
async function showGuardNotification() {
  if (!_swReg) return;
  try {
    _swReg.active?.postMessage({ type: 'show-guard' });
  } catch {}
}

async function dismissGuardNotification() {
  if (!_swReg) return;
  try {
    _swReg.active?.postMessage({ type: 'dismiss-guard' });
  } catch {}
}

/* ── Keepalive ping ────────────────────────────────────────────────
   Tiny fetch to the SW cache to prevent the browser event loop from
   being suspended. Not a server round-trip — hits cache only.        */
function _startKeepalive() {
  _stopKeepalive();
  _keepaliveTimer = setInterval(() => {
    // Touch SW cache — keeps the event loop scheduled
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'keepalive' });
    }
    // Also re-try Wake Lock acquisition in case it was silently released
    if (!_wakeLock && document.visibilityState === 'visible') {
      acquireWakeLock();
    }
  }, KEEPALIVE_MS);
}

function _stopKeepalive() {
  clearInterval(_keepaliveTimer);
  _keepaliveTimer = null;
}

/* ── Visibility handler ────────────────────────────────────────────*/
function _onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    clearTimeout(_reacquireTimer);
    acquireWakeLock();     // re-acquire if released during background
  }
  // intentionally do NOT stop anything on hide — that defeats the purpose
}

/* ── Notification permission ───────────────────────────────────────*/
export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

/* ── Public API ────────────────────────────────────────────────────*/

/**
 * startPersistence()
 * Call once, after mic permission is granted (requires user gesture context).
 * Returns an async stop() function.
 */
export async function startPersistence() {
  // Grab SW registration for notification messaging
  if ('serviceWorker' in navigator) {
    try { _swReg = await navigator.serviceWorker.ready; } catch {}
  }

  await acquireWakeLock();
  await showGuardNotification();
  _startKeepalive();

  _visHandler = _onVisibilityChange;
  document.addEventListener('visibilitychange', _visHandler);

  return async function stopPersistence() {
    document.removeEventListener('visibilitychange', _visHandler);
    _stopKeepalive();
    await releaseWakeLock();
    await dismissGuardNotification();
    _swReg = null;
  };
}

/** True if Wake Lock is currently held */
export function isWakeLockActive() {
  return _wakeLock !== null && _wakeLock.released === false;
}
