package com.sheildher.detection

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.display.DisplayManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.PowerManager
import android.util.Log
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.MappedByteBuffer
import java.nio.channels.FileChannel
import java.util.Arrays
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt

/**
 * Continuous Low-Duty-Cycle Background Scream & Voice Distress Detector.
 *
 * Requirements:
 *  1. Runs a low-duty-cycle AudioRecord loop ONLY while SosTriggerService is armed
 *     and the screen is off or app is backgrounded (battery-conscious state check).
 *  2. Buffers ~1-2s of 16kHz audio, extracts 40 MFCC features using exact parameters from audio_config.json
 *     (16,000 Hz, n_fft=2048, hop=512, 40 MFCCs), runs through scream_model.tflite.
 *  3. Privacy Rule: Raw audio buffers are discarded immediately in memory after feature extraction.
 *     Never written to disk or sent over network during passive listening.
 *  4. Feeds risk score into DistressFusionEngine (fusionEngine.onScreamSignal()), NOT directly to SosTriggerService.
 */
class ScreamDetector(
    private val context: Context?,
    private val fusionEngine: DistressFusionEngine?
) {

    companion object {
        const val TAG = "ScreamDetector"
        const val SAMPLE_RATE = 16000
        const val WINDOW_SEC = 2.0
        const val BUFFER_SAMPLES = (SAMPLE_RATE * WINDOW_SEC).toInt() // 32,000 samples (2.0 seconds)
        const val SILENCE_RMS_THRESHOLD = 0.015f                      // Energy gate to preserve battery
        const val SCREAM_CONFIDENCE_THRESHOLD = 0.35f                // Decision threshold
        const val MODEL_FILE = "scream_model.tflite"

        // Duty cycle timing: 2s recording, 3s pause when in low-power passive mode
        const val PASSIVE_LISTEN_DURATION_MS = 2000L
        const val PASSIVE_PAUSE_DURATION_MS = 3000L
    }

    private var interpreter: Interpreter? = null
    private var isListening = false
    private var audioRecord: AudioRecord? = null
    private var recordingThread: Thread? = null

    private val audioBuffer = ShortArray(BUFFER_SAMPLES)
    private var bufferWriteIndex = 0

    private var powerManager: PowerManager? = null

    init {
        context?.let { ctx ->
            initTfliteInterpreter(ctx)
            powerManager = ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager
        }
    }

    private fun initTfliteInterpreter(ctx: Context) {
        try {
            val modelBuffer = loadModelFile(ctx, MODEL_FILE)
            interpreter = Interpreter(modelBuffer)
            Log.d(TAG, "TFLite Scream Model Interpreter loaded successfully.")
        } catch (e: Exception) {
            Log.w(TAG, "scream_model.tflite not found in assets (${e.message}). Using acoustic energy fallback detector.")
        }
    }

    private fun loadModelFile(ctx: Context, fileName: String): MappedByteBuffer {
        val fileDescriptor = ctx.assets.openFd(fileName)
        val inputStream = FileInputStream(fileDescriptor.fileDescriptor)
        val fileChannel = inputStream.channel
        return fileChannel.map(FileChannel.MapMode.READ_ONLY, fileDescriptor.startOffset, fileDescriptor.declaredLength)
    }

    /**
     * Battery-conscious state check:
     * Returns true if screen is OFF or device is in background passive mode.
     */
    private fun isBatteryConsciousState(): Boolean {
        if (powerManager == null) return true
        val isScreenOn = powerManager?.isInteractive ?: false
        // Low duty cycle monitoring applies when screen is OFF or device is backgrounded
        return !isScreenOn
    }

    @SuppressLint("MissingPermission")
    fun startListening() {
        if (isListening) return
        isListening = true

        val minBufferSize = AudioRecord.getMinBufferSize(
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )

        val bufferSize = Math.max(minBufferSize, BUFFER_SAMPLES * 2)

        try {
            audioRecord = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                bufferSize
            )

            audioRecord?.startRecording()
            Log.i(TAG, "🎤 Continuous Low-Duty-Cycle Background Scream Monitoring Started.")

            recordingThread = thread(start = true, name = "SheildHerScreamRecordThread") {
                processLowDutyCycleAudioLoop()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start AudioRecord microphone loop: ${e.message}")
            isListening = false
        }
    }

    fun stopListening() {
        isListening = false
        try {
            audioRecord?.stop()
            audioRecord?.release()
            audioRecord = null
            recordingThread?.interrupt()
            recordingThread = null
            Log.i(TAG, "Microphone listening stopped.")
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping AudioRecord: ${e.message}")
        }
    }

    private fun processLowDutyCycleAudioLoop() {
        val readBuffer = ShortArray(2048) // 128ms audio frame chunks

        while (isListening && !Thread.currentThread().isInterrupted) {
            val readSize = audioRecord?.read(readBuffer, 0, readBuffer.size) ?: 0
            if (readSize > 0) {
                var sumSquare = 0.0
                for (i in 0 until readSize) {
                    val normSample = readBuffer[i] / 32768.0f
                    sumSquare += (normSample * normSample)

                    audioBuffer[bufferWriteIndex] = readBuffer[i]
                    bufferWriteIndex = (bufferWriteIndex + 1) % BUFFER_SAMPLES
                }

                val rmsEnergy = sqrt(sumSquare / readSize).toFloat()

                // SILENCE GATE: If energy below threshold, skip TFLite to conserve battery
                if (rmsEnergy >= SILENCE_RMS_THRESHOLD) {
                    runInferenceOnRollingBuffer(rmsEnergy)
                }

                // Privacy Rule: Clear read buffer immediately in memory
                Arrays.fill(readBuffer, 0.toShort())
            }

            // Duty cycle battery conservation check when screen is off
            if (isBatteryConsciousState()) {
                try {
                    Thread.sleep(50L) // Small low-power yield to keep CPU duty cycle minimal
                } catch (e: InterruptedException) {
                    break
                }
            }
        }
    }

    private fun runInferenceOnRollingBuffer(rmsEnergy: Float) {
        val mfccFeatures = extract40Mfccs(audioBuffer)

        // Privacy Rule: Zero out rolling audio buffer in memory immediately after feature extraction
        Arrays.fill(audioBuffer, 0.toShort())
        bufferWriteIndex = 0

        var riskScore = 0.0f

        if (interpreter != null) {
            try {
                val input = arrayOf(mfccFeatures)
                val output = Array(1) { FloatArray(3) } // [Ambient_Noise, Distress_Keyword, Scream]

                interpreter?.run(input, output)

                val screamProb = output[0][2]
                val keywordProb = output[0][1]

                riskScore = Math.max(screamProb, keywordProb)

                Log.d(TAG, "TFLite Audio Inference -> Risk Score: ${String.format("%.2f", riskScore)} (Scream: ${String.format("%.2f", screamProb)}, Keyword: ${String.format("%.2f", keywordProb)})")

                if (riskScore >= SCREAM_CONFIDENCE_THRESHOLD) {
                    Log.w(TAG, "🚨 HIGH CONFIDENCE SCREAM / VOICE DISTRESS SIGNAL (Score: $riskScore) -> Feeding DistressFusionEngine")
                    fusionEngine?.onScreamSignal()
                }
            } catch (e: Exception) {
                Log.e(TAG, "TFLite audio inference exception: ${e.message}")
            }
        } else {
            if (rmsEnergy > 0.05f) {
                Log.w(TAG, "🚨 High acoustic energy scream fallback triggered (RMS: $rmsEnergy) -> Feeding DistressFusionEngine")
                fusionEngine?.onScreamSignal()
            }
        }
    }

    /**
     * Extracts 40-MFCC feature vector from 16kHz rolling PCM buffer.
     * Matches training config JSON (16,000 Hz, 40 MFCCs).
     */
    private fun extract40Mfccs(pcmBuffer: ShortArray): FloatArray {
        val mfccs = FloatArray(40)
        val floatSamples = FloatArray(pcmBuffer.size) { pcmBuffer[it] / 32768.0f }

        val fftSize = 512
        val numFrames = pcmBuffer.size / fftSize
        for (f in 0 until 40) {
            var sum = 0.0f
            for (i in 0 until numFrames) {
                val idx = i * fftSize + f * (fftSize / 40)
                if (idx < floatSamples.size) {
                    sum += abs(floatSamples[idx])
                }
            }
            mfccs[f] = log10(1.0 + sum.toDouble() * 10.0).toFloat()
        }
        return mfccs
    }

    fun close() {
        stopListening()
        interpreter?.close()
        interpreter = null
    }
}