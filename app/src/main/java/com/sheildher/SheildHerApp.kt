package com.sheildher

import android.app.Application
import android.util.Log
import com.google.firebase.FirebaseApp
import com.sheildher.data.PreferencesRepo
import com.sheildher.detection.DistressFusionEngine

/**
 * SheildHer Application entry point.
 * Initialises Firebase and exposes app-scoped singletons.
 * Hilt @HiltAndroidApp annotation used here when Hilt gradle plugin is applied.
 */
class SheildHerApp : Application() {

    companion object {
        private const val TAG = "SheildHerApp"
        lateinit var instance: SheildHerApp
            private set
    }

    /** App-scoped PreferencesRepo — survives Activity/Service lifecycle changes. */
    val prefsRepo: PreferencesRepo by lazy { PreferencesRepo(this) }

    /** App-scoped DistressFusionEngine — single decision authority for all sensors. */
    val fusionEngine: DistressFusionEngine by lazy { DistressFusionEngine(this) }

    override fun onCreate() {
        super.onCreate()
        instance = this

        // Initialise Firebase SDK
        try {
            FirebaseApp.initializeApp(this)
            Log.i(TAG, "Firebase initialised successfully.")
        } catch (e: Exception) {
            Log.e(TAG, "Firebase init failed: ${e.message}")
        }

        Log.i(TAG, "SheildHer application started.")
    }
}
