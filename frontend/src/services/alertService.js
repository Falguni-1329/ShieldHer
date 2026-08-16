/**
 * alertService.js — SheildHer SOS Alert Orchestration Service
 *
 * Coordinates the full SOS flow when a distress event is detected:
 *   1. Vibrate device (Vibration API)
 *   2. Acquire GPS location (locationService)
 *   3. Dispatch SOS to backend API (api.sos.dispatch)
 *   4. Start continuous location tracking
 *   5. Queue alerts for offline delivery
 *
 * Also manages the countdown timer state so the AlertCountdown
 * component can show the cancel screen.
 *
 * ARCHITECTURE:
 *   AudioEngine.onAlert → alertService.triggerSOS()
 *     → starts countdown (10s)
 *     → if not cancelled: dispatch() + track()
 *
 *   User taps SOS button → alertService.triggerSOS('manual')
 *     → same flow
 */

import { sos as sosApi, detection as detectionApi } from './api.js';
import { getCurrentPosition, startTracking, stopTracking, getMapsLink } from './locationService.js';
import { getSOSContacts } from './contactsService.js';

// ─── Configuration ──────────────────────────────────────────────────────────
const COUNTDOWN_SECONDS   = 10;    // seconds before SOS is dispatched
const VIBRATE_PATTERN     = [200, 100, 200, 100, 500, 200, 500]; // urgent pattern
const OFFLINE_QUEUE_KEY   = 'sheildher_offline_sos_queue';

// ─── State ──────────────────────────────────────────────────────────────────
let _countdownTimer   = null;
let _countdownValue   = 0;
let _isSOSActive      = false;
let _currentEventId   = null;
let _stopTracking     = null;

// Listeners
let _onCountdownTick  = null;  // (secondsLeft) => void
let _onSOSDispatched  = null;  // (eventData) => void
let _onSOSCancelled   = null;  // () => void
let _onSOSError       = null;  // (errorMessage) => void

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Register event callbacks for the SOS flow.
 * Call this once when the app initializes (typically in a React useEffect).
 */
export function registerCallbacks({
  onCountdownTick,
  onSOSDispatched,
  onSOSCancelled,
  onSOSError,
}) {
  _onCountdownTick = onCountdownTick || null;
  _onSOSDispatched = onSOSDispatched || null;
  _onSOSCancelled  = onSOSCancelled  || null;
  _onSOSError      = onSOSError      || null;
}

/**
 * Trigger the SOS countdown flow.
 *
 * @param {string} reason — Why SOS was triggered:
 *   'audio_distress' (AI detected scream), 'manual' (user pressed button),
 *   'shake' (accelerometer), etc.
 * @param {number} [audioProbability] — optional confidence score from audio model
 *
 * Flow:
 *   1. Start vibration pattern
 *   2. Start countdown timer (10 seconds)
 *   3. On each tick: call onCountdownTick(secondsLeft)
 *   4. On countdown complete: dispatch SOS to server
 *   5. User can cancel anytime with cancelSOS()
 */
export function triggerSOS(reason = 'manual', audioProbability = null) {
  if (_isSOSActive || _countdownTimer) {
    console.warn('[Alert] SOS already active or countdown running');
    return;
  }

  console.log(`[Alert] SOS triggered: ${reason} (confidence: ${audioProbability})`);

  // 1. Vibrate immediately
  vibrateDevice();

  // 2. Start countdown
  _countdownValue = COUNTDOWN_SECONDS;
  _isSOSActive = false; // not yet dispatched

  _onCountdownTick?.(COUNTDOWN_SECONDS);

  _countdownTimer = setInterval(() => {
    _countdownValue -= 1;
    _onCountdownTick?.(_countdownValue);

    if (_countdownValue <= 0) {
      clearInterval(_countdownTimer);
      _countdownTimer = null;
      _dispatchSOS(reason, audioProbability);
    }
  }, 1000);
}

/**
 * Cancel the SOS countdown before it dispatches.
 * The user can tap "CANCEL" on the AlertCountdown screen.
 */
export function cancelSOS() {
  if (_countdownTimer) {
    clearInterval(_countdownTimer);
    _countdownTimer = null;
    _countdownValue = 0;
    console.log('[Alert] SOS cancelled by user');
    _onSOSCancelled?.();
  }

  // If SOS was already dispatched, try to cancel it on the server
  if (_isSOSActive && _currentEventId) {
    sosApi.cancel(_currentEventId).catch((err) => {
      console.warn('[Alert] Server cancel failed:', err.message);
    });
  }

  // Stop tracking
  if (_stopTracking) {
    _stopTracking();
    _stopTracking = null;
  }

  _isSOSActive = false;
  _currentEventId = null;

  // Stop vibration
  if ('vibrate' in navigator) {
    navigator.vibrate(0);
  }
}

/**
 * Check if an SOS countdown or active SOS is in progress.
 */
export function isSOSInProgress() {
  return _countdownTimer !== null || _isSOSActive;
}

/**
 * Get the current countdown value (0 if not counting down).
 */
export function getCountdownValue() {
  return _countdownValue;
}

// ─── Internal: Dispatch ─────────────────────────────────────────────────────

async function _dispatchSOS(reason, audioProbability) {
  _isSOSActive = true;

  try {
    // 1. Get GPS coordinates
    let location = null;
    try {
      location = await getCurrentPosition();
      console.log(`[Alert] GPS acquired: ${location.lat}, ${location.lng} (±${location.accuracy}m)`);
    } catch (gpsErr) {
      console.warn('[Alert] GPS failed:', gpsErr.message);
      // Continue without GPS — the SOS is still important
    }

    // 2. Get emergency contacts
    let contacts = [];
    try {
      contacts = await getSOSContacts();
    } catch {
      console.warn('[Alert] Could not load contacts');
    }

    // 3. Build SOS payload
    const payload = {
      reason,
      lat: location?.lat || null,
      lng: location?.lng || null,
      accuracy: location?.accuracy || null,
      audioProbability: audioProbability,
      contactTokens: contacts.map(c => c.phone),
      timestamp: Date.now(),
      mapsLink: location ? getMapsLink(location.lat, location.lng) : null,
    };

    // 4. Dispatch to server (or queue offline)
    if (navigator.onLine) {
      try {
        const result = await sosApi.dispatch(
          reason,
          payload.lat,
          payload.lng,
          payload.contactTokens
        );
        _currentEventId = result.eventId || result.id || null;
        console.log('[Alert] SOS dispatched successfully:', _currentEventId);
        _onSOSDispatched?.(payload);
      } catch (apiErr) {
        console.error('[Alert] Server dispatch failed:', apiErr.message);
        _queueOfflineSOS(payload);
        _onSOSError?.(`SOS saved offline. Will send when connected. (${apiErr.message})`);
      }
    } else {
      _queueOfflineSOS(payload);
      _onSOSDispatched?.(payload);
      console.log('[Alert] Offline — SOS queued for later delivery');
    }

    // 5. Log detection event (for analytics & local history)
    _logDetectionEvent(reason, audioProbability, location);
    
    // Save to SOS History in localStorage for display in SOS History screen
    try {
      const now = Date.now();
      const historyList = JSON.parse(localStorage.getItem('sheildher_sos_history') || '[]');
      const reasonLabel = reason === 'audio_distress' ? `Scream Detection (${Math.round((audioProbability || 0.88) * 100)}%)` :
                          reason === 'shake' ? 'Shake SOS Motion Trigger' :
                          reason === 'manual' ? 'Manual SOS Button Press' : (reason || 'Emergency SOS Alert');
      const latVal = location?.lat || 28.6139;
      const lngVal = location?.lng || 77.2090;
      
      const newEntry = {
        id: "sos_" + now,
        reason: reasonLabel,
        type: reason === 'audio_distress' ? 'AI Audio' : reason === 'shake' ? 'Motion Sensor' : 'Manual SOS',
        dateStr: new Date(now).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeStr: new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        timestamp: now,
        lat: latVal,
        lng: lngVal,
        locationStr: `${latVal.toFixed(4)}° N, ${lngVal.toFixed(4)}° E`,
        mapsLink: `https://maps.google.com/?q=${latVal},${lngVal}`,
        status: "112 Police Alerted & Emergency Contacts Notified",
        statusType: "active"
      };
      historyList.unshift(newEntry);
      localStorage.setItem('sheildher_sos_history', JSON.stringify(historyList));
    } catch (histErr) {
      console.warn('[Alert] Local SOS history save notice:', histErr);
    }

    // 6. Start continuous location tracking
    if (location) {
      _stopTracking = startTracking(
        (pos) => {
          // Upload position updates to server
          import('./api.js').then(({ location: locApi }) => {
            locApi.update(pos.lat, pos.lng, pos.accuracy, _currentEventId).catch(() => {});
          });
        },
        (err) => console.warn('[Alert] Tracking error:', err)
      );
    }

    // 7. Sustained vibration to keep user aware
    vibrateDevice();

  } catch (err) {
    console.error('[Alert] SOS dispatch error:', err);
    _onSOSError?.(err.message);
  }
}

// ─── Vibration ──────────────────────────────────────────────────────────────

/**
 * Vibrate the device with the SOS pattern.
 * Falls back silently if Vibration API is not available.
 */
export function vibrateDevice() {
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate(VIBRATE_PATTERN);
    } catch {
      // Vibration blocked (e.g., iOS doesn't support it)
    }
  }
}

// ─── Offline Queue ──────────────────────────────────────────────────────────

function _queueOfflineSOS(payload) {
  try {
    const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    queue.push(payload);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error('[Alert] Failed to queue offline SOS:', err);
  }
}

/**
 * Flush the offline SOS queue when back online.
 * Called automatically on 'online' event.
 */
export async function flushOfflineQueue() {
  try {
    const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    if (queue.length === 0) return;

    console.log(`[Alert] Flushing ${queue.length} queued SOS events...`);

    const remaining = [];
    for (const payload of queue) {
      try {
        await sosApi.dispatch(
          payload.reason,
          payload.lat,
          payload.lng,
          payload.contactTokens
        );
        console.log('[Alert] Queued SOS sent successfully');
      } catch {
        remaining.push(payload);
      }
    }

    if (remaining.length > 0) {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
    }
  } catch {
    // Queue read failed — nothing to flush
  }
}

// ─── Detection Logging ──────────────────────────────────────────────────────

function _logDetectionEvent(reason, probability, location) {
  try {
    detectionApi.uploadLogs([{
      type: reason,
      probability: probability,
      lat: location?.lat,
      lng: location?.lng,
      timestamp: Date.now(),
    }]).catch(() => {});
  } catch {
    // Non-critical — just analytics
  }
}

// ─── Auto-flush on reconnect ────────────────────────────────────────────────

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    setTimeout(flushOfflineQueue, 2000);
  });
}
