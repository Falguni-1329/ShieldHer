package com.sheildher.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.auth.FirebaseAuth
import com.sheildher.sos.SosTriggerService
import com.sheildher.utils.PermissionUtils

/**
 * Entry-point activity.
 * 1. Checks for missing permissions → navigates to PermissionUtils.requestAll if needed.
 * 2. Starts SosTriggerService in the background (24/7 armed state).
 * 3. Navigates to HomeActivity after SPLASH_DELAY_MS.
 */
@SuppressLint("CustomSplashScreen")
class SplashActivity : AppCompatActivity() {

    companion object {
        private const val TAG              = "SplashActivity"
        private const val SPLASH_DELAY_MS  = 1800L
    }

    private val handler = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        Log.i(TAG, "SplashActivity started.")

        // Request all required runtime permissions (single shot on first launch)
        PermissionUtils.requestAll(this)

        // Arm the SOS foreground service immediately
        startSosService()

        handler.postDelayed({ navigateToHome() }, SPLASH_DELAY_MS)
    }

    private fun startSosService() {
        val intent = Intent(this, SosTriggerService::class.java).apply {
            action = SosTriggerService.ACTION_START_ARMED
        }
        try {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                startForegroundService(intent)
            } else {
                startService(intent)
            }
            Log.i(TAG, "SosTriggerService armed from SplashActivity.")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start SosTriggerService: ${e.message}")
        }
    }

    private fun navigateToHome() {
        val user = FirebaseAuth.getInstance().currentUser
        val target = if (user != null) HomeActivity::class.java else HomeActivity::class.java
        startActivity(Intent(this, target))
        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
    }
}
