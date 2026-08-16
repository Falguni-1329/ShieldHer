"""
Pydantic schemas for SheildHer FastAPI endpoints.
All request/response models are defined here so routes stay clean.
"""

# pyrefly: ignore [missing-import]
from pydantic import BaseModel, Field


# ─────────────────────────────────────────────
# Risk Score API
# ─────────────────────────────────────────────

class RiskScoreRequest(BaseModel):
    """Query params for /api/risk-score endpoint."""
    lat: float = Field(..., ge=-90.0, le=90.0, description="Latitude of the location to evaluate")
    lng: float = Field(..., ge=-180.0, le=180.0, description="Longitude of the location to evaluate")


class RiskScoreResponse(BaseModel):
    """Response returned by /api/risk-score endpoint."""
    risk_level: str = Field(..., description="Low | Medium | High")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Model confidence score (0–1)")
    lat: float
    lng: float


# ─────────────────────────────────────────────
# Health Check API
# ─────────────────────────────────────────────

class HealthResponse(BaseModel):
    """Response returned by /api/health endpoint."""
    status: str = "ok"
    model_loaded: bool
    version: str = "1.0.0"
