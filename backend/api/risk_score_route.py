"""
Risk score prediction route for SheildHer backend.
GET /api/risk-score?lat=<lat>&lng=<lng>
Returns Low / Medium / High risk classification for the given coordinates.
"""

# pyrefly: ignore [missing-import]
from fastapi import APIRouter, Query, HTTPException
from api.schemas import RiskScoreResponse
from risk_model.predict_risk_score import predict

router = APIRouter()


@router.get("/risk-score", response_model=RiskScoreResponse, tags=["Risk Score"])
def get_risk_score(
    lat: float = Query(..., ge=-90.0, le=90.0, description="Latitude"),
    lng: float = Query(..., ge=-180.0, le=180.0, description="Longitude"),
):
    """
    Predicts the crime-risk level (Low/Medium/High) for the given GPS location.

    Called by:
    - Android app (RiskScoreApiClient.kt) to colour the heatmap
    - Web dashboard to show police/family the zone risk

    The XGBoost model was trained on NCRB + Kaggle crime data;
    DBSCAN clusters are used as proximity features.
    """
    try:
        result = predict(lat=lat, lng=lng)
        return RiskScoreResponse(
            risk_level=result["risk_level"],
            confidence=result["confidence"],
            lat=lat,
            lng=lng,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")
