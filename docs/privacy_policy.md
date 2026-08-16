# SheildHer — Privacy Policy

_Last updated: [insert date]_

## 1. Data We Collect
- **Microphone audio**: processed on-device for scream/distress detection. Raw audio is NOT transmitted unless an SOS is actively triggered, in which case a recording is saved as evidence.
- **Location (GPS)**: collected continuously in the background only while the app is active or during an SOS event, to enable auto-alert and live tracking by trusted contacts.
- **Contacts**: up to 3 emergency contact numbers, stored locally on-device (SharedPreferences), not uploaded to any server.
- **Sensor data** (accelerometer/gyroscope): processed on-device for shake and motion-anomaly detection; not stored or transmitted.

## 2. How Data Is Used
- Audio classification results (scream/non-scream) are computed on-device via TensorFlow Lite; only the classification outcome — not raw audio — triggers an alert.
- During an active SOS, live location is shared with: (a) the user's saved emergency contacts via SMS, and (b) nearby verified helpers via the app's helper network.
- Audio evidence recorded during SOS is uploaded to Firebase Storage, accessible only to the user and their emergency contacts.

## 3. Data Retention
- SOS event records (location, timestamp, trigger type) are retained in Firestore for the user's alert history.
- Audio evidence is retained until manually deleted by the user or per configured retention policy.

## 4. Data Sharing
- No data is sold or shared with third parties for advertising.
- Crime hotspot predictions use aggregated public datasets (NCRB, Kaggle) — no personal user data is used in that model.

## 5. User Controls
- Users can delete their account and associated data at any time (Settings → Delete Account).
- Location and microphone permissions can be revoked via device settings; note this will disable automatic detection features.

## 6. Academic Project Disclaimer
SheildHer is a final-year academic project prototype. This policy describes intended data handling for demonstration purposes and has not undergone formal legal review for production deployment.
