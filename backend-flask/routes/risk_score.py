from flask import Blueprint, request, jsonify
import numpy as np
import json
import os
from functools import lru_cache

risk_bp = Blueprint("risk", __name__)

# ─────────────────────────────────────────────────────────────────────────────
#  Risk Score ML Model
#
#  Inputs: lat, lng, hour_of_day (0-23), day_of_week (0-6)
#  Output: { risk_level: "Low"|"Medium"|"High", score: 0.0-1.0 }
#
#  Production approach: Replace the statistical model below with a trained
#  XGBoost / RandomForest loaded via joblib:
#    model = joblib.load("models/risk_model.pkl")
#    score = float(model.predict_proba([[lat, lng, hour, dow]])[0][1])
#
#  Current implementation: a rule-based + statistical proxy that:
#   1. Checks against known high-crime zone polygons (configurable JSON).
#   2. Applies time-of-day weighting (higher risk 10pm–4am).
#   3. Returns continuous score 0.0–1.0.
# ─────────────────────────────────────────────────────────────────────────────

# Known high-risk zones (lat_min, lat_max, lng_min, lng_max, base_score)
HIGH_RISK_ZONES = [
    # Delhi NCR high-incident zones (illustrative)
    (28.60, 28.70, 77.20, 77.30, 0.75),
    (28.50, 28.60, 77.35, 77.45, 0.68),
    # Mumbai
    (19.05, 19.15, 72.82, 72.92, 0.72),
    # Kolkata
    (22.55, 22.65, 88.35, 88.45, 0.70),
]

def time_of_day_multiplier(hour: int) -> float:
    """Risk is highest late night / early morning."""
    if 22 <= hour or hour <= 4:
        return 1.4
    if 20 <= hour <= 21 or 5 <= hour <= 6:
        return 1.15
    if 7 <= hour <= 18:
        return 0.75
    return 1.0

def compute_risk(lat: float, lng: float, hour: int = 12, dow: int = 1) -> dict:
    base_score = 0.20  # baseline ambient risk

    for z_lat_min, z_lat_max, z_lng_min, z_lng_max, zone_score in HIGH_RISK_ZONES:
        if z_lat_min <= lat <= z_lat_max and z_lng_min <= lng <= z_lng_max:
            base_score = max(base_score, zone_score)
            break

    # Time-of-day adjustment
    score = min(1.0, base_score * time_of_day_multiplier(hour))

    # Weekend late-night uplift
    if dow in (5, 6) and (hour >= 22 or hour <= 2):
        score = min(1.0, score * 1.15)

    if score >= 0.65:
        risk_level = "High"
    elif score >= 0.40:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    return { "riskScore": round(score, 3), "riskLevel": risk_level }


@risk_bp.get("/risk-score")
def risk_score():
    """
    GET /api/risk-score?lat=28.61&lng=77.21&hour=23&dow=5
    Returns a risk score and level for a single location.
    """
    lat  = request.args.get("lat",  type=float)
    lng  = request.args.get("lng",  type=float)
    hour = request.args.get("hour", type=int, default=12)
    dow  = request.args.get("dow",  type=int, default=1)

    if lat is None or lng is None:
        return jsonify({"error": "lat and lng are required"}), 400

    result = compute_risk(lat, lng, hour, dow)
    return jsonify({"lat": lat, "lng": lng, **result})


@risk_bp.post("/risk-score/batch")
def risk_score_batch():
    """
    POST /api/risk-score/batch
    Body: { "points": [{"lat": ..., "lng": ..., "hour": ..., "dow": ...}] }
    Returns a risk score for each point.
    """
    body   = request.get_json(silent=True)
    points = body.get("points", []) if body else []

    if not points:
        return jsonify({"error": "points array required"}), 400
    if len(points) > 500:
        return jsonify({"error": "Maximum 500 points per batch"}), 400

    results = []
    for pt in points:
        lat  = pt.get("lat")
        lng  = pt.get("lng")
        hour = pt.get("hour", 12)
        dow  = pt.get("dow", 1)
        if lat is None or lng is None:
            results.append({"error": "missing lat/lng"})
            continue
        result = compute_risk(lat, lng, hour, dow)
        results.append({"lat": lat, "lng": lng, **result})

    return jsonify({"results": results, "count": len(results)})
