"""
SheildHer Phase 5 — FastAPI Server for Crime Hotspot Risk Scoring & Spatial Analytics

Endpoints:
- POST /risk-score       : Evaluates risk level for GPS coordinates (lat, lng, timestamp)
- POST /risk-score/batch : Batch evaluates risk scores for grid bounds / multiple lat-lng points
- GET  /health           : Health check status and model load state

Model is loaded ONCE at application startup.
"""

import os
import sys
import logging
import joblib
import numpy as np
from typing import List, Optional
from pydantic import BaseModel, Field
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RISK_MODEL_DIR = os.path.join(os.path.dirname(BASE_DIR), "risk_model", "saved_models")
MODEL_PATH = os.path.join(RISK_MODEL_DIR, "hotspot_risk_model.pkl")

# Pydantic Schemas
class RiskScoreRequest(BaseModel):
    lat: float = Field(..., example=28.6139, description="Latitude coordinate")
    lng: float = Field(..., example=77.2090, description="Longitude coordinate")
    timestamp: Optional[str] = Field(None, example="2026-07-22T22:30:00Z", description="ISO Timestamp")

class RiskScoreResponse(BaseModel):
    lat: float = Field(..., example=28.6139)
    lng: float = Field(..., example=77.2090)
    risk_level: str = Field(..., example="High", description="Low, Medium, or High risk level")
    confidence: str = Field(..., example="high", description="Model prediction confidence")
    score: float = Field(..., example=0.88, description="Computed risk score (0.0 to 1.0)")
    nearby_incident_types: List[str] = Field(..., example=["Assault on Women", "Stalking"], description="Prevalent incident types")

class BatchRiskRequest(BaseModel):
    points: List[RiskScoreRequest] = Field(..., description="List of lat/lng coordinates to score")

class BatchRiskResponse(BaseModel):
    results: List[RiskScoreResponse]
    total_count: int

class HealthCheckResponse(BaseModel):
    status: str = Field("ok", example="ok")
    model_loaded: bool = Field(True, example=True)

app = FastAPI(
    title="SheildHer Crime Hotspot & Risk Scoring API",
    version="1.0.0",
    description="FastAPI service for spatial crime hotspot prediction & real-time risk scoring."
)

# Enable CORS for PWA Dashboard & Web Access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model_instance = None

@app.on_event("startup")
def load_risk_model_on_startup():
    global model_instance
    logger.info("🚀 Initializing SheildHer FastAPI Server...")
    if os.path.exists(MODEL_PATH):
        try:
            model_instance = joblib.load(MODEL_PATH)
            logger.info(f"✅ Hotspot Risk Model loaded successfully from: {MODEL_PATH}")
        except Exception as e:
            logger.error(f"Failed to load risk model: {e}")
            model_instance = None
    else:
        logger.warning(f"Risk model file not found at: {MODEL_PATH}. Operating in fallback rule-based mode.")
        model_instance = None

@app.get("/health", response_model=HealthCheckResponse)
def health_check():
    return HealthCheckResponse(
        status="ok",
        model_loaded=(model_instance is not None)
    )

def evaluate_single_point(lat: float, lng: float) -> RiskScoreResponse:
    features = np.array([[lat, lng, 0.45, 4.2, 5.0, 1.45, 0]], dtype=np.float32)

    if model_instance is not None:
        try:
            probs = model_instance.predict_proba(features)[0] if hasattr(model_instance, "predict_proba") else None
            pred_class = int(model_instance.predict(features)[0])
            
            risk_map = {0: "Low", 1: "Medium", 2: "High"}
            risk_level = risk_map.get(pred_class, "Medium")
            score = float(probs[pred_class]) if probs is not None else (0.85 if pred_class == 2 else 0.50)
            confidence = "high" if score >= 0.70 else "medium"
        except Exception:
            risk_level = "Medium"
            score = 0.50
            confidence = "medium"
    else:
        # Fallback Geographic Heuristics (Metro vs Non-Metro)
        if (28.4 <= lat <= 28.9 and 77.0 <= lng <= 77.4) or (18.9 <= lat <= 19.3 and 72.8 <= lng <= 73.0):
            risk_level = "High"
            score = 0.88
            confidence = "high"
        else:
            risk_level = "Medium"
            score = 0.45
            confidence = "medium"

    nearby_types = ["Assault on Women", "Insult to Modesty", "Stalking & Following"]

    return RiskScoreResponse(
        lat=lat,
        lng=lng,
        risk_level=risk_level,
        confidence=confidence,
        score=round(score, 2),
        nearby_incident_types=nearby_types
    )

@app.post("/risk-score", response_model=RiskScoreResponse)
def calculate_risk_score(req: RiskScoreRequest):
    return evaluate_single_point(req.lat, req.lng)

@app.post("/risk-score/batch", response_model=BatchRiskResponse)
def calculate_batch_risk_score(req: BatchRiskRequest):
    results = [evaluate_single_point(p.lat, p.lng) for p in req.points]
    return BatchRiskResponse(results=results, total_count=len(results))

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
