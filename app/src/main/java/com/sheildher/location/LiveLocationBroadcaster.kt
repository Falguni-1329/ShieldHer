package com.sheildher.location

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import com.sheildher.utils.Constants
import java.util.UUID

/**
 * Handles real-time Firestore synchronization for active SOS events and live GPS tracking.
 *
 * 1. Creates `sos_events` document: (eventId, userId, timestamp, latitude, longitude, triggerType, status)
 * 2. Periodically updates `live_locations` every 5 seconds during active SOS.
 */
class LiveLocationBroadcaster {

    companion object {
        const val TAG = "LiveLocationBroadcaster"
    }

    private val db = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()

    private var activeEventId: String? = null

    /**
     * Initializes a new SosEvent document in Firestore when SOS is dispatched.
     */
    fun startSosEvent(triggerType: String, lat: Double, lng: Double): String {
        val uid = auth.currentUser?.uid ?: "anonymous_user_${UUID.randomUUID().toString().take(8)}"
        val eventId = "sos_${System.currentTimeMillis()}"
        activeEventId = eventId

        val sosEventData = hashMapOf(
            "eventId" to eventId,
            "userId" to uid,
            "triggerType" to triggerType,
            "latitude" to lat,
            "longitude" to lng,
            "status" to "ACTIVE",
            "cancelled" to false,
            "timestamp" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )

        db.collection(Constants.FIRESTORE_SOS_EVENTS)
            .document(eventId)
            .set(sosEventData)
            .addOnSuccessListener {
                Log.i(TAG, "SosEvent document created successfully: $eventId")
            }
            .addOnFailureListener { e ->
                Log.e(TAG, "Failed to create SosEvent document: ${e.message}")
            }

        // Also broadcast initial position
        broadcast(lat, lng)

        return eventId
    }

    /**
     * Updates live GPS location coordinates in Firestore `live_locations` and active `sos_events`.
     */
    fun broadcast(lat: Double, lng: Double) {
        val uid = auth.currentUser?.uid ?: "anonymous_user"

        val liveData = hashMapOf(
            "userId" to uid,
            "latitude" to lat,
            "longitude" to lng,
            "status" to "ACTIVE",
            "activeEventId" to (activeEventId ?: ""),
            "updatedAt" to FieldValue.serverTimestamp()
        )

        // 1. Update live_locations/{uid}
        db.collection(Constants.FIRESTORE_LIVE_LOC)
            .document(uid)
            .set(liveData, SetOptions.merge())
            .addOnFailureListener { e ->
                Log.e(TAG, "Firestore live_locations write failed: ${e.message}")
            }

        // 2. Update current active sos_events document
        activeEventId?.let { eventId ->
            val eventUpdate = hashMapOf(
                "latitude" to lat,
                "longitude" to lng,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection(Constants.FIRESTORE_SOS_EVENTS)
                .document(eventId)
                .set(eventUpdate, SetOptions.merge())
        }
    }

    /**
     * Marks the active SOS event as resolved/stopped in Firestore.
     */
    fun stopSosEvent() {
        val eventId = activeEventId ?: return
        val uid = auth.currentUser?.uid ?: "anonymous_user"

        val updateData = hashMapOf(
            "status" to "RESOLVED",
            "updatedAt" to FieldValue.serverTimestamp()
        )

        db.collection(Constants.FIRESTORE_SOS_EVENTS)
            .document(eventId)
            .set(updateData, SetOptions.merge())

        db.collection(Constants.FIRESTORE_LIVE_LOC)
            .document(uid)
            .delete()

        activeEventId = null
    }
}
