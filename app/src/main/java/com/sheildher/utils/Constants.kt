package com.sheildher.utils

/**
 * App-wide constants. Update these before deployment.
 * Never hard-code these values directly in Activity/Service files.
 */
object Constants {

    // ── Notification Channel ─────────────────────────────────
    const val SOS_CHANNEL_ID   = "sheildher_sos_channel"
    const val SOS_CHANNEL_NAME = "SheildHer SOS Alerts"
    const val SOS_NOTIFICATION_ID = 1001

    // ── SOS Timing ──────────────────────────────────────────
    /** Seconds user has to cancel after SOS trigger before calls/SMS fire */
    const val CANCEL_WINDOW_SECONDS = 7

    /** Minimum battery % to still trigger SOS normally (below = battery-save SOS) */
    const val LOW_BATTERY_THRESHOLD = 10

    // ── Safe Check-In Timer ─────────────────────────────────
    const val DEFAULT_CHECKIN_MINUTES = 30

    // ── Route Deviation ──────────────────────────────────────
    /** Seconds to wait for user response after off-route detected before auto-SOS */
    const val ROUTE_DEVIATION_RESPONSE_SECONDS = 20

    // ── Emergency Numbers ───────────────────────────────────
    const val EMERGENCY_NUMBER = "112"  // India national emergency number

    // ── Backend API ─────────────────────────────────────────
    /** Update this to deployed FastAPI server URL before demo */
    const val BACKEND_BASE_URL = "https://your-backend-domain.com/api"

    // ── Firebase Collections ─────────────────────────────────
    const val FIRESTORE_SOS_EVENTS  = "sos_events"
    const val FIRESTORE_USERS       = "users"
    const val FIRESTORE_HELPERS     = "verified_helpers"
    const val FIRESTORE_LIVE_LOC    = "live_locations"

    // ── TFLite Model Asset Name ──────────────────────────────
    const val TFLITE_SCREAM_MODEL = "scream_detector.tflite"
}
