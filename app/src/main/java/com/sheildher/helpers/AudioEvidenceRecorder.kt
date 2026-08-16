package com.sheildher.helpers

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import android.util.Log
import java.io.File

/**
 * Audio Evidence Recorder for SheildHer 24/7 Emergency Protection.
 *
 * Automatically records a background audio evidence file when an emergency SOS,
 * scream detection, or voice distress keyword trigger occurs.
 */
class AudioEvidenceRecorder(private val context: Context) {

    companion object {
        private const val TAG = "AudioEvidenceRecorder"
    }

    private var mediaRecorder: MediaRecorder? = null
    private var isRecording = false
    private var currentOutputFile: File? = null

    @Synchronized
    fun startRecording(): File? {
        if (isRecording) {
            Log.d(TAG, "Audio evidence recording already in progress.")
            return currentOutputFile
        }

        return try {
            val outputDir = File(context.filesDir, "audio_evidence").apply { mkdirs() }
            val outputFile = File(outputDir, "evidence_${System.currentTimeMillis()}.3gp")
            currentOutputFile = outputFile

            val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }

            recorder.apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.THREE_GPP)
                setAudioEncoder(MediaRecorder.AudioEncoder.AMR_NB)
                setOutputFile(outputFile.absolutePath)
                prepare()
                start()
            }

            mediaRecorder = recorder
            isRecording = true
            Log.w(TAG, "🎙️ Audio Evidence Recording Started: ${outputFile.absolutePath}")
            outputFile
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start audio evidence recording: ${e.message}", e)
            null
        }
    }

    @Synchronized
    fun stopRecording(): File? {
        if (!isRecording) return currentOutputFile

        return try {
            mediaRecorder?.apply {
                stop()
                release()
            }
            mediaRecorder = null
            isRecording = false
            Log.i(TAG, "🎙️ Audio Evidence Recording Stopped: ${currentOutputFile?.absolutePath}")
            currentOutputFile
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping audio evidence recording: ${e.message}", e)
            null
        }
    }
}
