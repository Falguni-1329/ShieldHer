/**
 * locationService.js — SheildHer GPS Location Service
 *
 * Provides GPS location retrieval with a fallback chain:
 *   1. High accuracy (GPS hardware) — best for SOS situations
 *   2. Coarse location (cell/wifi) — fallback if GPS is slow/denied
 *
 * Also provides continuous tracking for active SOS events
 * and handles all permission edge cases gracefully.
 *
 * BROWSER LIMITATIONS:
 *   - Requires HTTPS (or localhost) for Geolocation API
 *   - User must grant location permission
 *   - Some browsers require the page to be visible for GPS updates
 *   - iOS Safari may stop location updates when the page is backgrounded
 */

// ─── Configuration ──────────────────────────────────────────────────────────
const HIGH_ACCURACY_TIMEOUT = 10000;  // 10s for GPS lock
const COARSE_TIMEOUT        = 5000;   // 5s for cell/wifi fallback
const TRACKING_INTERVAL     = 5000;   // 5s between tracking updates

let _watchId = null;
let _trackingCallbacks = [];

// ─── Permission Check ───────────────────────────────────────────────────────

/**
 * Check if Geolocation API is available and what the permission state is.
 * Returns: 'granted' | 'denied' | 'prompt' | 'unavailable'
 */
export async function checkLocationPermission() {
  if (!('geolocation' in navigator)) return 'unavailable';

  try {
    // Modern Permissions API — not supported everywhere
    if ('permissions' in navigator) {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      return status.state; // 'granted', 'denied', or 'prompt'
    }
  } catch {
    // Permissions API not available — we'll find out on first use
  }

  return 'prompt';
}

// ─── Single Position Retrieval ──────────────────────────────────────────────

/**
 * Get the current GPS position with a high-accuracy → coarse fallback chain.
 *
 * @returns {Promise<{lat: number, lng: number, accuracy: number, timestamp: number}>}
 * @throws {Error} If location is completely unavailable or denied
 */
export async function getCurrentPosition() {
  if (!('geolocation' in navigator)) {
    throw new Error('Geolocation API not available in this browser');
  }

  try {
    // Attempt 1: High accuracy (GPS hardware)
    const pos = await _getPosition({
      enableHighAccuracy: true,
      timeout: HIGH_ACCURACY_TIMEOUT,
      maximumAge: 0,
    });
    return _formatPosition(pos);
  } catch (highAccErr) {
    console.warn('[Location] High accuracy failed, trying coarse:', highAccErr.message);

    try {
      // Attempt 2: Coarse location (cell tower / wifi)
      const pos = await _getPosition({
        enableHighAccuracy: false,
        timeout: COARSE_TIMEOUT,
        maximumAge: 30000, // accept cached position up to 30s old
      });
      return _formatPosition(pos);
    } catch (coarseErr) {
      // Both attempts failed
      throw new Error(
        _mapGeolocationError(coarseErr.code || 0) +
        ' (high accuracy also failed: ' + highAccErr.message + ')'
      );
    }
  }
}

/**
 * Get a cached/quick position (accepts stale data up to 60s).
 * Use this for non-emergency UI updates (e.g., showing current location on map).
 */
export async function getQuickPosition() {
  if (!('geolocation' in navigator)) return null;

  try {
    const pos = await _getPosition({
      enableHighAccuracy: false,
      timeout: 3000,
      maximumAge: 60000, // accept 60s stale cache
    });
    return _formatPosition(pos);
  } catch {
    return null;
  }
}

// ─── Continuous Tracking (for active SOS) ───────────────────────────────────

/**
 * Start continuous GPS tracking. Each new position fires the callback.
 *
 * @param {function} onPosition - Called with {lat, lng, accuracy, timestamp}
 * @param {function} [onError]  - Called with error message string
 * @returns {function} stop — call this to stop tracking
 *
 * BROWSER LIMITATION: On iOS Safari, tracking may pause when the page is
 * backgrounded. On Android Chrome, Wake Lock + foreground notification helps
 * keep it alive (handled by persistence.js).
 */
export function startTracking(onPosition, onError) {
  if (!('geolocation' in navigator)) {
    onError?.('Geolocation not available');
    return () => {};
  }

  // Stop any existing tracking first
  stopTracking();

  _watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const formatted = _formatPosition(pos);
      onPosition(formatted);

      // Also notify all registered tracking callbacks
      _trackingCallbacks.forEach(cb => {
        try { cb(formatted); } catch {}
      });
    },
    (err) => {
      const msg = _mapGeolocationError(err.code);
      console.error('[Location] Tracking error:', msg);
      onError?.(msg);
    },
    {
      enableHighAccuracy: true,
      timeout: HIGH_ACCURACY_TIMEOUT,
      maximumAge: 0,
    }
  );

  return () => stopTracking();
}

/**
 * Stop continuous GPS tracking.
 */
export function stopTracking() {
  if (_watchId !== null) {
    navigator.geolocation.clearWatch(_watchId);
    _watchId = null;
  }
  _trackingCallbacks = [];
}

/**
 * Register an additional callback for position updates during active tracking.
 * Useful for multiple consumers (e.g., API upload + UI update).
 */
export function onTrackingUpdate(callback) {
  _trackingCallbacks.push(callback);
  return () => {
    _trackingCallbacks = _trackingCallbacks.filter(cb => cb !== callback);
  };
}

/**
 * Check if tracking is currently active.
 */
export function isTracking() {
  return _watchId !== null;
}

// ─── Internal Helpers ───────────────────────────────────────────────────────

function _getPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function _formatPosition(pos) {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: pos.coords.accuracy, // meters
    altitude: pos.coords.altitude,
    speed: pos.coords.speed,
    heading: pos.coords.heading,
    timestamp: pos.timestamp,
  };
}

function _mapGeolocationError(code) {
  switch (code) {
    case 1: return 'Location permission denied. Please enable location access in your browser settings.';
    case 2: return 'Location unavailable. GPS signal may be blocked (indoors, airplane mode).';
    case 3: return 'Location request timed out. Please try again.';
    default: return 'Unknown location error.';
  }
}

/**
 * Format coordinates for display: "28.6139°N, 77.2090°E"
 */
export function formatCoords(lat, lng) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
}

/**
 * Generate a Google Maps link for given coordinates.
 */
export function getMapsLink(lat, lng) {
  return `https://maps.google.com/maps?q=${lat},${lng}`;
}
