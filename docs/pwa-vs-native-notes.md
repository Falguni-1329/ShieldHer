# Android → PWA: API mapping & platform limitations

| Capability | Android (original briefing) | PWA equivalent used here | Limitation |
|---|---|---|---|
| Shake detection | SensorManager (accelerometer) | `devicemotion` event | iOS 13+ requires explicit permission via user gesture |
| Scream detection | TFLite on raw mic buffer | Web Audio `AudioWorklet` + TensorFlow.js (converted model) | Slightly higher latency than native; mic access requires HTTPS |
| Panic/motion anomaly | Accelerometer + gyroscope fusion | `devicemotion` + `deviceorientation` | Same permission caveat as shake |
| Auto call | `ACTION_CALL` intent (silent) | `tel:` URI | **Requires one user tap** — browsers can't silently dial |
| Auto SMS | `SmsManager` (silent) | `sms:` URI **+ server-side relay** (Cloud Function) | Client-side SMS needs a tap; server relay (Twilio/FCM) is the reliable path |
| Background execution | Foreground Service / WorkManager / AlarmManager | Service Worker + Periodic Background Sync (where supported) | No guaranteed background execution when the PWA is fully closed on iOS |
| Push notifications | FCM (native) | FCM Web Push | Works on Android Chrome; iOS Safari Web Push needs iOS 16.4+ and the PWA installed to home screen |
| Location | Fused Location Provider | `navigator.geolocation.watchPosition` | Slightly less accurate/battery-efficient than native fused provider |
| On-device model format | `.tflite` | TensorFlow.js (`.json` + `.bin`, converted via `tensorflowjs_converter`) | Convert once in `scripts/convert_models.py` |
| Offline support | N/A (native, always installed) | Service Worker precache + `public/offline.html` | Core SOS UI works offline; risk-map data needs a prior fetch to be cached |

## Why this still meets the golden rules
- Recall > precision: fusion engine unchanged, same thresholds.
- 5–10s cancel window: unchanged (`utils/constants.js`).
- Crime-risk model stays server-side either way (dataset too large for client, PWA or native).
- If silent auto-call/SMS becomes a hard requirement, wrap this PWA in a
  **Trusted Web Activity (TWA)** — a thin native Android shell that regains
  access to `SmsManager`/`ACTION_CALL` while reusing 100% of this PWA codebase.
