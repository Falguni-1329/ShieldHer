/**
 * Shake Detection (briefing module #2)
 * Android: accelerometer threshold via SensorManager.
 * PWA equivalent: DeviceMotionEvent (requires HTTPS + user permission on iOS 13+).
 * Note: iOS Safari requires DeviceMotionEvent.requestPermission() from a user gesture.
 */
const SHAKE_THRESHOLD = 15; // m/s^2 delta, tune empirically
const SHAKE_COUNT_REQUIRED = 4; // "3-5 times" per briefing
const SHAKE_WINDOW_MS = 3000;

export function startShakeDetection(onShakeDetected) {
  let shakeCount = 0;
  let windowStart = Date.now();
  let last = { x: 0, y: 0, z: 0 };

  function handleMotion(event) {
    const { x, y, z } = event.accelerationIncludingGravity || {};
    if (x == null) return;
    const delta = Math.abs(x - last.x) + Math.abs(y - last.y) + Math.abs(z - last.z);
    last = { x, y, z };

    if (delta > SHAKE_THRESHOLD) {
      const now = Date.now();
      if (now - windowStart > SHAKE_WINDOW_MS) {
        shakeCount = 0;
        windowStart = now;
      }
      shakeCount += 1;
      if (shakeCount >= SHAKE_COUNT_REQUIRED) {
        shakeCount = 0;
        onShakeDetected();
      }
    }
  }

  window.addEventListener("devicemotion", handleMotion);
  return () => window.removeEventListener("devicemotion", handleMotion);
}

export async function requestMotionPermission() {
  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    return DeviceMotionEvent.requestPermission(); // "granted" | "denied"
  }
  return "granted"; // Android Chrome doesn't require explicit permission
}
