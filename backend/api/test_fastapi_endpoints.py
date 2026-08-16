"""
Direct Test Suite for SheildHer FastAPI Risk Scoring & Health Endpoints
"""

import sys
import json

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from main import app, RiskScoreRequest, calculate_risk_score, health_check, load_risk_model_on_startup

def test_api_direct():
    print("=" * 75)
    print("  SHEILDHER FASTAPI SERVICE ENDPOINT TESTING")
    print("=" * 75)

    # 1. Simulate Application Startup Event
    load_risk_model_on_startup()

    # 2. Test GET /health
    health_res = health_check()
    print("📌 GET /health Output:")
    print(f"   {health_res.model_dump()}")

    # 3. Test POST /risk-score (Delhi Lat/Lng)
    req = RiskScoreRequest(
        lat=28.6139,
        lng=77.2090,
        timestamp="2026-07-22T22:30:00Z"
    )
    score_res = calculate_risk_score(req)
    print("\n📌 POST /risk-score Output:")
    print(json.dumps(score_res.model_dump(), indent=2))

    assert health_res.status == "ok"
    assert score_res.risk_level in ["Low", "Medium", "High"]
    print("\n✅ FASTAPI RISK SCORING ENDPOINTS VERIFIED SUCCESSFULLY!")
    print("=" * 75 + "\n")

if __name__ == '__main__':
    test_api_direct()
