"""
SheildHer Backend — Global Configuration Settings
All environment-specific values (paths, API keys, thresholds) live here.
Never hard-code these values inside the route or model files.
"""

import os

# ── Server ────────────────────────────────────────────────────
HOST = os.getenv("SHEILDHER_HOST", "0.0.0.0")
PORT = int(os.getenv("SHEILDHER_PORT", 8000))
DEBUG = os.getenv("SHEILDHER_DEBUG", "false").lower() == "true"

# ── Paths ─────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RISK_MODEL_PATH = os.path.join(BASE_DIR, "risk_model", "saved_models", "hotspot_model.pkl")
SCALER_PATH     = os.path.join(BASE_DIR, "risk_model", "saved_models", "scaler.pkl")

RAW_DATA_DIR       = os.path.join(BASE_DIR, "risk_model", "dataset", "raw")
PROCESSED_DATA_DIR = os.path.join(BASE_DIR, "risk_model", "dataset", "processed")

AUDIO_MODEL_PATH   = os.path.join(BASE_DIR, "audio_model", "saved_models", "scream_classifier.h5")
TFLITE_MODEL_PATH  = os.path.join(BASE_DIR, "audio_model", "saved_models", "scream_detector.tflite")

# ── Risk Score Thresholds ─────────────────────────────────────
# Labels returned by the XGBoost classifier
RISK_LABELS = {0: "Low", 1: "Medium", 2: "High"}

# ── Kaggle / NCRB ─────────────────────────────────────────────
KAGGLE_DATASET_SLUG = "chicago/chicago-crime"   # demo dataset; swap for real India crime data

# ── CORS (for web dashboard) ──────────────────────────────────
ALLOWED_ORIGINS = [
    "http://localhost:3000",   # local web dev
    "https://sheildher.web.app",  # production Firebase Hosting URL (update when deployed)
]
