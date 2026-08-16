package com.sheildher.sos

import android.accessibilityservice.AccessibilityService
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent
import com.sheildher.SheildHerApp

/**
 * Intercepts hardware Volume Down key triple-press within 2 seconds as a stealth SOS trigger.
 *
 * Registered in AndroidManifest as an AccessibilityService.
 * The user must enable it under Settings → Accessibility → SheildHer.
 *
 * Triple-click detection:
 *  - Tracks timestamps of VOLUME_DOWN KEY_DOWN events.
 *  - Fires SOS if 3 presses occur within TRIPLE_PRESS_WINDOW_MS (2000ms).
 */
class VolumeKeyAccessibilityService : AccessibilityService() {

    companion object {
        private const val TAG                    = "VolumeKeyA11yService"
        private const val TRIPLE_PRESS_COUNT     = 3
        private const val TRIPLE_PRESS_WINDOW_MS = 2000L
    }

    private val pressTimestamps = mutableListOf<Long>()

    override fun onKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN &&
            event.action == KeyEvent.ACTION_DOWN
        ) {
            val now = SystemClock.elapsedRealtime()
            pressTimestamps.add(now)

            // Remove timestamps older than the detection window
            pressTimestamps.removeAll { now - it > TRIPLE_PRESS_WINDOW_MS }

            Log.d(TAG, "Volume DOWN press detected. Count in window: ${pressTimestamps.size}")

            if (pressTimestamps.size >= TRIPLE_PRESS_COUNT) {
                pressTimestamps.clear()
                Log.w(TAG, "⚡ Volume key triple-press SOS trigger fired!")
                // Route through DistressFusionEngine (1.0 override) → SosTriggerService
                SheildHerApp.instance.fusionEngine.onVolumeKeyTrigger()
                return true // Consume the key event — suppress media volume change
            }
        }
        return false // Let system handle all other keys normally
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) { /* not needed */ }
    override fun onInterrupt() { pressTimestamps.clear() }

    override fun onServiceConnected() {
        super.onServiceConnected()
        Log.i(TAG, "VolumeKeyAccessibilityService connected and listening for triple-press SOS.")
    }
}
