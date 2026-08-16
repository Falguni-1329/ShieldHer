package com.sheildher.riskmap

import android.os.Bundle
import android.util.Log
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.GoogleMap
import com.google.android.gms.maps.OnMapReadyCallback
import com.google.android.gms.maps.SupportMapFragment
import com.google.android.gms.maps.model.CircleOptions
import com.google.android.gms.maps.model.LatLng
import com.sheildher.R

/**
 * Displays a crime-risk heatmap overlay on Google Maps.
 * Calls /risk-score as the user moves (throttled to at most once per 10s or 50m movement)
 * and renders a weighted risk circle overlay: Green=Low, Yellow=Medium, Red=High.
 */
class RiskHeatmapFragment : Fragment(), OnMapReadyCallback {

    companion object {
        private const val TAG = "RiskHeatmapFragment"
    }

    private var googleMap: GoogleMap? = null
    private val apiClient = RiskScoreApiClient()

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View = inflater.inflate(R.layout.fragment_risk_heatmap, container, false)

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val mapFragment = childFragmentManager
            .findFragmentById(R.id.riskMap) as? SupportMapFragment
        mapFragment?.getMapAsync(this)
    }

    override fun onMapReady(map: GoogleMap) {
        googleMap = map
        val defaultLocation = LatLng(28.6139, 77.2090) // Delhi Centroid Default
        map.moveCamera(CameraUpdateFactory.newLatLngZoom(defaultLocation, 12f))

        loadRiskScoreForLocation(defaultLocation.latitude, defaultLocation.longitude)

        map.setOnCameraIdleListener {
            val center = map.cameraPosition.target
            loadRiskScoreForLocation(center.latitude, center.longitude)
        }
    }

    private fun loadRiskScoreForLocation(lat: Double, lng: Double) {
        apiClient.fetchRiskScore(lat, lng) { point ->
            if (point == null) return@fetchRiskScore
            activity?.runOnUiThread {
                drawRiskZone(point)
            }
        }
    }

    private fun drawRiskZone(point: RiskScorePoint) {
        val color = when (point.riskLevel) {
            "High"   -> 0x66FF1744.toInt() // Vibrant Red semi-transparent
            "Medium" -> 0x66FF9100.toInt() // Vibrant Orange semi-transparent
            else     -> 0x6600E676.toInt() // Vibrant Green semi-transparent
        }

        val strokeColor = when (point.riskLevel) {
            "High"   -> 0xFFFF1744.toInt()
            "Medium" -> 0xFFFF9100.toInt()
            else     -> 0xFF00E676.toInt()
        }

        googleMap?.addCircle(
            CircleOptions()
                .center(LatLng(point.lat, point.lng))
                .radius(1000.0) // 1.0 km risk zone radius
                .fillColor(color)
                .strokeColor(strokeColor)
                .strokeWidth(3f)
        )

        Log.i(TAG, "Rendered ${point.riskLevel} Risk Zone at (${point.lat}, ${point.lng}) - Score: ${point.score}")
    }
}
