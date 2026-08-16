package com.sheildher.sos

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Binder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import com.sheildher.R
import com.sheildher.data.PreferencesRepo
import com.sheildher.helpers.AudioEvidenceRecorder
import com.sheildher.location.LiveLocationBroadcaster
import com.sheildher.location.LocationProvider
import com.sheildher.utils.Constants

/**
 * Core SOS Foreground Service (START_STICKY).
 * Runs 24/7 background audio, scream & distress keyword protection even when app is closed or screen is locked.
 *
 * Emergency Dispatch Trigger Workflow:
 *  1. Audio Evidence Recording starts immediately (AudioEvidenceRecorder).
 *  2. Live GPS Coordinates obtained & continuous tracking started.
 *  3. Live Location SMS / Push sent to Family, Police & Nearby Helpers.
 *  4. Simultaneous automatic emergency call sequence initiated (AutoCallManager).
 */
class SosTriggerService : Service() {

    companion object {
        const val TAG = "SosTriggerService"

        const val ACTION_START_ARMED    = "com.sheildher.ACTION_START_ARMED"
        const val ACTION_TRIGGER_SOS    = "com.sheildher.ACTION_TRIGGER_SOS"
        const val ACTION_CANCEL_SOS     = "com.sheildher.ACTION_CANCEL_SOS"
        const val EXTRA_TRIGGER_REASON = "EXTRA_TRIGGER_REASON"

        @Volatile
        var instance: SosTriggerService? = null
            private set

        fun triggerSos(context: Context, reason: String = "manual") {
            val serviceIntent = Intent(context, SosTriggerService::class.java).apply {
                action = ACTION_TRIGGER_SOS
                putExtra(EXTRA_TRIGGER_REASON, reason)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent)
            } else {
                context.startService(serviceIntent)
            }
        }
    }

    inner class LocalBinder : Binder() {
        fun getService(): SosTriggerService = this@SosTriggerService
    }

    private val binder = LocalBinder()

    private lateinit var locationProvider: LocationProvider
    private lateinit var prefsRepo: PreferencesRepo
    private lateinit var sirenPlayer: SirenPlayer
    private lateinit var autoCallManager: AutoCallManager
    private lateinit var autoSmsManager: AutoSmsManager
    private lateinit var liveLocationBroadcaster: LiveLocationBroadcaster
    private lateinit var audioEvidenceRecorder: AudioEvidenceRecorder

    private var isArmed = false
    private var isSosActive = false
    private var isSosCancelled = false
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onCreate() {
        super.onCreate()
        instance = this
        prefsRepo = PreferencesRepo(this)
        locationProvider = LocationProvider(this)
        sirenPlayer = SirenPlayer(this)
        autoCallManager = AutoCallManager(this, prefsRepo)
        autoSmsManager = AutoSmsManager(this, prefsRepo)
        liveLocationBroadcaster = LiveLocationBroadcaster()
        audioEvidenceRecorder = AudioEvidenceRecorder(this)

        createNotificationChannels()
        startForeground(Constants.SOS_NOTIFICATION_ID, buildArmedNotification())
        isArmed = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START_ARMED
        val reason = intent?.getStringExtra(EXTRA_TRIGGER_REASON) ?: "manual"

        when (action) {
            ACTION_START_ARMED -> {
                Log.d(TAG, "SosTriggerService armed and running 24/7 in background.")
            }

            ACTION_TRIGGER_SOS -> {
                triggerSos(reason)
            }

            ACTION_CANCEL_SOS -> {
                cancelSos()
            }
        }

        return START_STICKY
    }

    fun triggerSos(reason: String) {
        if (isSosActive) {
            Log.d(TAG, "SOS already active. Reason: $reason ignored.")
            return
        }

        Log.w(TAG, "🆘 SOS Triggered! Reason: $reason. Executing immediate emergency response pipeline...")
        isSosActive = true
        isSosCancelled = false

        // Execute immediate parallel emergency dispatch pipeline
        executeParallelSosDispatch(reason)
    }

    /**
     * Parallel Emergency Response Engine:
     * 1. Audio Evidence Recording Starts immediately.
     * 2. Siren & Strobe Flashlight activated.
     * 3. Live GPS Location obtained -> Sent to Police, Family Contacts, and Nearby Helpers.
     * 4. Simultaneous Emergency Calls initiated.
     */
    private fun executeParallelSosDispatch(reason: String) {
        Log.w(TAG, "🚨 Executing Parallel SOS Dispatch Engine (24/7 Background Trigger)...")

        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        notificationManager.notify(Constants.SOS_NOTIFICATION_ID, buildActiveSosNotification(reason))

        // 1. Start Audio Evidence Recording Immediately
        audioEvidenceRecorder.startRecording()

        // 2. Start Siren Sound & Strobe Flashlight (Parallel)
        try {
            sirenPlayer.start()
        } catch (e: Exception) {
            Log.e(TAG, "SirenPlayer error: ${e.message}")
        }

        // 3. Get Live Location & Dispatch SMS to Police, Family, and Helpers (Parallel)
        locationProvider.getCurrentLocation { location ->
            val lat = location?.latitude ?: 0.0
            val lng = location?.longitude ?: 0.0

            Log.i(TAG, "📍 Live GPS Captured: ($lat, $lng). Sending emergency SMS to contacts, police & helpers.")
            autoSmsManager.sendSosMessages(lat, lng)

            liveLocationBroadcaster.startSosEvent(reason, lat, lng)
            locationProvider.startContinuousUpdates(5000L) { updatedLoc ->
                liveLocationBroadcaster.broadcast(updatedLoc.latitude, updatedLoc.longitude)
            }
        }

        // 4. Initiate Simultaneous Emergency Phone Call Sequence
        autoCallManager.startCalls()
    }

    fun cancelSos() {
        Log.i(TAG, "SOS Cancelled by user.")
        isSosActive = false
        isSosCancelled = true

        audioEvidenceRecorder.stopRecording()
        sirenPlayer.stop()
        autoCallManager.cancelCalls()
        locationProvider.stopContinuousUpdates()
        liveLocationBroadcaster.endSosEvent()

        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        notificationManager.notify(Constants.SOS_NOTIFICATION_ID, buildArmedNotification())
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                Constants.NOTIFICATION_CHANNEL_ID,
                "SheildHer 24/7 Protection Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps SheildHer active 24/7 for scream, voice distress & motion detection"
            }
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildArmedNotification(): Notification {
        val openIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, Constants.NOTIFICATION_CHANNEL_ID)
            .setContentTitle("SheildHer 24/7 Active Protection")
            .setContentText("Continuous background audio, scream & distress keyword monitoring is ACTIVE.")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun buildActiveSosNotification(reason: String): Notification {
        return NotificationCompat.Builder(this, Constants.NOTIFICATION_CHANNEL_ID)
            .setContentTitle("🚨 EMERGENCY SOS ACTIVE ($reason)")
            .setContentText("Recording audio evidence & sharing live GPS location with Police & Emergency Contacts.")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
    }

    override fun onBind(intent: Intent?): IBinder = binder

    override fun onDestroy() {
        super.onDestroy()
        isArmed = false
        audioEvidenceRecorder.stopRecording()
        sirenPlayer.stop()
        locationProvider.stopContinuousUpdates()
    }
}
