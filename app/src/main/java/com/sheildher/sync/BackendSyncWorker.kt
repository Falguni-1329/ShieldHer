package com.sheildher.sync

import android.content.Context
import android.util.Log
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.sheildher.data.SheildHerDatabase
import com.sheildher.utils.Constants
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * WorkManager CoroutineWorker that uploads unsynced Room records to the Node.js backend
 * whenever network connectivity is restored.
 *
 * Schedule: every 30 minutes, requires unmetered (or any) network.
 * Survival: persists across app restarts and reboots (WorkManager guarantee).
 *
 * Upload targets:
 *  1. SosEventEntity records with synced = false  → POST /api/sos
 *  2. DetectionLogEntity records with synced = false → POST /api/detection/log (batch)
 */
class BackendSyncWorker(
    private val context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    companion object {
        private const val TAG       = "BackendSyncWorker"
        private const val WORK_TAG  = "sheildher_backend_sync"

        /** Call from SheildHerApp.onCreate() to schedule the periodic sync. */
        fun schedule(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = PeriodicWorkRequestBuilder<BackendSyncWorker>(30, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .addTag(WORK_TAG)
                .build()

            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork(
                    WORK_TAG,
                    ExistingPeriodicWorkPolicy.KEEP,
                    request
                )

            Log.i(TAG, "BackendSyncWorker scheduled (30-min periodic, network required).")
        }
    }

    private val http   = OkHttpClient()
    private val db     by lazy { SheildHerDatabase.getInstance(context) }
    private val base   = Constants.BACKEND_BASE_URL

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        try {
            syncSosEvents()
            syncDetectionLogs()
            Log.i(TAG, "BackendSyncWorker completed successfully.")
            Result.success()
        } catch (e: Exception) {
            Log.e(TAG, "BackendSyncWorker failed: ${e.message}")
            Result.retry()
        }
    }

    /** Uploads each unsynced SosEvent and marks it synced on success. */
    private suspend fun syncSosEvents() {
        val unsynced = db.sosEventDao().getUnsynced()
        if (unsynced.isEmpty()) return
        Log.i(TAG, "Syncing ${unsynced.size} unsynced SOS events to backend...")

        for (event in unsynced) {
            val body = JSONObject().apply {
                put("reason", event.triggerType)
                put("lat",    event.latitude)
                put("lng",    event.longitude)
                put("status", event.status)
            }.toString()

            val request = Request.Builder()
                .url("$base/sos")
                .post(body.toRequestBody("application/json".toMediaType()))
                .build()

            try {
                val response = http.newCall(request).execute()
                if (response.isSuccessful) {
                    db.sosEventDao().markSynced(event.eventId)
                    Log.d(TAG, "SosEvent ${event.eventId} synced.")
                } else {
                    Log.w(TAG, "SosEvent sync HTTP ${response.code} for ${event.eventId}")
                }
                response.close()
            } catch (e: Exception) {
                Log.e(TAG, "SosEvent sync network error: ${e.message}")
            }
        }
    }

    /** Uploads batch of unsynced DetectionLog records. */
    private suspend fun syncDetectionLogs() {
        val unsynced = db.detectionLogDao().getUnsynced()
        if (unsynced.isEmpty()) return
        Log.i(TAG, "Syncing ${unsynced.size} detection logs to backend...")

        val batch = JSONArray()
        for (log in unsynced) {
            batch.put(JSONObject().apply {
                put("source",         log.source)
                put("screamScore",    log.screamScore)
                put("motionScore",    log.motionScore)
                put("shakeScore",     log.shakeScore)
                put("weightedScore",  log.weightedScore)
                put("triggered",      log.triggered)
                put("decisionReason", log.decisionReason)
                put("timestampMs",    log.timestampMs)
            })
        }

        val request = Request.Builder()
            .url("$base/detection/log")
            .post(batch.toString().toRequestBody("application/json".toMediaType()))
            .build()

        try {
            val response = http.newCall(request).execute()
            if (response.isSuccessful) {
                for (log in unsynced) {
                    db.detectionLogDao().markSynced(log.id)
                }
                Log.i(TAG, "Batch of ${unsynced.size} detection logs synced.")
            } else {
                Log.w(TAG, "Detection log batch sync HTTP ${response.code}")
            }
            response.close()
        } catch (e: Exception) {
            Log.e(TAG, "Detection log sync network error: ${e.message}")
        }
    }
}
