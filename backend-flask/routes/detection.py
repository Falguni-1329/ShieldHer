from flask import Blueprint, request, jsonify
import numpy as np

detection_bp = Blueprint("detection", __name__)

# ─────────────────────────────────────────────────────────────────────────────
#  Server-Side Audio Feature Detection Endpoint
#
#  Accepts raw MFCC features or pre-computed audio scores from Android or PWA.
#  Used as a secondary validation layer — primary detection runs on-device.
#
#  POST /api/detect
#  Body: {
#    "mfcc": [[...], [...], ...]  // 40 MFCCs × N frames (optional server-side re-scoring)
#    "audioScore":   0.85,        // on-device model score (required)
#    "motionScore":  0.20,
#    "shakeScore":   0.10,
#    "userId":       "abc123"
#  }
#
#  Returns: { "fusionScore": 0.58, "triggered": false, "confidence": "medium" }
# ─────────────────────────────────────────────────────────────────────────────

WEIGHT_AUDIO  = 0.50
WEIGHT_MOTION = 0.35
WEIGHT_SHAKE  = 0.25

TRIGGER_THRESHOLD = 0.60

def evaluate_fusion(audio: float, motion: float, shake: float) -> dict:
    weighted = (audio * WEIGHT_AUDIO) + (motion * WEIGHT_MOTION) + (shake * WEIGHT_SHAKE)
    single_high = audio > 0.90 or motion > 0.90 or shake > 0.90
    dual_medium  = sum(1 for s in [audio, motion, shake] if s >= 0.60) >= 2
    triggered    = single_high or dual_medium or weighted >= TRIGGER_THRESHOLD

    if weighted >= 0.75: confidence = "very_high"
    elif weighted >= 0.60: confidence = "high"
    elif weighted >= 0.40: confidence = "medium"
    else: confidence = "low"

    return {
        "fusionScore": round(weighted, 3),
        "triggered": triggered,
        "confidence": confidence,
        "weights": {
            "audio":  round(audio * WEIGHT_AUDIO, 3),
            "motion": round(motion * WEIGHT_MOTION, 3),
            "shake":  round(shake * WEIGHT_SHAKE, 3),
        }
    }


@detection_bp.post("/detect")
def detect():
    """
    POST /api/detect
    Server-side fusion score validation endpoint.
    Used by Android app to cross-check on-device decisions before uploading.
    """
    body = request.get_json(silent=True) or {}

    audio_score  = float(body.get("audioScore",  0.0))
    motion_score = float(body.get("motionScore", 0.0))
    shake_score  = float(body.get("shakeScore",  0.0))

    # Optional: re-score from raw MFCC features if provided
    mfcc = body.get("mfcc")
    if mfcc and len(mfcc) > 0:
        # Compute energy-based audio proxy from provided MFCCs
        flat   = np.array(mfcc, dtype=np.float32).flatten()
        energy = float(np.mean(np.abs(flat)))
        # Blend on-device score with server energy proxy
        audio_score = max(audio_score, min(1.0, energy * 5.0))

    result = evaluate_fusion(audio_score, motion_score, shake_score)
    result["receivedScores"] = {
        "audioScore": audio_score,
        "motionScore": motion_score,
        "shakeScore": shake_score,
    }
    return jsonify(result)


@detection_bp.get("/detect/health")
def detect_health():
    return jsonify({"status": "ok", "model": "rule-based-fusion-v1"})
