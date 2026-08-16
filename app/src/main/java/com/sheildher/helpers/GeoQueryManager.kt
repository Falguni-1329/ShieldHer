package com.sheildher.helpers

import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.sheildher.utils.Constants

/**
 * GeoQueryManager (Phase 6).
 *
 * Queries Firestore for opt-in verified community helpers within X meters of an active SosEvent location.
 * Uses bounding-box geohash queries (lat ± delta, lng ± delta) to return nearby active helpers.
 */
class GeoQueryManager {

    companion object {
        private const val TAG = "GeoQueryManager"
    }

    private val db = FirebaseFirestore.getInstance()

    /**
     * Finds active Verified Helpers within radiusMeters of (lat, lng).
     * @param radiusMeters Search radius in meters (e.g. 500m - 2000m)
     * @param onResult Callback with matching nearby verified helpers
     */
    fun findNearbyHelpers(
        lat: Double,
        lng: Double,
        radiusMeters: Float = 2000.0f,
        onResult: (List<VerifiedHelperModel>) -> Unit
    ) {
        // Convert radius in meters to approximate delta in degrees (1° ≈ 111,000 meters)
        val latDelta = radiusMeters / 111000.0
        val lngDelta = radiusMeters / (111000.0 * Math.cos(Math.toRadians(lat)))

        Log.d(TAG, "Querying nearby verified helpers within ${radiusMeters}m of ($lat, $lng)...")

        db.collection(Constants.FIRESTORE_HELPERS)
            .whereEqualTo("isActive", true)
            .whereEqualTo("isVerified", true)
            .whereGreaterThan("latitude", lat - latDelta)
            .whereLessThan("latitude", lat + latDelta)
            .get()
            .addOnSuccessListener { snapshot ->
                val helpers = snapshot.documents.mapNotNull { doc ->
                    doc.toObject(VerifiedHelperModel::class.java)
                }.filter { helper ->
                    helper.longitude in (lng - lngDelta)..(lng + lngDelta)
                }

                Log.i(TAG, "Found ${helpers.size} verified community helpers within ${radiusMeters}m of SOS event.")
                onResult(helpers)
            }
            .addOnFailureListener { e ->
                Log.w(TAG, "Nearby helper query failed (${e.message}). SOS dispatch continues without delay.")
                onResult(emptyList())
            }
    }
}
