package com.sheildher.detection

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.util.Log
import kotlin.math.sqrt

/**
 * Cheap, zero-overhead first-pass Shake Detector.
 *
 * Algorithm:
 *  1. Calculates acceleration magnitude: |a| = sqrt(x^2 + y^2 + z^2) - G
 *  2. Computes jerk (rate of acceleration change): jerk = |a(t) - a(t-1)| / dt
 *  3. Increments jerk spike counter if jerk > JERK_THRESHOLD (15.0 m/s^3)
 *  4. Fires callback if 3 to 5 jerk spikes occur within 2.0 seconds window
 *
 * Always runs cheaply on accelerometer. Feeds into DistressFusionEngine and
 * triggers MotionAnomalyModel (TFLite). Does NOT call SosTriggerService directly.
 */
open class ShakeDetector(
    context: Context?,
    private val onShakeDetected: () -> Unit
) : SensorEventListener {

    companion object {
        const val TAG = "ShakeDetector"
        const val JERK_THRESHOLD = 15.0f         // m/s^3 jerk threshold
        const val REQUIRED_SPIKE_COUNT = 4        // 4 spikes required in window
        const val WINDOW_DURATION_MS = 2000L      // 2-second sliding window
    }

    private var sensorManager: SensorManager? = null
    private var accelerometer: Sensor? = null

    private var lastMagnitude = 9.8f
    private var lastTimestampMs = 0L
    private var spikeTimestamps = mutableListOf<Long>()

    init {
        context?.let {
            sensorManager = it.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
            accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        }
    }

    fun start() {
        accelerometer?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
            Log.d(TAG, "ShakeDetector cheap filter registered.")
        }
    }

    fun stop() {
        sensorManager?.unregisterListener(this)
        reset()
    }

    fun reset() {
        lastMagnitude = 9.8f
        lastTimestampMs = 0L
        spikeTimestamps.clear()
    }

    override fun onSensorChanged(event: SensorEvent?) {
        event ?: return
        if (event.sensor.type != Sensor.TYPE_ACCELEROMETER) return

        val x = event.values[0]
        val y = event.values[1]
        val z = event.values[2]
        val timestampMs = event.timestamp / 1_000_000L // Convert nanosec to ms

        processAcceleration(x, y, z, timestampMs)
    }

    /**
     * Pure testable function for processing acceleration values and jerk calculation.
     */
    fun processAcceleration(x: Float, y: Float, z: Float, timestampMs: Long): Boolean {
        val magnitude = sqrt((x * x + y * y + z * z).toDouble()).toFloat()

        if (lastTimestampMs == 0L) {
            lastTimestampMs = timestampMs
            lastMagnitude = magnitude
            return false
        }

        val dt = (timestampMs - lastTimestampMs) / 1000.0f
        lastTimestampMs = timestampMs

        if (dt <= 0.001f) {
            lastMagnitude = magnitude
            return false
        }

        // Jerk calculation: rate of change of acceleration magnitude
        val jerk = Math.abs(magnitude - lastMagnitude) / dt
        lastMagnitude = magnitude

        if (jerk > JERK_THRESHOLD) {
            spikeTimestamps.add(timestampMs)
            Log.d(TAG, "High jerk spike detected: ${jerk.toInt()} m/s^3 at $timestampMs ms")
        }

        // Prune timestamps older than 2-second sliding window
        val cutoff = timestampMs - WINDOW_DURATION_MS
        spikeTimestamps.removeAll { it < cutoff }

        if (spikeTimestamps.size >= REQUIRED_SPIKE_COUNT) {
            Log.w(TAG, "⚡ Cheap Shake Filter Fired! ${spikeTimestamps.size} jerk spikes in 2s window.")
            spikeTimestamps.clear()
            onShakeDetected()
            return true
        }

        return false
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
}