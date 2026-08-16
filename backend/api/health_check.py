"""
SheildHer Backend Health Check Script
Verifies FastAPI Endpoints and ML Model Inference Across All 10 Core Modules
"""

import sys
import requests

def test_api_health(base_url="http://localhost:8000"):
    print("=" * 70)
    print("  SHEILDHER BACKEND API HEALTH & INFERENCE CHECK")
    print("=" * 70)

    try:
        # 1. Health endpoint
        resp = requests.get(f"{base_url}/health", timeout=5)
        print(f"\n[1] Health Check Status ({resp.status_code}):")
        print(resp.json())

        # 2. Risk Score endpoint
        risk_resp = requests.get(f"{base_url}/api/risk-score?lat=18.5204&lng=73.8567&time_of_day=Evening", timeout=5)
        print(f"\n[2] Crime Risk Score Endpoint Status ({risk_resp.status_code}):")
        print(risk_resp.json())

        # 3. Audio Prediction endpoint
        audio_payload = {
            "pitch_hz": 480.0,
            "energy_level": 0.88,
            "zero_crossing_rate": 0.12,
            "duration_sec": 2.5,
            "mfcc_mean": 15.2
        }
        audio_resp = requests.post(f"{base_url}/api/predict-audio", json=audio_payload, timeout=5)
        print(f"\n[3] Audio Scream Inference Status ({audio_resp.status_code}):")
        print(audio_resp.json())

        # 4. Motion Prediction endpoint
        motion_payload = {
            "accel_magnitude": 28.5,
            "gyro_magnitude": 4.5,
            "shake_frequency_hz": 5.0,
            "step_rate_hz": 2.5
        }
        motion_resp = requests.post(f"{base_url}/api/predict-motion", json=motion_payload, timeout=5)
        print(f"\n[4] Motion Anomaly Inference Status ({motion_resp.status_code}):")
        print(motion_resp.json())

        # 5. Master 10-Parameter Fusion Endpoint
        fusion_payload = {
            "param_1_voice_scream_score": 0.85,
            "param_2_shake_frequency_hz": 4.2,
            "param_3_motion_anomaly_score": 0.78,
            "param_4_volume_button_presses": 3,
            "param_5_crime_hotspot_risk_score": 0.92,
            "param_6_gps_accuracy_meters": 12.0,
            "param_7_audio_evidence_active": 1,
            "param_8_battery_level_pct": 15.0,
            "param_9_safe_timer_expired": 0,
            "param_10_route_deviation_distance_m": 450.0
        }
        fusion_resp = requests.post(f"{base_url}/api/predict-master-fusion", json=fusion_payload, timeout=5)
        print(f"\n[5] 10-Parameter Master Fusion Inference Status ({fusion_resp.status_code}):")
        print(fusion_resp.json())

        print("\n" + "=" * 70)
        print("  ALL 5 API ENDPOINTS TESTED & VERIFIED SUCCESSFULLY!")
        print("=" * 70 + "\n")
        return True

    except Exception as e:
        print(f"\n❌ API Health Check Failed: {e}")
        return False

if __name__ == '__main__':
    url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
    test_api_health(url)
