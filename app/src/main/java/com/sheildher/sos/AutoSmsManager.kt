package com.sheildher.sos

import android.content.Context
import android.telephony.SmsManager
import android.util.Log
import com.sheildher.data.EmergencyContact
import com.sheildher.data.PreferencesRepo

/**
 * Handles automated emergency SMS dispatch to all emergency contacts.
 *
 * Message Format:
 *  "🆘 EMERGENCY! [Name] needs help.
 *   Live Google Maps location: https://maps.google.com/?q=<lat>,<lng>
 *   This is an automated emergency message from SheildHer."
 *
 * Features single automated retry on transmission failure.
 */
open class AutoSmsManager(
    private val context: Context,
    private val prefsRepo: PreferencesRepo
) {
    companion object {
        const val TAG = "AutoSmsManager"
    }

    /**
     * Builds emergency SMS text for a given user name and GPS coordinates.
     */
    fun buildEmergencyMessage(userName: String, lat: Double, lng: Double): String {
        val mapsUrl = "https://maps.google.com/?q=$lat,$lng"
        val name = userName.ifBlank { "Someone" }
        return "🆘 EMERGENCY!\n" +
               "$name needs immediate assistance.\n" +
               "Live location: $mapsUrl\n" +
               "Sent via SheildHer Emergency Response System."
    }

    /**
     * Sends SMS to all saved contacts with live location link and single retry mechanism.
     */
    open fun sendSosMessages(lat: Double, lng: Double): Boolean {
        val contacts = prefsRepo.getEmergencyContacts()
        if (contacts.isEmpty()) {
            Log.w(TAG, "No emergency contacts configured for SMS dispatch.")
            return false
        }

        val userName = prefsRepo.getUserName()
        val message = buildEmergencyMessage(userName, lat, lng)
        var allSuccessful = true

        for (contact in contacts) {
            val success = sendSmsWithRetry(contact, message)
            if (!success) {
                allSuccessful = false
            }
        }

        return allSuccessful
    }

    /**
     * Sends SMS to a single contact, attempting 1 immediate retry if first attempt fails.
     */
    fun sendSmsWithRetry(contact: EmergencyContact, message: String): Boolean {
        val number = contact.phoneNumber
        if (number.isBlank()) return false

        val firstAttempt = attemptSmsSend(number, message)
        if (firstAttempt) {
            Log.i(TAG, "SMS sent successfully to ${contact.name} ($number)")
            return true
        }

        Log.w(TAG, "First SMS attempt failed for $number. Retrying once...")
        val retryAttempt = attemptSmsSend(number, message)
        if (retryAttempt) {
            Log.i(TAG, "SMS retry succeeded for ${contact.name} ($number)")
            return true
        }

        Log.e(TAG, "SMS failed after 2 attempts for ${contact.name} ($number)")
        return false
    }

    open fun attemptSmsSend(phoneNumber: String, message: String): Boolean {
        return try {
            val smsManager = SmsManager.getDefault()
            val parts = smsManager.divideMessage(message)
            smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
            true
        } catch (e: Exception) {
            Log.e(TAG, "SmsManager exception sending to $phoneNumber: ${e.message}")
            false
        }
    }
}
