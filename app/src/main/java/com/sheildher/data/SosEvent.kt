package com.sheildher.data

import com.google.firebase.firestore.ServerTimestamp
import java.util.Date

/**
 * Represents a single SOS event stored in Firestore under sos_events/{eventId}.
 * Written by SosTriggerService when an SOS is dispatched.
 * Read by AlertHistoryActivity to show the user's alert log.
 */
data class SosEvent(
    val eventId: String = "",
    val userId: String = "",
    val triggerType: String = "",  // "MANUAL" | "SHAKE" | "SCREAM" | "MOTION" | "BATTERY"
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val audioEvidenceUrl: String = "",  // Firebase Storage URL (empty if not recorded yet)
    val cancelled: Boolean = false,     // true if user cancelled in the 5-10s window
    @ServerTimestamp val timestamp: Date? = null
)
