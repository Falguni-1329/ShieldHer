package com.sheildher.sos

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

/**
 * Auto-starts SosTriggerService after device reboot or app update.
 *
 * Requires manifest permissions:
 *   RECEIVE_BOOT_COMPLETED
 *
 * Listens for:
 *   android.intent.action.BOOT_COMPLETED
 *   android.intent.action.MY_PACKAGE_REPLACED
 */
class BootReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "BootReceiver"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action
        Log.i(TAG, "BootReceiver triggered: $action — restarting SosTriggerService...")

        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            val serviceIntent = Intent(context, SosTriggerService::class.java).apply {
                action = SosTriggerService.ACTION_START_ARMED
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent)
                } else {
                    context.startService(serviceIntent)
                }
                Log.i(TAG, "SosTriggerService re-armed after $action.")
            } catch (e: Exception) {
                Log.e(TAG, "Failed to restart SosTriggerService: ${e.message}")
            }
        }
    }
}
