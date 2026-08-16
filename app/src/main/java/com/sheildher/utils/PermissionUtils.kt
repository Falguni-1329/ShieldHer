package com.sheildher.utils

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

/**
 * Centralised permission helper.
 *
 * Permissions are split into two groups:
 *  - ALWAYS_REQUIRED: granted on first launch before anything works.
 *  - BACKGROUND_LOCATION: Android 10+ needs separate explicit user approval.
 *
 * Usage: PermissionUtils.requestAll(activity)
 */
object PermissionUtils {

    const val REQUEST_CODE_ALL    = 100
    const val REQUEST_CODE_BG_LOC = 101

    /** Core permissions required for the app to function at all. */
    private val ALWAYS_REQUIRED = mutableListOf(
        Manifest.permission.RECORD_AUDIO,
        Manifest.permission.ACCESS_FINE_LOCATION,
        Manifest.permission.ACCESS_COARSE_LOCATION,
        Manifest.permission.CALL_PHONE,
        Manifest.permission.SEND_SMS,
        Manifest.permission.CAMERA,
    ).apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            add(Manifest.permission.POST_NOTIFICATIONS)
        }
    }.toTypedArray()

    /** Background location — separate rationale dialog on Android 10+. */
    private val BACKGROUND_LOCATION = arrayOf(
        Manifest.permission.ACCESS_BACKGROUND_LOCATION
    )

    /**
     * Requests all missing permissions in a single shot.
     * Call from SplashActivity.onRequestPermissionsResult to handle grants.
     */
    fun requestAll(activity: Activity) {
        val missing = ALWAYS_REQUIRED.filter {
            ContextCompat.checkSelfPermission(activity, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(activity, missing.toTypedArray(), REQUEST_CODE_ALL)
        } else {
            // Core perms granted — now request background location separately
            requestBackgroundLocation(activity)
        }
    }

    /** Request background location as a separate step (Android enforces this split). */
    fun requestBackgroundLocation(activity: Activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        if (ContextCompat.checkSelfPermission(
                activity, Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        ) return
        ActivityCompat.requestPermissions(activity, BACKGROUND_LOCATION, REQUEST_CODE_BG_LOC)
    }

    /** Returns true only when ALL always-required permissions are granted. */
    fun areAllCoreGranted(activity: Activity): Boolean =
        ALWAYS_REQUIRED.all {
            ContextCompat.checkSelfPermission(activity, it) == PackageManager.PERMISSION_GRANTED
        }

    fun hasMicPermission(activity: Activity): Boolean =
        ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED

    fun hasLocationPermission(activity: Activity): Boolean =
        ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_FINE_LOCATION) ==
                PackageManager.PERMISSION_GRANTED
}
