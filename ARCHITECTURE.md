# SheildHer — Full System Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SHEILDHER SYSTEM ARCHITECTURE                       │
│                                                                             │
│   ┌─────────────────────┐         ┌──────────────────────────────────────┐  │
│   │  ANDROID APP (Kotlin)│         │         BACKEND LAYER                │  │
│   │                     │         │                                      │  │
│   │  ┌───────────────┐  │  REST   │  ┌────────────────────────────────┐  │  │
│   │  │ScreamDetector │──┼─────────┼─▶│  Node.js + Express  (port 4000)│  │  │
│   │  │ TFLite MFCC   │  │  JWT    │  │  + Socket.IO WebSocket         │  │  │
│   │  └───────┬───────┘  │  Auth   │  │                                │  │  │
│   │          │          │         │  │  Routes:                       │  │  │
│   │  ┌───────▼───────┐  │         │  │  POST /api/auth/login          │  │  │
│   │  │ShakeDetector  │  │  WS     │  │  POST /api/sos                 │  │  │
│   │  │ Accel Jerk    │  │◀────────┼──│  GET  /api/sos/:userId         │  │  │
│   │  └───────┬───────┘  │  Live   │  │  POST /api/location/update     │  │  │
│   │          │          │  Loc    │  │  POST /api/detection/log       │  │  │
│   │  ┌───────▼───────┐  │         │  │  GET  /api/contacts            │  │  │
│   │  │MotionAnomaly  │  │         │  └───────────────┬────────────────┘  │  │
│   │  │ TFLite 6-axis │  │         │                  │                   │  │
│   │  └───────┬───────┘  │         │  ┌───────────────▼────────────────┐  │  │
│   │          │          │         │  │  Flask + Python  (port 5000)   │  │  │
│   │  ┌───────▼───────┐  │         │  │                                │  │  │
│   │  │DistressFusion │  │         │  │  GET  /api/risk-score          │  │  │
│   │  │    Engine     │  │         │  │  POST /api/risk-score/batch    │  │  │
│   │  └───────┬───────┘  │         │  │  POST /api/detect              │  │  │
│   │          │          │         │  └───────────────┬────────────────┘  │  │
│   │  ┌───────▼───────┐  │         └──────────────────┼───────────────────┘  │
│   │  │SosTriggerSvc  │  │                            │                      │
│   │  │ ForegroundSvc │  │                            ▼                      │
│   │  └───────┬───────┘  │         ┌──────────────────────────────────────┐  │
│   │          │          │         │  FIREBASE (Google Cloud)             │  │
│   │  ┌───────▼───────┐  │  FCM    │                                      │  │
│   │  │  AutoCall     │  │◀────────┼──  Firestore: live_locations         │  │
│   │  │  AutoSMS      │  │         │              sos_events              │  │
│   │  │  SirenPlayer  │  │         │              fusion_logs             │  │
│   │  │  LiveLocBcast │  │──write─▶│              verified_helpers        │  │
│   │  └───────────────┘  │         │  Auth: Firebase Auth                │  │
│   │                     │         │  Storage: audio evidence files      │  │
│   │  Local Room DB:     │         │  FCM: push notifications            │  │
│   │  sos_events         │         └──────────────────────────────────────┘  │
│   │  detection_logs     │                                                    │
│   │  (WorkManager sync) │         ┌──────────────────────────────────────┐  │
│   └─────────────────────┘         │    PWA  (React + Vite, port 5173)   │  │
│                                   │                                      │  │
│   ┌─────────────────────┐         │  Pages:                             │  │
│   │  PWA / Browser      │◀──WS────┤  • Home (Distress Fusion Widget)   │  │
│   │  SheildHer PWA      │  events │  • Contacts CRUD                   │  │
│   │  web/index.html     │──REST──▶│  • SOS History                     │  │
│   │  web/app.js         │         │  • Live Map (Leaflet + risk heat)   │  │
│   │  AudioEngine TFJS   │         │  • Profile + Settings              │  │
│   └─────────────────────┘         └──────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Emergency Workflow — Sequence Diagram

```
User Screams / Shakes / Presses SOS
          │
          ▼
[Android] ScreamDetector / ShakeDetector / MotionAnomalyModel
          │  prob score → DistressFusionEngine
          ▼
[DistressFusionEngine] evaluateFusionRules()
  ├─ Below threshold → log to Room DB, no action
  └─ Threshold exceeded
          │
          ▼
[SosTriggerService] ACTION_TRIGGER_SOS
          │
          ├─▶ [CancelCountdownDialog] shown over lock screen (7-second countdown)
          │        │
          │   User presses CANCEL?
          │        ├─ YES → ACTION_CANCEL_SOS, reset all, log cancelled
          │        └─ NO  (countdown expires)
          │
          ├─▶ AudioEvidenceRecorder.startRecording()   ──save to /files/audio_evidence/
          ├─▶ SirenPlayer.start()                       ──alarm tone + vibration
          ├─▶ LocationProvider.getCurrentLocation()
          │        │
          │        ▼
          ├─▶ AutoSmsManager.sendSosMessages(lat, lng) ──SMS all 3 contacts + retry
          ├─▶ AutoCallManager.startCalls()              ──call contacts sequentially, then 112
          ├─▶ LiveLocationBroadcaster.startSosEvent()  ──Firestore sos_events + live_locations
          ├─▶ LocationProvider.startContinuousUpdates() ──GPS every 5 seconds
          └─▶ BackendSyncWorker upload (WorkManager)   ──REST API when network available

          While SOS active:
          ├─▶ Live GPS → Firestore live_locations (every 5s)
          ├─▶ Firebase FCM → emergency contacts' devices
          └─▶ Socket.IO WebSocket → PWA dashboard (real-time map update)

          SOS ends (cancelled / resolved):
          ├─▶ AudioEvidenceRecorder.stopRecording()
          ├─▶ SirenPlayer.stop()
          ├─▶ LocationProvider.stopContinuousUpdates()
          └─▶ LiveLocationBroadcaster.stopSosEvent()   ──mark Firestore RESOLVED
```

---

## Android Project Structure

```
app/src/main/
├── AndroidManifest.xml
├── assets/
│   ├── scream_model.tflite        ← TFLite scream/distress classifier
│   └── motion_model.tflite        ← TFLite 6-axis motion anomaly model
├── java/com/sheildher/
│   ├── SheildHerApp.kt            ← Application, Firebase init, singleton engines
│   │
│   ├── data/
│   │   ├── EmergencyContact.kt    ← data class
│   │   ├── UserProfile.kt         ← data class
│   │   ├── SosEvent.kt            ← data class (legacy Firestore model)
│   │   ├── SheildHerDatabase.kt   ← Room DB singleton + DAOs + Entities
│   │   └── PreferencesRepo.kt     ← SharedPreferences wrapper (contacts, profile)
│   │
│   ├── detection/
│   │   ├── ScreamDetector.kt      ← AudioRecord + TFLite MFCC classifier
│   │   ├── ShakeDetector.kt       ← Accelerometer jerk-spike filter
│   │   ├── MotionAnomalyModel.kt  ← TFLite 6-axis accelerometer+gyro model
│   │   └── DistressFusionEngine.kt← N-of-M weighted decision engine → SosTriggerService
│   │
│   ├── location/
│   │   ├── LocationProvider.kt    ← FusedLocation + fallback
│   │   ├── LiveLocationBroadcaster.kt ← Firestore real-time GPS sync
│   │   └── RouteDeviationDetector.kt  ← Haversine polyline deviation checker
│   │
│   ├── sos/
│   │   ├── SosTriggerService.kt   ← Foreground service, parallel dispatch pipeline
│   │   ├── CancelCountdownDialog.kt ← Full-screen 7-second cancel window
│   │   ├── AutoCallManager.kt     ← Sequential call chain (contacts + 112)
│   │   ├── AutoSmsManager.kt      ← SMS with retry to all contacts
│   │   ├── SirenPlayer.kt         ← ToneGenerator alarm + vibration
│   │   ├── BootReceiver.kt        ← Auto-restart after reboot
│   │   └── VolumeKeyAccessibilityService.kt ← Triple-press SOS trigger
│   │
│   ├── helpers/
│   │   ├── AudioEvidenceRecorder.kt ← MediaRecorder evidence capture
│   │   ├── GeoQueryManager.kt     ← Geofence query for nearby helpers
│   │   ├── HelperNotifier.kt      ← FCM push to verified helpers
│   │   └── VerifiedHelperModel.kt ← data class for verified volunteers
│   │
│   ├── sync/
│   │   └── BackendSyncWorker.kt   ← WorkManager periodic offline→REST sync
│   │
│   ├── ui/
│   │   ├── SplashActivity.kt      ← Permissions, service arm, navigation
│   │   ├── HomeActivity.kt        ← Dashboard, starts all detectors
│   │   ├── SosButtonFragment.kt   ← Large SOS button fragment
│   │   ├── ContactsSetupActivity.kt
│   │   ├── AlertHistoryActivity.kt ← Room-backed history list
│   │   ├── VerifiedHelperSetupActivity.kt
│   │   └── RiskHeatmapFragment.kt ← Google Maps + Flask risk overlay
│   │
│   ├── riskmap/
│   │   └── RiskScoreApiClient.kt  ← OkHttp client → Flask /api/risk-score
│   │
│   └── utils/
│       ├── Constants.kt           ← All magic values in one place
│       └── PermissionUtils.kt     ← Runtime permission helpers
│
└── res/
    ├── layout/
    │   ├── dialog_cancel_countdown.xml
    │   └── ...
    ├── values/strings.xml
    └── xml/accessibility_service_config.xml
```

---

## Backend Project Structure

```
backend-node/
├── server.js               ← Express + Socket.IO entry point
├── package.json
├── .env.example
├── middleware/
│   └── auth.js             ← JWT verifyToken middleware
├── models/
│   ├── User.js             ← Mongoose schema (phone, FCM token, AI sensitivity)
│   ├── Contact.js          ← Emergency contact
│   ├── SosEvent.js         ← SOS event with reason, coords, status
│   ├── Location.js         ← Live location (upserted per user)
│   └── DetectionLog.js     ← AI inference log (false-positive analysis)
└── routes/
    ├── authRoutes.js       ← POST /register, POST /login, GET /me
    ├── sosRoutes.js        ← POST /sos, GET /:userId, PATCH /:id/cancel
    ├── contactRoutes.js    ← GET, POST, DELETE /contacts
    ├── userRoutes.js       ← GET /:id, PATCH /:id
    ├── locationRoutes.js   ← POST /update, GET /:userId, DELETE /
    └── detectionRoutes.js  ← POST /log, GET /logs, GET /stats

backend-flask/
├── app.py                  ← Flask entry point
├── requirements.txt
├── models/
│   └── risk_model.pkl      ← (replace stub with trained XGBoost model)
└── routes/
    ├── risk_score.py       ← GET /risk-score, POST /risk-score/batch
    └── detection.py        ← POST /detect (server-side fusion validation)
```

---

## Database Schema (MongoDB)

### users
| Field          | Type    | Notes                              |
|----------------|---------|------------------------------------|
| _id            | ObjectId| Primary key                        |
| phone          | String  | Unique, indexed                    |
| name           | String  |                                    |
| email          | String  |                                    |
| passwordHash   | String  | bcrypt, excluded from queries      |
| bloodGroup     | String  |                                    |
| fcmToken       | String  | Firebase Cloud Messaging device id |
| aiSensitivity  | Number  | 0.1–0.9, default 0.3               |
| preferences    | Object  |                                    |
| createdAt      | Date    |                                    |

### sos_events
| Field           | Type    | Notes                              |
|-----------------|---------|------------------------------------|
| _id             | ObjectId|                                    |
| userId          | String  | Indexed                            |
| reason          | String  | shake/scream/motion/manual/...     |
| status          | String  | pending/dispatched/cancelled/resolved |
| lat, lng        | Number  |                                    |
| audioUrl        | String  | Firebase Storage URL               |
| contactNotified | Boolean |                                    |
| createdAt       | Date    |                                    |

### contacts
| Field    | Type    | Notes     |
|----------|---------|-----------|
| userId   | String  | Indexed   |
| name     | String  |           |
| phone    | String  |           |
| priority | Number  | 1, 2, 3   |

### live_locations
| Field     | Type   | Notes                  |
|-----------|--------|------------------------|
| userId    | String | Unique index — upserted|
| lat, lng  | Number |                        |
| accuracy  | Number |                        |
| eventId   | String | Active SOS event id    |
| updatedAt | Date   |                        |

### detection_logs
| Field          | Type    | Notes                      |
|----------------|---------|----------------------------|
| userId         | String  | Indexed                    |
| source         | String  | scream/motion/shake/...    |
| screamScore    | Number  | 0.0–1.0                    |
| motionScore    | Number  |                            |
| shakeScore     | Number  |                            |
| weightedScore  | Number  |                            |
| triggered      | Boolean |                            |
| decisionReason | String  |                            |
| timestampMs    | Number  |                            |

---

## Android Permissions

```xml
<!-- Audio -->
<uses-permission android:name="android.permission.RECORD_AUDIO" />

<!-- Location -->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />

<!-- Communication -->
<uses-permission android:name="android.permission.CALL_PHONE" />
<uses-permission android:name="android.permission.SEND_SMS" />

<!-- Hardware -->
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.FLASHLIGHT" />
<uses-permission android:name="android.permission.VIBRATE" />

<!-- Background execution -->
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

<!-- Network -->
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

---

## False Alarm Reduction Strategies

1. **N-of-M voting** — Smoother requires 3-of-5 positive frames before alerting (PWA) or fusion threshold (Android).
2. **Silence gate** — ScreamDetector skips TFLite inference entirely when RMS energy < 0.015 (quiet room, pocket).
3. **5-second decay window** — Old signals decay if not refreshed; prevents stale score accumulation.
4. **Dual-sensor confirmation** — Medium-confidence alert requires two independent sensors above 0.60.
5. **Battery-conscious duty cycle** — When screen is off, ScreamDetector runs 2s on / 3s off cycle.
6. **7-second cancel window** — User has 7 seconds to cancel any auto-triggered SOS before dispatching.
7. **15-second SOS cooldown** — After an alert clears, AlertSmoother enforces a 15-second cooldown.
8. **False-positive logging** — Every fusion decision is logged to Firestore + local Room DB for model improvement.
9. **Configurable AI sensitivity** — `aiSensitivity` (0.1–0.9) stored per user; lower = fewer false alarms.
10. **Route deviation requires user silence** — Route deviation auto-SOS only fires after 30 seconds of no user acknowledgment.

---

## API Documentation

### Node.js (port 4000)

| Method | Endpoint                     | Auth | Description                     |
|--------|------------------------------|------|---------------------------------|
| POST   | /api/auth/register           | ─    | Create account                  |
| POST   | /api/auth/login              | ─    | Login → returns JWT             |
| GET    | /api/auth/me                 | JWT  | Current user profile            |
| POST   | /api/sos                     | JWT  | Dispatch SOS + FCM + WebSocket  |
| GET    | /api/sos/:userId             | JWT  | SOS history                     |
| PATCH  | /api/sos/:eventId/cancel     | JWT  | Cancel active event             |
| GET    | /api/contacts                | JWT  | List contacts                   |
| POST   | /api/contacts                | JWT  | Add contact                     |
| DELETE | /api/contacts/:id            | JWT  | Remove contact                  |
| GET    | /api/users/:id               | JWT  | User profile                    |
| PATCH  | /api/users/:id               | JWT  | Update FCM token / preferences  |
| POST   | /api/location/update         | JWT  | Push live GPS                   |
| GET    | /api/location/:userId        | JWT  | Get live location               |
| DELETE | /api/location                | JWT  | Clear live location             |
| POST   | /api/detection/log           | JWT  | Upload AI inference logs        |
| GET    | /api/detection/logs          | JWT  | AI log history                  |
| GET    | /api/detection/stats         | JWT  | False-positive statistics       |
| GET    | /health                      | ─    | Service health check            |

### Flask (port 5000)

| Method | Endpoint                | Description                         |
|--------|-------------------------|-------------------------------------|
| GET    | /api/risk-score         | Single-point crime risk score       |
| POST   | /api/risk-score/batch   | Batch risk scores for heatmap       |
| POST   | /api/detect             | Server-side fusion score validation |
| GET    | /health                 | Health check                        |

---

## Deployment Guide

### Prerequisites
- Node.js 20+, Python 3.11+, MongoDB 7.0+
- Firebase project with Auth + Firestore + Storage + FCM enabled
- Google `google-services.json` placed in `app/` directory

### Local Development

```bash
# 1. Clone and set up environment
cp .env.example .env
# Edit .env: MONGODB_URI, JWT_SECRET, CORS_ORIGIN, FIREBASE_SERVICE_ACCOUNT

# 2. Install and start Node.js backend
cd backend-node
npm install
npm run dev       # http://localhost:4000

# 3. Install and start Flask backend
cd backend-flask
pip install -r requirements.txt
python app.py     # http://localhost:5000

# 4. Start PWA dev server
cd frontend
npm install
npm run dev       # http://localhost:5173 (Vite serves web/)

# 5. Build Android app
# Open app/ folder in Android Studio
# Add google-services.json to app/
# Run on device or emulator (API 26+)
```

### Production Deployment

```bash
# Backend-Node: Deploy to Railway / Render / EC2
# Set environment variables:
#   MONGODB_URI=mongodb+srv://...
#   JWT_SECRET=<64-char random string>
#   CORS_ORIGIN=https://your-pwa-domain.com
#   GOOGLE_APPLICATION_CREDENTIALS=/path/to/firebase-service-account.json
#   NODE_ENV=production

# Backend-Flask: Deploy to Railway / Heroku / GCP Cloud Run
# Ensure numpy, scikit-learn, pandas are installed via requirements.txt

# PWA: Deploy static build to Vercel / Netlify / Firebase Hosting
cd frontend
npm run build     # outputs to dist/
# or
cd web
# Deploy web/ folder directly to Firebase Hosting

# Android APK/AAB:
# Build → Generate Signed Bundle/APK
# Sign with keystore
# Upload to Google Play Store
```

### Environment Variables

| Variable                       | Service      | Description                      |
|--------------------------------|--------------|----------------------------------|
| MONGODB_URI                    | Node         | MongoDB connection string        |
| JWT_SECRET                     | Node         | ≥64 chars random secret          |
| CORS_ORIGIN                    | Node         | Allowed PWA origin               |
| PORT                           | Node/Flask   | Port override                    |
| GOOGLE_APPLICATION_CREDENTIALS | Node         | Firebase service account JSON    |
| VITE_FLASK_API                 | PWA          | Node backend base URL            |
| VITE_FLASK_ML_API              | PWA          | Flask backend base URL           |

---

## Performance & Battery Optimisations

| Technique                     | Component         | Impact                           |
|-------------------------------|-------------------|----------------------------------|
| Silence gate (RMS < 0.015)    | ScreamDetector    | Skip TFLite when quiet — ~60% CPU reduction |
| 2s on / 3s off duty cycle     | ScreamDetector    | Screen-off battery saving        |
| ShakeDetector cascade         | MotionAnomalyModel| TFLite only runs after shake filter fires |
| SENSOR_DELAY_GAME → UI        | MotionAnomalyModel| Reduced sensor polling when idle |
| Wake Lock + guard notification| Persistence.js    | Android keeps renderer alive     |
| WorkManager periodic sync     | BackendSyncWorker | Batches uploads, no polling loop |
| Zero-copy AudioWorklet transfer | AudioCapture   | Eliminates 32k float copy per frame |
| TFLite GPU delegate           | All models        | 3–5x faster inference            |
| WebGL backend (TFJS)          | inferenceWorker   | GPU-accelerated mel-spectrogram  |
