package com.sheildher.sos

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log

/**
 * Plays an audible alarm tone and triggers continuous haptic feedback during SOS.
 *
 * Uses ToneGenerator (TONE_CDMA_EMERGENCY_RINGBACK) at max volume on STREAM_ALARM.
 * Also drives a continuous panic vibration pattern: [0, 400, 200, 400, 200...].
 */
class SirenPlayer(private val context: Context) {

    companion object {
        private const val TAG = "SirenPlayer"
        /** Vibration pattern: delay 0ms, on 400ms, off 200ms, repeat */
        private val VIBRATION_PATTERN = longArrayOf(0L, 400L, 200L, 400L, 200L, 400L, 200L)
    }

    private var toneGenerator: ToneGenerator? = null
    private var vibrator: Vibrator? = null

    fun start() {
        startAlarmTone()
        startVibration()
        Log.w(TAG, "🚨 SirenPlayer started — alarm tone + haptic active.")
    }

    fun stop() {
        stopAlarmTone()
        stopVibration()
        Log.i(TAG, "SirenPlayer stopped.")
    }

    private fun startAlarmTone() {
        try {
            val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val currentVol  = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            audioManager.setStreamVolume(AudioManager.STREAM_ALARM, currentVol, 0)

            toneGenerator = ToneGenerator(AudioManager.STREAM_ALARM, ToneGenerator.MAX_VOLUME)
            toneGenerator?.startTone(ToneGenerator.TONE_CDMA_EMERGENCY_RINGBACK, Int.MAX_VALUE)
        } catch (e: Exception) {
            Log.e(TAG, "ToneGenerator failed: ${e.message}")
        }
    }

    private fun stopAlarmTone() {
        try {
            toneGenerator?.stopTone()
            toneGenerator?.release()
            toneGenerator = null
        } catch (e: Exception) {
            Log.e(TAG, "ToneGenerator stop error: ${e.message}")
        }
    }

    private fun startVibration() {
        try {
            vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator?.vibrate(VibrationEffect.createWaveform(VIBRATION_PATTERN, 2))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(VIBRATION_PATTERN, 2)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Vibration start error: ${e.message}")
        }
    }

    private fun stopVibration() {
        try { vibrator?.cancel() } catch (e: Exception) { /* ignore */ }
    }
}
