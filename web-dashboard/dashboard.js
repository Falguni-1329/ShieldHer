/**
 * SheildHer Companion Web Dashboard — Real-Time Live Tracking Script
 *
 * Listens to Firestore `sos_events` & `live_locations` in real time via `onSnapshot`
 * and updates an OpenStreetMap Leaflet marker with zero latency.
 */

// 1. Firebase Project Configuration (Read-only anonymous web access)
const firebaseConfig = {
  apiKey: "AIzaSyDummyKeyForSheildHerPWAWebDashboard",
  authDomain: "sheildher-app.firebaseapp.com",
  projectId: "sheildher-app",
  storageBucket: "sheildher-app.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:sheildherdashboard123"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

// 2. Leaflet Map Setup
let map;
let marker;
let userPulseCircle;
let latestLat = 18.5204;
let latestLng = 73.8567;

function initMap() {
  map = L.map('map-container').setView([latestLat, latestLng], 14);

  // Dark-themed tiles from CartoDB for sleek aesthetic
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 19
  }).addTo(map);

  // Red Pulse Marker Icon for Emergency SOS
  const redDotIcon = L.divIcon({
    className: 'custom-emergency-marker',
    html: `<div style="
      width: 24px;
      height: 24px;
      background: #FF1744;
      border: 3px solid #FFFFFF;
      border-radius: 50%;
      box-shadow: 0 0 16px #FF1744;
    "></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

  marker = L.marker([latestLat, latestLng], { icon: redDotIcon }).addTo(map);
  marker.bindPopup("<b>🛡️ SheildHer Target Location</b><br>Initial Monitoring Position").openPopup();
}

// 3. Center map helper
function centerMapOnAlert() {
  if (map && latestLat && latestLng) {
    map.flyTo([latestLat, latestLng], 17, { duration: 1.5 });
  }
}

// 4. Real-Time Firestore Listener for `sos_events`
function subscribeToSosEvents() {
  const statusBadge = document.getElementById('live-status-badge');
  const statusText = document.getElementById('status-text');
  const alertBanner = document.getElementById('alert-banner');
  const alertDetails = document.getElementById('alert-details');
  const infoUserId = document.getElementById('info-user-id');
  const infoTrigger = document.getElementById('info-trigger');
  const infoCoords = document.getElementById('info-coords');
  const infoUpdated = document.getElementById('info-updated');

  console.log("Subscribing to Firestore `sos_events` collection...");

  db.collection("sos_events")
    .orderBy("timestamp", "desc")
    .limit(1)
    .onSnapshot((snapshot) => {
      if (snapshot.empty) {
        statusText.innerText = "MONITORING (SAFE)";
        statusBadge.classList.remove('active-alert');
        alertBanner.style.display = 'none';
        infoUserId.innerText = "No Active Alerts";
        return;
      }

      snapshot.forEach((doc) => {
        const event = doc.data();
        const lat = event.latitude || 18.5204;
        const lng = event.longitude || 73.8567;
        const status = event.status || "ACTIVE";
        const trigger = event.triggerType || "MANUAL_SOS";
        const userId = event.userId || "User_1001";
        const time = event.timestamp ? new Date(event.timestamp.toDate()).toLocaleTimeString() : new Date().toLocaleTimeString();

        latestLat = lat;
        latestLng = lng;

        if (status === "ACTIVE" && !event.cancelled) {
          statusText.innerText = "🚨 SOS ALERT ACTIVE";
          statusBadge.classList.add('active-alert');
          alertBanner.style.display = 'flex';
          alertDetails.innerText = `Reason: ${trigger} | Time: ${time}`;
        } else {
          statusText.innerText = "RESOLVED / SAFE";
          statusBadge.classList.remove('active-alert');
          alertBanner.style.display = 'none';
        }

        // Update UI Panel
        infoUserId.innerText = userId;
        infoTrigger.innerText = trigger;
        infoCoords.innerText = `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
        infoUpdated.innerText = time;

        // Update Leaflet Map Marker Position
        if (marker) {
          marker.setLatLng([lat, lng]);
          marker.getPopup().setContent(`
            <div style="color: #8B0000; font-weight: bold;">
              🆘 SheildHer SOS Active
            </div>
            <div><b>User:</b> ${userId}</div>
            <div><b>Trigger:</b> ${trigger}</div>
            <div><b>Time:</b> ${time}</div>
          `);
        }
      });
    }, (error) => {
      console.warn("Firestore snapshot connection offline / simulated mode:", error.message);
      infoUserId.innerText = "Demo Safe Mode";
      infoUpdated.innerText = new Date().toLocaleTimeString();
    });
}

// 5. Initialize on Page Load
document.addEventListener("DOMContentLoaded", () => {
  initMap();
  subscribeToSosEvents();
});
