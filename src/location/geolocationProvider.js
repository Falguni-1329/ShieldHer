/**
 * GPS provider — Android used Google Fused Location Provider.
 * PWA equivalent: navigator.geolocation (watchPosition for continuous updates).
 * Falls back to last-known cached position if a fresh fix can't be obtained
 * (briefing module #8: battery <10% during SOS -> send last known location).
 */
let watchId = null;

export function watchPosition(onUpdate, onError) {
  if (!("geolocation" in navigator)) {
    onError?.(new Error("Geolocation not supported"));
    return () => {};
  }
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: Date.now() };
      localStorage.setItem("sheildher:lastKnownLocation", JSON.stringify(coords));
      onUpdate(coords);
    },
    (err) => onError?.(err),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
  );
  return () => navigator.geolocation.clearWatch(watchId);
}

export function getLastKnownLocation() {
  const raw = localStorage.getItem("sheildher:lastKnownLocation");
  return raw ? JSON.parse(raw) : null;
}
