# SheildHer — System Architecture

## Overview
SheildHer follows a **Detection → Decision → Action → Prevention** pipeline across two layers: an on-device Android app (real-time detection + SOS trigger) and a Python backend (crime-risk prediction, served via API).

## Components

### 1. Android App (Kotlin)
- **Detection layer**: ShakeDetector, ScreamDetector (TFLite), MotionAnomalyModel run continuously via foreground service/sensors.
- **Fusion layer**: DistressFusionEngine combines all signals into one risk score to reduce false positives.
- **SOS layer**: SosTriggerService orchestrates AutoCallManager, AutoSmsManager, SirenPlayer once triggered, gated by CancelCountdownDialog.
- **Location layer**: LocationProvider (FusedLocationProviderClient) + LiveLocationBroadcaster streams to Firestore during active SOS.
- **Helper network**: GeoQueryManager finds nearby verified helpers; HelperNotifier hands off to Cloud Function for FCM push.
- **Risk map**: RiskHeatmapFragment calls backend API via RiskScoreApiClient.

### 2. Backend (Python/FastAPI)
- **risk_model/**: Ingests NCRB + Kaggle crime data, engineers features, trains DBSCAN (clustering) + XGBoost (Low/Med/High classification), serves via `/api/risk-score`.
- **audio_model/**: Trains CNN on MFCC features from scream dataset, exports to TFLite for on-device inference (not served via API — too latency-sensitive).
- **api/**: FastAPI app exposing `/api/risk-score` and `/api/health`.

### 3. Firebase (Cloud Layer)
- **Firestore**: stores `sos_events`, `active_sos_locations`, `verified_helpers` collections in real time.
- **Cloud Functions**: `onSosTriggered.js` fires on new SOS event, geoqueries nearby verified helpers, sends FCM push.
- **Storage**: stores audio evidence recordings from active SOS sessions.

## Data Flow (SOS Trigger)
1. Sensor/manual signal → DistressFusionEngine → risk threshold crossed
2. CancelCountdownDialog (5–10s) → user can abort
3. SosTriggerService dispatches: AutoCallManager (contacts + 112) + AutoSmsManager (GPS link) + SirenPlayer
4. LiveLocationBroadcaster pushes location → Firestore
5. Firestore write triggers `onSosTriggered` Cloud Function → notifies nearby verified helpers via FCM

## Design Priorities
- Manual SOS trigger built first — doesn't depend on ML accuracy
- High recall over precision for all danger-detection models
- On-device inference (TFLite) for latency-sensitive detection; crime-risk model served via API (dataset too large for mobile)
- Large datasets processed in chunks, never loaded fully into memory
