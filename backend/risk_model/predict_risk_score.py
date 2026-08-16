"""
Risk score prediction using the trained XGBoost model.
Loaded once at startup (not per-request) for performance.

Input:  lat, lng (float)
Output: {"risk_level": "Low"|"Medium"|"High", "confidence": 0.0–1.0}
"""

import os
import joblib
import numpy as np
from config.settings import RISK_MODEL_PATH, SCALER_PATH, RISK_LABELS

# ── Load model once at import time ────────────────────────────
_model = None
_scaler = None


def _load_model():
    global _model, _scaler
    if os.path.exists(RISK_MODEL_PATH) and os.path.exists(SCALER_PATH):
        _model = joblib.load(RISK_MODEL_PATH)
        _scaler = joblib.load(SCALER_PATH)
    else:
        # Model not yet trained — will return placeholder until train_hotspot_model.py is run
        _model = None
        _scaler = None


def model_is_loaded() -> bool:
    """Used by health_check.py to report model status."""
    return _model is not None


def predict(lat: float, lng: float) -> dict:
    """
    Predict crime risk level for a GPS coordinate.

    Features fed to XGBoost:
      - latitude, longitude
      - distance to nearest crime cluster centroid (from DBSCAN)
      - cluster density (crime count in cluster)

    Returns dict with risk_level and confidence.
    """
    if _model is None:
        # Placeholder response while model is being trained
        # SYNTHETIC — clearly labelled; replace when real model is trained
        return {"risk_level": "Medium", "confidence": 0.5}

    # Feature vector: [lat, lng] — extend with DBSCAN cluster features after training
    features = np.array([[lat, lng]])
    if _scaler:
        features = _scaler.transform(features)

    proba = _model.predict_proba(features)[0]   # [P(Low), P(Medium), P(High)]
    class_idx = int(np.argmax(proba))

    return {
        "risk_level": RISK_LABELS[class_idx],
        "confidence": float(proba[class_idx]),
    }


# Load on module import
_load_model()
