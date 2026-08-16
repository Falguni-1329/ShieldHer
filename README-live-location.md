# SheildHer Live Location Sharing Architecture & Guide

This document outlines the architecture, data models, security rules, and testing workflow for the **Live Location Sharing & Google Maps Platform Integration** in SheildHer.

---

## 1. System Architecture & Data Model

To optimize write throughput, battery efficiency, and data costs, location tracking uses a hybrid architecture:

### 🔴 Firebase Realtime Database (Hot Path — Live GPS Ticks)
- **Path**: `/liveLocations/{sessionId}`
- **Frequency**: Every 5–10s when moving (throttled when stationary).
- **Structure**:
```json
{
  "ownerId": "usr_98765",
  "isActive": true,
  "lastUpdated": 1721838600000,
  "location": {
    "lat": 28.6139,
    "lng": 77.2090,
    "accuracy": 4.5,
    "heading": 180.0,
    "speed": 1.2,
    "timestamp": 1721838600000
  }
}
```

### 🔵 Firestore (Session Metadata & Recipient Permissions)
- **Collection**: `shareSessions/{sessionId}`
- **Structure**:
```json
{
  "ownerId": "usr_98765",
  "status": "active",
  "createdAt": "2026-07-24T19:55:00Z",
  "expiresAt": "2026-07-24T20:55:00Z",
  "viewerIds": ["family_1", "police_112", "volunteers_near"],
  "safeZone": {
    "lat": 28.6139,
    "lng": 77.2090,
    "radiusMeters": 500,
    "label": "Home Radius"
  }
}
```

---

## 2. Reverse Geocoding & Distance Engine

1. **Reverse Geocoding**:
   - Web application uses OpenStreetMap Nominatim / Google Geocoding API (`https://maps.googleapis.com/maps/api/geocode/json`).
   - Requests are throttled and cached when movement is less than **25 meters** to reduce unnecessary network calls.
2. **Haversine Distance Formula**:
   - Calculates exact client-side distance (in kilometers) to nearest hospitals and registered SheildHer volunteers without extra API cost.
   - Formula:
     $$d = 2R \cdot \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$

---

## 3. Firebase Security Rules (`database.rules.json`)

Security rules enforce that:
- Only the session owner (`auth.uid === ownerId`) can write location ticks.
- Only authorized viewers (`viewerIds`) or the owner can read location streams.
- Invalid coordinates or spoofed future timestamps are rejected.

---

## 4. Testing Procedure

### Local Web Testing
1. Run the local PWA server:
   ```bash
   python -m http.server 8080 --directory web
   ```
2. Open `http://localhost:8080/` in Chrome or Edge.
3. Navigate to **Track Me** or **Full-Screen Live GPS Map**.
4. Allow Location Permissions when prompted.
5. Verify:
   - Real-time `watchPosition` console ticks: `[LIVE GPS WATCH TICK] Lat: ..., Lng: ..., Timestamp: ...`
   - Reverse-geocoded place name replaces coordinates in the top card.
   - **Locate Me** button flies smoothly to live position.
   - **Nearest Hospital** and **Nearest Volunteer** distance cards display computed `km` values.
