package com.sheildher.sos

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.sheildher.data.PreferencesRepo
import com.sheildher.utils.Constants

/**
 * Manages sequential emergency call execution.
 *
 * Sequence:
 *  1. Dials Contact #1
 *  2. Waits for 20 seconds timeout (or call end signal)
 *  3. Dials Contact #2
 *  4. Dials Contact #3
 *  5. Dials 112 (National Emergency Helpline)
 *
 * Uses Intent.ACTION_CALL (requires Manifest.permission.CALL_PHONE).
 */
open class AutoCallManager(
    private val context: Context,
    private val prefsRepo: PreferencesRepo
) {
    companion object {
        const val TAG = "AutoCallManager"
        const val CALL_TIMEOUT_MS = 20_000L // 20-second timeout per call target
    }

    private val handler = Handler(Looper.getMainLooper())
    private var currentCallIndex = 0
    private var callQueue = mutableListOf<String>()
    private var isCallingActive = false
    private var callRunnable: Runnable? = null

    /**
     * Initiates the sequential calling chain.
     */
    open fun startCalls() {
        val savedContacts = prefsRepo.getEmergencyContacts()
        callQueue = savedContacts.map { it.phoneNumber }.toMutableList()

        // 112 is always added as the final fallback safety net
        if (!callQueue.contains(Constants.EMERGENCY_NUMBER)) {
            callQueue.add(Constants.EMERGENCY_NUMBER)
        }

        if (callQueue.isEmpty()) {
            callQueue.add(Constants.EMERGENCY_NUMBER)
        }

        currentCallIndex = 0
        isCallingActive = true
        Log.i(TAG, "Starting sequential auto-call sequence for ${callQueue.size} targets.")

        executeNextCall()
    }

    private fun executeNextCall() {
        if (!isCallingActive || currentCallIndex >= callQueue.size) {
            Log.i(TAG, "Sequential auto-call sequence complete or cancelled.")
            isCallingActive = false
            return
        }

        val targetNumber = callQueue[currentCallIndex]
        Log.w(TAG, "📞 [CALL TARGET ${currentCallIndex + 1}/${callQueue.size}] Dialing $targetNumber...")

        try {
            placeCallIntent(targetNumber)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to place call to $targetNumber: ${e.message}")
        }

        // Schedule next call after 20-second timeout
        currentCallIndex++
        callRunnable = Runnable {
            if (isCallingActive) {
                executeNextCall()
            }
        }
        handler.postDelayed(callRunnable!!, CALL_TIMEOUT_MS)
    }

    open fun placeCallIntent(phoneNumber: String) {
        val intent = Intent(Intent.ACTION_CALL).apply {
            data = Uri.parse("tel:$phoneNumber")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        context.startActivity(intent)
    }

    /**
     * Cancels pending sequential calls.
     */
    open fun cancel() {
        Log.i(TAG, "Cancelling auto-call sequence.")
        isCallingActive = false
        callRunnable?.let { handler.removeCallbacks(it) }
        callRunnable = null
        currentCallIndex = 0
    }

    fun getCallQueue(): List<String> = callQueue
    fun isCalling(): Boolean = isCallingActive
}
