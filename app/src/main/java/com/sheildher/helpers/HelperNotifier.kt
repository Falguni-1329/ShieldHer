package com.sheildher.helpers

import com.google.firebase.messaging.FirebaseMessaging
import com.sheildher.utils.Constants

/**
 * Sends FCM (Firebase Cloud Messaging) push notifications to nearby Verified Helpers
 * when an SOS is triggered.
 *
 * Full flow (server-side): SOS event written to Firestore →
 * onSosTriggered.js Cloud Function fires → calls FCM API for each nearby helper.
 *
 * This client-side class is a placeholder for helper-side notification handling.
 * The actual FCM send happens in firebase/functions/onSosTriggered.js.
 */
class HelperNotifier {

    /**
     * Subscribes this device to the "nearby_sos" FCM topic so the
     * Cloud Function can reach it when any SOS fires nearby.
     *
     * Call this after the user opts in as a Verified Helper.
     */
    fun subscribeToSosAlerts() {
        FirebaseMessaging.getInstance()
            .subscribeToTopic("nearby_sos")
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    android.util.Log.d("HelperNotifier", "Subscribed to nearby_sos topic")
                } else {
                    android.util.Log.e("HelperNotifier", "Topic subscription failed: ${task.exception?.message}")
                }
            }
    }

    /**
     * Unsubscribes from SOS alerts (when helper goes offline/unavailable).
     */
    fun unsubscribeFromSosAlerts() {
        FirebaseMessaging.getInstance().unsubscribeFromTopic("nearby_sos")
    }
}
