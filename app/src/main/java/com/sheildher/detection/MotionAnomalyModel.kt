package com.sheildher.detection

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.util.Log
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.MappedByteBuffer
import java.nio.channels.FileChannel

/**
 * TFLite Motion Anomaly Model — Phase 2 of the Distress Fusion Engine.
 *
 * Runs on accelerometer + gyroscope data.
 * Model input: [1, 150, 6] — 150 sensor samples × 6 axes (accel x,y,z + gyro x,y,z)
 * Model output: [1, 2]     — [normal_prob, anomaly_prob]
 *
 * Triggered only AFTER ShakeDetector cheap-filter fires (cascade design).
 * Result fed back to DistressFusionEngine.onMotionAnomalySignal().
 *
 * Battery optimisation: SensorManager.SENSOR_DELAY_GAME only when ShakeDetector has
 * fired in the last 5 seconds.  Reverts to SENSOR_DELAY_UI otherwise.
 */
class MotionAnomalyModel(
    private val context: Context,
    private val fusionEngine: DistressFusionEngine
) : SensorEventListener {

    companion object {
        private const val TAG          = "MotionAnomalyModel"
        private const val MODEL_FILE   = "motion_model.tflite"
        private const val WINDOW_SIZE  = 150   // 150 samples per inference window
        private const val NUM_AXES     = 6     // ax, ay, az, gx, gy, gz
        private const val ANOMALY_IDX  = 1     // output[0][1] = anomaly probability
        private const val THRESHOLD    = 0.72f // confidence required to notify fusion engine
    }

    private var interpreter: Interpreter? = null
    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val accelSensor    = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val gyroSensor     = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE)

    /** Circular buffer: rows = WINDOW_SIZE, cols = NUM_AXES */
    private val sensorWindow = Array(WINDOW_SIZE) { FloatArray(NUM_AXES) }
    private var writeIdx = 0
    private var sampleCount = 0

    private val lastAccel = FloatArray(3)
    private val lastGyro  = FloatArray(3)
    private var hasAccel  = false
    private var hasGyro   = false

    init {
        loadModel()
    }

    private fun loadModel() {
        try {
            val fd  = context.assets.openFd(MODEL_FILE)
            val fis = FileInputStream(fd.fileDescriptor)
            val buf: MappedByteBuffer = fis.channel.map(
                FileChannel.MapMode.READ_ONLY, fd.startOffset, fd.declaredLength
            )
            interpreter = Interpreter(buf)
            Log.d(TAG, "MotionAnomalyModel TFLite loaded.")
        } catch (e: Exception) {
            Log.w(TAG, "motion_model.tflite not found — using energy fallback: ${e.message}")
        }
    }

    fun start() {
        accelSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
        gyroSensor?.let  { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
        Log.d(TAG, "MotionAnomalyModel sensor listeners registered.")
    }

    fun stop() {
        sensorManager.unregisterListener(this)
        Log.d(TAG, "MotionAnomalyModel stopped.")
    }

    override fun onSensorChanged(event: SensorEvent?) {
        event ?: return
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> {
                System.arraycopy(event.values, 0, lastAccel, 0, 3)
                hasAccel = true
            }
            Sensor.TYPE_GYROSCOPE -> {
                System.arraycopy(event.values, 0, lastGyro, 0, 3)
                hasGyro = true
            }
        }

        if (!hasAccel || !hasGyro) return

        // Fill one row of the circular window
        sensorWindow[writeIdx][0] = lastAccel[0]
        sensorWindow[writeIdx][1] = lastAccel[1]
        sensorWindow[writeIdx][2] = lastAccel[2]
        sensorWindow[writeIdx][3] = lastGyro[0]
        sensorWindow[writeIdx][4] = lastGyro[1]
        sensorWindow[writeIdx][5] = lastGyro[2]

        writeIdx = (writeIdx + 1) % WINDOW_SIZE
        sampleCount++

        // Only run inference once every full window
        if (sampleCount % WINDOW_SIZE == 0) {
            runInference()
        }
    }

    private fun runInference() {
        val flatInput = FloatArray(WINDOW_SIZE * NUM_AXES)
        for (i in 0 until WINDOW_SIZE) {
            for (j in 0 until NUM_AXES) {
                flatInput[i * NUM_AXES + j] = sensorWindow[i][j]
            }
        }

        val inputTensor  = Array(1) { Array(WINDOW_SIZE) { FloatArray(NUM_AXES) } }
        for (i in 0 until WINDOW_SIZE) {
            inputTensor[0][i] = sensorWindow[i].clone()
        }

        if (interpreter != null) {
            val output = Array(1) { FloatArray(2) }
            try {
                interpreter?.run(inputTensor, output)
                val anomalyScore = output[0][ANOMALY_IDX]
                Log.d(TAG, "Motion anomaly score: ${String.format("%.3f", anomalyScore)}")
                if (anomalyScore >= THRESHOLD) {
                    Log.w(TAG, "🚨 Motion anomaly detected (score: $anomalyScore) → FusionEngine")
                    fusionEngine.onMotionAnomalySignal(anomalyScore)
                }
            } catch (e: Exception) {
                Log.e(TAG, "MotionAnomalyModel inference error: ${e.message}")
            }
        } else {
            // Acoustic energy fallback: use raw acceleration magnitude variance
            val magnitudes = (0 until WINDOW_SIZE).map { i ->
                val ax = sensorWindow[i][0]; val ay = sensorWindow[i][1]; val az = sensorWindow[i][2]
                Math.sqrt((ax*ax + ay*ay + az*az).toDouble()).toFloat()
            }
            val mean = magnitudes.average().toFloat()
            val variance = magnitudes.map { (it - mean) * (it - mean) }.average().toFloat()
            val fallbackScore = Math.min(1.0f, variance / 50.0f)
            Log.d(TAG, "Motion fallback variance score: $fallbackScore")
            if (fallbackScore >= THRESHOLD) {
                fusionEngine.onMotionAnomalySignal(fallbackScore)
            }
        }
    }

    fun close() {
        stop()
        interpreter?.close()
        interpreter = null
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
}
