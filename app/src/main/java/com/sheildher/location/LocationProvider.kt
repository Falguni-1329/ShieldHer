package com.sheildher.location

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import android.util.Log
import androidx.core.content.ContextCompat
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority

/**
 * Production-Grade Location Provider with Dual Engine:
 * Primary: Google FusedLocationProviderClient (High Accuracy GPS + Network + Cell + Wi-Fi)
 * Fallback: Android System LocationManager (GPS_PROVIDER & NETWORK_PROVIDER fallback)
 */
class LocationProvider(private val context: Context) {

    companion object {
        const val TAG = "LocationProvider"
    }

    private val fusedClient: FusedLocationProviderClient =
        LocationServices.getFusedLocationProviderClient(context)
    private val locationManager: LocationManager =
        context.getSystemService(Context.LOCATION_SERVICE) as LocationManager

    private val broadcaster = LiveLocationBroadcaster()
    private var locationCallback: LocationCallback? = null
    private var legacyListener: LocationListener? = null

    /**
     * Obtains single high-accuracy current location fix with fallback.
     */
    @SuppressLint("MissingPermission")
    fun getCurrentLocation(onResult: (Location?) -> Unit) {
        if (!hasLocationPermission()) {
            Log.w(TAG, "Location permission missing in getCurrentLocation")
            onResult(null)
            return
        }

        fusedClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
            .addOnSuccessListener { loc ->
                if (loc != null) {
                    onResult(loc)
                } else {
                    Log.w(TAG, "FusedLocationProvider returned null fix. Trying LocationManager fallback...")
                    fetchFallbackLocation(onResult)
                }
            }
            .addOnFailureListener { e ->
                Log.e(TAG, "Failed to get Fused location: ${e.message}. Trying fallback...")
                fetchFallbackLocation(onResult)
            }
    }

    /**
     * Starts continuous high-accuracy live GPS updates every intervalMs (e.g. 3000ms).
     */
    @SuppressLint("MissingPermission")
    fun startContinuousUpdates(intervalMs: Long = 3000L, onUpdate: (Location) -> Unit) {
        if (!hasLocationPermission()) {
            Log.w(TAG, "Location permission missing in startContinuousUpdates")
            return
        }

        stopContinuousUpdates()

        val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, intervalMs)
            .setMinUpdateIntervalMillis(1000L)
            .setMinUpdateDistanceMeters(1.0f) // 1 meter displacement sensitivity
            .build()

        locationCallback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                result.lastLocation?.let { loc ->
                    Log.d(TAG, "Live Location Update: (${loc.latitude}, ${loc.longitude}) - Acc: ${loc.accuracy}m")
                    onUpdate(loc)
                    broadcaster.broadcast(loc.latitude, loc.longitude)
                }
            }
        }

        try {
            fusedClient.requestLocationUpdates(request, locationCallback!!, Looper.getMainLooper())
            Log.i(TAG, "🟢 Continuous Fused Location Updates STARTED (${intervalMs}ms interval).")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to request fused updates (${e.message}). Starting System LocationManager fallback.")
            startSystemLocationFallback(intervalMs, onUpdate)
        }
    }

    @SuppressLint("MissingPermission")
    private fun fetchFallbackLocation(onResult: (Location?) -> Unit) {
        val lastGps = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
        val lastNet = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
        val best = if (lastGps != null && lastNet != null) {
            if (lastGps.time > lastNet.time) lastGps else lastNet
        } else lastGps ?: lastNet

        onResult(best)
    }

    @SuppressLint("MissingPermission")
    private fun startSystemLocationFallback(intervalMs: Long, onUpdate: (Location) -> Unit) {
        legacyListener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                onUpdate(location)
                broadcaster.broadcast(location.latitude, location.longitude)
            }
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            override fun onProviderEnabled(provider: String) {}
            override fun onProviderDisabled(provider: String) {}
        }

        if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
            locationManager.requestLocationUpdates(
                LocationManager.GPS_PROVIDER, intervalMs, 1.0f, legacyListener!!, Looper.getMainLooper()
            )
        } else if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
            locationManager.requestLocationUpdates(
                LocationManager.NETWORK_PROVIDER, intervalMs, 1.0f, legacyListener!!, Looper.getMainLooper()
            )
        }
    }

    fun startUpdates(onLocation: (Double, Double) -> Unit) {
        startContinuousUpdates(3000L) { loc ->
            onLocation(loc.latitude, loc.longitude)
        }
    }

    @SuppressLint("MissingPermission")
    fun stopContinuousUpdates() {
        locationCallback?.let { fusedClient.removeLocationUpdates(it) }
        locationCallback = null

        legacyListener?.let { locationManager.removeUpdates(it) }
        legacyListener = null
        Log.i(TAG, "🔴 Continuous Location Updates STOPPED.")
    }

    fun stopUpdates() {
        stopContinuousUpdates()
    }

    fun hasLocationPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            context, android.Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED || ContextCompat.checkSelfPermission(
            context, android.Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
    }
}
