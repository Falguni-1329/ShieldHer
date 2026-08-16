# SheildHer Database Module

This directory manages database connections, collections, and initialization scripts for the SheildHer platform.

## Local MongoDB Configuration
- **Connection URI**: `mongodb://localhost:27017/sheildher`
- **ORM / Driver**: Mongoose 8.x
- **Database Name**: `sheildher`

## Main Collections

1. **`users`**: User registration profiles, phone numbers, and emergency preferences.
2. **`contacts`**: Emergency contacts linked to users for SMS / SOS call notifications.
3. **`sos_events`**: Live emergency SOS alert records, GPS coordinates, trigger timestamps, and dispatch status.
4. **`risk_logs`**: Historical risk predictions and hotspot analytics logs.

## Scripts

- **Seed Database**:
  ```bash
  node database/seed.js
  ```
- **Test Database Connection**:
  ```bash
  node database/connect.js
  ```
