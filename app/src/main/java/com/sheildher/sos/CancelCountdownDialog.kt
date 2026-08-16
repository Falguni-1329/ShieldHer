package com.sheildher.sos

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.CountDownTimer
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import com.sheildher.R
import com.sheildher.utils.Constants

/**
 * Full-screen lock-screen countdown activity.
 *
 * Appears over lock screen when SOS is triggered (`setShowWhenLocked(true)` + `setTurnScreenOn(true)`).
 * Provides a 7-second countdown with per-second haptic feedback ticks.
 * Large CANCEL button aborts the SOS dispatch pipeline.
 */
class CancelCountdownDialog : Activity() {

    private var countDownTimer: CountDownTimer? = null
    private var vibrator: Vibrator? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Enable display on lock screen & wake screen up
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            )
        }

        setContentView(R.layout.dialog_cancel_countdown)

        initVibrator()

        val reason = intent.getStringExtra(SosTriggerService.EXTRA_TRIGGER_REASON) ?: "manual"
        val tvReason = findViewById<TextView>(R.id.tvReason)
        val tvCountdown = findViewById<TextView>(R.id.tvCountdown)
        val btnCancel = findViewById<Button>(R.id.btnCancelSos)

        tvReason.text = "Emergency alert triggered ($reason). Dispatching in..."

        btnCancel.setOnClickListener {
            cancelSos()
        }

        val totalMs = Constants.CANCEL_WINDOW_SECONDS * 1000L
        countDownTimer = object : CountDownTimer(totalMs, 1000L) {
            override fun onTick(millisRemaining: Long) {
                val secondsLeft = (millisRemaining / 1000L) + 1
                tvCountdown.text = secondsLeft.toString()
                triggerHapticFeedback()
            }

            override fun onFinish() {
                tvCountdown.text = "0"
                triggerHapticFeedback()
                finish()
            }
        }.start()
    }

    private fun initVibrator() {
        vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vibratorManager = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
            vibratorManager.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
    }

    /**
     * Emits haptic vibration tick on each second countdown.
     */
    private fun triggerHapticFeedback() {
        try {
            vibrator?.let {
                if (it.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        it.vibrate(VibrationEffect.createOneShot(120L, VibrationEffect.DEFAULT_AMPLITUDE))
                    } else {
                        @Suppress("DEPRECATION")
                        it.vibrate(120L)
                    }
                }
            }
        } catch (e: Exception) {
            // Ignore if vibration permissions missing
        }
    }

    private fun cancelSos() {
        countDownTimer?.cancel()

        // Send cancel intent to SosTriggerService
        val cancelIntent = Intent(this, SosTriggerService::class.java).apply {
            action = SosTriggerService.ACTION_CANCEL_SOS
        }
        startService(cancelIntent)

        // Cancel via static instance if service is running
        SosTriggerService.instance?.cancelSos()

        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        countDownTimer?.cancel()
    }
}
