package com.sheildher.detection

import android.content.Context
import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.sheildher.sos.SosTriggerService

/**
 * PHASE 4 — Multi-Modal Distress Fusion Engine
 *
 * Combines signals from all detection modules:
 *  - ShakeDetector (sudden jerk/shake score)
 *  - MotionAnomalyModel (TFLite motion anomaly score)
 *  - ScreamDetector (TFLite scream / voice distress score)
 *  - Manual Triggers (SOS Button, Volume Button triple-click)
 *
 * DESIGN RATIONALE & WEIGHT MATRIX (FOR VIVA / ACADEMIC AUDIT):
 * ---------------------------------------------------------------------------------------------------------
 * Signal Source           | Weight | Rationale & False-Positive Mitigation Strategy
 * ---------------------------------------------------------------------------------------------------------
 * Scream / Voice Distress | 0.50   | Highest acoustic specificity. High-pitch formant + keyword match.
 * Motion Anomaly / Fall   | 0.35   | Accel + Gyro 3D vector. High correlation with struggle or freefall.
 * Shake / Sudden Jerk     | 0.25   | High sensitivity, lower specificity (e.g., phone dropped on desk).
 * Manual Button / Volume  | 1.00   | Ground Truth User Intent. Bypasses fusion evaluation entirely.
 * ---------------------------------------------------------------------------------------------------------
 *
 * DECISION RULES:
 *  1. Ground Truth Override: Manual triggers bypass fusion entirely and call SosTriggerService.triggerSos().
 *  2. Single High-Confidence Rule: Any single ML signal with score > 0.90 triggers alone immediately.
 *  3. Dual Medium-Confidence Rule: Two distinct ML signals with score > 0.60 within 5s window trigger together.
 *  4. Weighted Accumulation Rule: Total weighted sum >= 0.60 within 5s window triggers SOS.
 *  5. Firestore / Local Logging: Logs every decision (scores, timestamp, outcome) for false-positive analysis.
 */
class DistressFusionEngine(private val context: Context) {

    companion object {
        const val TAG = "DistressFusionEngine"

        // Weight Assignment Matrix
        const val WEIGHT_SCREAM = 0.50f
        const val WEIGHT_MOTION_ANOMALY = 0.35f
        const val WEIGHT_SHAKE = 0.25f

        // Threshold Rules
        const val HIGH_CONFIDENCE_THRESHOLD = 0.90f  // Single high-confidence signal triggers alone
        const val MEDIUM_CONFIDENCE_THRESHOLD = 0.60f// Dual medium-confidence signals trigger together
        const val FUSION_RISK_THRESHOLD = 0.60f      // Weighted sum threshold
        const val SIGNAL_DECAY_WINDOW_MS = 5000L     // 5-second signal decay window
    }

    private var currentScreamScore = 0.0f
    private var currentMotionScore = 0.0f
    private var currentShakeScore = 0.0f

    private var lastScreamTime = 0L
    private var lastMotionTime = 0L
    private var lastShakeTime = 0L

    private val firestore: FirebaseFirestore by lazy { FirebaseFirestore.getInstance() }

    // =========================================================================
    // 1. GROUND TRUTH MANUAL OVERRIDES (BYPASS FUSION ENTIRELY)
    // =========================================================================

    fun onManualSosButtonTrigger() {
        Log.w(TAG, "🔴 Ground Truth SOS Button Pressed -> Bypassing Fusion Window.")
        logFusionDecision("manual_sos_button", 1.0f, true, "Manual UI button override")
        triggerSosService("manual_sos_button")
    }

    fun onVolumeKeyTrigger() {
        Log.w(TAG, "🔴 Ground Truth Volume Key Triple-Click -> Bypassing Fusion Window.")
        logFusionDecision("volume_key_trigger", 1.0f, true, "Volume key hardware override")
        triggerSosService("volume_key_trigger")
    }

    // =========================================================================
    // 2. ML SIGNAL INPUTS & FUSION DECISION ENGINE
    // =========================================================================

    @Synchronized
    fun onScreamSignal(score: Float = 0.85f) {
        val now = System.currentTimeMillis()
        currentScreamScore = score
        lastScreamTime = now
        Log.d(TAG, "Received Scream Signal (Score: ${String.format("%.2f", score)})")
        evaluateFusionRules("scream_detector")
    }

    @Synchronized
    fun onMotionAnomalySignal(score: Float) {
        val now = System.currentTimeMillis()
        currentMotionScore = score
        lastMotionTime = now
        Log.d(TAG, "Received Motion Anomaly ML Score: ${String.format("%.2f", score)}")
        evaluateFusionRules("motion_anomaly_model")
    }

    @Synchronized
    fun onShakeSignal(score: Float = 0.65f) {
        val now = System.currentTimeMillis()
        currentShakeScore = score
        lastShakeTime = now
        Log.d(TAG, "Received Shake Signal (Score: ${String.format("%.2f", score)})")
        evaluateFusionRules("shake_detector")
    }

    @Synchronized
    private fun evaluateFusionRules(triggerSource: String) {
        val now = System.currentTimeMillis()

        // Decay stale signals older than 5 seconds
        if (now - lastScreamTime > SIGNAL_DECAY_WINDOW_MS) currentScreamScore = 0.0f
        if (now - lastMotionTime > SIGNAL_DECAY_WINDOW_MS) currentMotionScore = 0.0f
        if (now - lastShakeTime > SIGNAL_DECAY_WINDOW_MS) currentShakeScore = 0.0f

        // Rule 1: Single High-Confidence Signal (score > 0.90)
        val singleHighConf = currentScreamScore > HIGH_CONFIDENCE_THRESHOLD ||
                currentMotionScore > HIGH_CONFIDENCE_THRESHOLD ||
                currentShakeScore > HIGH_CONFIDENCE_THRESHOLD

        // Rule 2: Dual Medium-Confidence Signals (two distinct signals each > 0.60)
        var mediumConfCount = 0
        if (currentScreamScore >= MEDIUM_CONFIDENCE_THRESHOLD) mediumConfCount++
        if (currentMotionScore >= MEDIUM_CONFIDENCE_THRESHOLD) mediumConfCount++
        if (currentShakeScore >= MEDIUM_CONFIDENCE_THRESHOLD) mediumConfCount++
        val dualMediumConf = mediumConfCount >= 2

        // Rule 3: Accumulated Weighted Sum
        val weightedSum = (currentScreamScore * WEIGHT_SCREAM) +
                (currentMotionScore * WEIGHT_MOTION_ANOMALY) +
                (currentShakeScore * WEIGHT_SHAKE)
        val weightedSumExceeded = weightedSum >= FUSION_RISK_THRESHOLD

        val shouldTrigger = singleHighConf || dualMediumConf || weightedSumExceeded
        val decisionReason = when {
            singleHighConf -> "Single high-confidence ML trigger (> 0.90)"
            dualMediumConf -> "Dual medium-confidence ML triggers (>= 2 signals > 0.60)"
            weightedSumExceeded -> "Weighted fusion risk score ($weightedSum >= $FUSION_RISK_THRESHOLD)"
            else -> "Below threshold (scream: $currentScreamScore, motion: $currentMotionScore, shake: $currentShakeScore)"
        }

        Log.i(TAG, "Fusion Evaluation [$triggerSource] -> Trigger: $shouldTrigger | WeightedSum: ${String.format("%.2f", weightedSum)} | Reason: $decisionReason")

        logFusionDecision(triggerSource, weightedSum, shouldTrigger, decisionReason)

        if (shouldTrigger) {
            Log.w(TAG, "🚨 Distress Fusion Threshold Satisfied! Triggering SosTriggerService.")
            resetScores()
            triggerSosService(triggerSource)
        }
    }

    private fun resetScores() {
        currentScreamScore = 0.0f
        currentMotionScore = 0.0f
        currentShakeScore = 0.0f
    }

    private fun triggerSosService(reason: String) {
        SosTriggerService.triggerSos(context, reason)
    }

    // =========================================================================
    // 3. FIRESTORE & LOCAL LOGGING (FALSE-POSITIVE ANALYSIS & VIVA AUDIT)
    // =========================================================================

    private fun logFusionDecision(
        source: String,
        weightedScore: Float,
        outcomeTriggered: Boolean,
        reason: String
    ) {
        val logData = hashMapOf(
            "timestamp" to System.currentTimeMillis(),
            "trigger_source" to source,
            "scream_score" to currentScreamScore,
            "motion_score" to currentMotionScore,
            "shake_score" to currentShakeScore,
            "weighted_score" to weightedScore,
            "outcome_triggered" to outcomeTriggered,
            "decision_reason" to reason
        )

        try {
            firestore.collection("fusion_logs")
                .add(logData)
                .addOnSuccessListener {
                    Log.d(TAG, "Fusion decision logged to Firestore for false-positive analysis.")
                }
                .addOnFailureListener { e ->
                    Log.w(TAG, "Firestore fusion logging failed (offline fallback): ${e.message}")
                }
        } catch (e: Exception) {
            Log.w(TAG, "Firestore logging exception: ${e.message}")
        }
    }
}