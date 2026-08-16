package com.sheildher.riskmap

import android.location.Location
import android.util.Log
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class RiskScorePoint(
    val lat: Double,
    val lng: Double,
    val riskLevel: String,   // "Low" | "Medium" | "High"
    val confidence: String,
    val score: Float,
    val nearbyIncidentTypes: List<String>
)

/**
 * Throttled API Client for FastAPI Risk Score Backend.
 * Executes requests at most once every 10 seconds or when user moves > 50 meters.
 */
class RiskScoreApiClient(private val baseUrl: String = "http://10.0.2.2:8000") {

    companion object {
        private const val TAG = "RiskScoreApiClient"
        private const val MIN_UPDATE_INTERVAL_MS = 10_000L // 10 seconds throttle
        private const val MIN_DISTANCE_METERS = 50.0f      // 50 meters throttle
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()

    private var lastRequestTimestamp = 0L
    private var lastRequestLocation: Location? = null

    /**
     * Checks whether location update should be throttled.
     */
    fun shouldFetchUpdate(newLat: Double, newLng: Double): Boolean {
        val now = System.currentTimeMillis()
        if (now - lastRequestTimestamp < MIN_UPDATE_INTERVAL_MS) {
            return false
        }

        val newLoc = Location("").apply {
            latitude = newLat
            longitude = newLng
        }

        val lastLoc = lastRequestLocation
        if (lastLoc != null) {
            val dist = lastLoc.distanceTo(newLoc)
            if (dist < MIN_DISTANCE_METERS && (now - lastRequestTimestamp < 30_000L)) {
                return false
            }
        }

        return true
    }

    fun fetchRiskScore(lat: Double, lng: Double, onResult: (RiskScorePoint?) -> Unit) {
        if (!shouldFetchUpdate(lat, lng)) {
            Log.d(TAG, "Request throttled. Less than 10s or 50m movement.")
            return
        }

        lastRequestTimestamp = System.currentTimeMillis()
        lastRequestLocation = Location("").apply {
            latitude = lat
            longitude = lng
        }

        val jsonObj = JSONObject().apply {
            put("lat", lat)
            put("lng", lng)
        }

        val mediaType = "application/json; charset=utf-8".toMediaType()
        val requestBody = jsonObj.toString().toRequestBody(mediaType)

        val request = Request.Builder()
            .url("$baseUrl/risk-score")
            .post(requestBody)
            .build()

        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {
                Log.w(TAG, "Failed to fetch risk score: ${e.message}")
                onResult(null)
            }

            override fun onResponse(call: Call, response: okhttp3.Response) {
                val bodyStr = response.body?.string()
                if (response.isSuccessful && bodyStr != null) {
                    try {
                        val json = JSONObject(bodyStr)
                        val nearbyArr = json.optJSONArray("nearby_incident_types")
                        val nearbyList = mutableListOf<String>()
                        if (nearbyArr != null) {
                            for (i in 0 until nearbyArr.length()) {
                                nearbyList.add(nearbyArr.getString(i))
                            }
                        }

                        val point = RiskScorePoint(
                            lat = json.getDouble("lat"),
                            lng = json.getDouble("lng"),
                            riskLevel = json.getString("risk_level"),
                            confidence = json.getString("confidence"),
                            score = json.getDouble("score").toFloat(),
                            nearbyIncidentTypes = nearbyList
                        )
                        onResult(point)
                    } catch (e: Exception) {
                        Log.e(TAG, "JSON parsing error: ${e.message}")
                        onResult(null)
                    }
                } else {
                    onResult(null)
                }
            }
        })
    }
}