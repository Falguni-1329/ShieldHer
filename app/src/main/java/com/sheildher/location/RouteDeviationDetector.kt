package com.sheildher.location

import android.location.Location
import android.util.Log
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Detects when the user deviates from their declared safe route.
 *
 * Algorithm:
 *  1. User sets a destination before travel (origin + destination saved as waypoints).
 *  2. Every GPS update is checked: is the current location within MAX_DEVIATION_METERS
 *     of the expected route corridor?
 *  3. If deviation persists for DEVIATION_CONFIRM_DURATION_MS, fires onDeviation().
 *  4. After RESPONSE_TIMEOUT_MS with no user acknowledgment, fires onNoResponse() for auto-SOS.
 *
 * Haversine formula used for geographic distance calculations.
 */
class RouteDeviationDetector(
    private val onDeviation: () -> Unit,
    private val onNoResponse: () -> Unit
) {

    companion object {
        private const val TAG = "RouteDeviationDetector"
        /** Meters off expected route before flagging deviation */
        private const val MAX_DEVIATION_METERS       = 150.0
        /** Consecutive time in-deviation required to confirm (avoids GPS drift false positives) */
        private const val DEVIATION_CONFIRM_DURATION_MS = 20_000L
        /** How long after deviation alert to wait for user 'I'm OK' tap before auto-SOS */
        private const val RESPONSE_TIMEOUT_MS         = 30_000L
        private const val EARTH_RADIUS_METERS         = 6_371_000.0
    }

    /** Ordered list of expected route waypoints (lat, lng pairs). */
    private val routeWaypoints = mutableListOf<Pair<Double, Double>>()

    private var isActive            = false
    private var firstDeviationAt    = 0L
    private var isAlerting          = false
    private var alertDispatchedAt   = 0L
    private var userAcknowledged    = false

    /** Add a route waypoint (call for each turn/destination point). */
    fun addWaypoint(lat: Double, lng: Double) {
        routeWaypoints.add(Pair(lat, lng))
        Log.d(TAG, "Waypoint added: ($lat, $lng). Total: ${routeWaypoints.size}")
    }

    fun clearRoute() {
        routeWaypoints.clear()
        reset()
        Log.d(TAG, "Route cleared.")
    }

    fun start() {
        isActive = true
        Log.i(TAG, "RouteDeviationDetector started. ${routeWaypoints.size} waypoints active.")
    }

    fun stop() {
        isActive = false
        reset()
    }

    /** Called on each GPS update from LocationProvider. */
    fun onLocationUpdate(location: Location) {
        if (!isActive || routeWaypoints.isEmpty()) return

        val distToRoute = minDistanceToRoute(location.latitude, location.longitude)
        val now = System.currentTimeMillis()

        if (distToRoute > MAX_DEVIATION_METERS) {
            Log.d(TAG, "Off-route: ${distToRoute.toInt()}m from expected corridor.")

            if (firstDeviationAt == 0L) {
                firstDeviationAt = now
            }

            val deviationDuration = now - firstDeviationAt
            if (deviationDuration >= DEVIATION_CONFIRM_DURATION_MS && !isAlerting) {
                isAlerting = true
                alertDispatchedAt = now
                userAcknowledged = false
                Log.w(TAG, "⚠️ Route deviation confirmed! Alerting user.")
                onDeviation()
            }

            // Check for non-response timeout → auto SOS
            if (isAlerting && !userAcknowledged &&
                (now - alertDispatchedAt) >= RESPONSE_TIMEOUT_MS
            ) {
                isAlerting = false
                Log.w(TAG, "🚨 No response to deviation alert → triggering auto-SOS.")
                onNoResponse()
            }
        } else {
            // Back on route — reset deviation tracking
            if (firstDeviationAt != 0L) {
                Log.d(TAG, "Back on route. Resetting deviation tracker.")
            }
            reset()
        }
    }

    /** User tapped "I'm OK" — suppress auto-SOS for this deviation. */
    fun acknowledgeDeviation() {
        userAcknowledged = true
        reset()
        Log.i(TAG, "Deviation acknowledged by user. Auto-SOS suppressed.")
    }

    private fun reset() {
        firstDeviationAt  = 0L
        isAlerting        = false
        alertDispatchedAt = 0L
        userAcknowledged  = false
    }

    /** Returns minimum distance (meters) from (lat, lng) to any segment of the route. */
    private fun minDistanceToRoute(lat: Double, lng: Double): Double {
        if (routeWaypoints.size == 1) {
            return haversineMeters(lat, lng, routeWaypoints[0].first, routeWaypoints[0].second)
        }
        var minDist = Double.MAX_VALUE
        for (i in 0 until routeWaypoints.size - 1) {
            val d = pointToSegmentDistance(
                lat, lng,
                routeWaypoints[i].first,  routeWaypoints[i].second,
                routeWaypoints[i+1].first, routeWaypoints[i+1].second
            )
            if (d < minDist) minDist = d
        }
        return minDist
    }

    /** Approximate point-to-segment distance in meters using Haversine. */
    private fun pointToSegmentDistance(
        pLat: Double, pLng: Double,
        aLat: Double, aLng: Double,
        bLat: Double, bLng: Double
    ): Double {
        val ab = haversineMeters(aLat, aLng, bLat, bLng)
        if (ab < 1.0) return haversineMeters(pLat, pLng, aLat, aLng)

        val ap = haversineMeters(aLat, aLng, pLat, pLng)
        val bp = haversineMeters(bLat, bLng, pLat, pLng)

        val t = ((ap * ap) - (bp * bp) + (ab * ab)) / (2.0 * ab)
        return if (t < 0) ap else if (t > ab) bp
        else sqrt(Math.max(0.0, ap * ap - t * t))
    }

    private fun haversineMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
        val dLat = Math.toRadians(lat2 - lat1)
        val dLng = Math.toRadians(lng2 - lng1)
        val a = sin(dLat / 2) * sin(dLat / 2) +
                cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
                sin(dLng / 2) * sin(dLng / 2)
        return EARTH_RADIUS_METERS * 2.0 * asin(sqrt(a))
    }
}
