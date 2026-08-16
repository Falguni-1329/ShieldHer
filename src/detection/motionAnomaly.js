/**
 * Panic Movement Detection (briefing module #3)
 * Android: accelerometer + gyroscope fused signal, anomaly classifier.
 * PWA equivalent: DeviceMotionEvent (acceleration) + DeviceOrientationEvent
 * (rotationRate), fed into a small TF.js classifier trained on
 * Dataset/Panic_Movement_Dataset_Cleaned.csv, Fall Detection, WISDM, HAR datasets.
 */
export function startMotionAnomalyDetection(onAnomalyDetected) {
  const buffer = [];
  const WINDOW_SIZE = 50; // samples

  function handleMotion(event) {
    const acc = event.accelerationIncludingGravity;
    const rot = event.rotationRate;
    if (!acc) return;
    buffer.push({ ax: acc.x, ay: acc.y, az: acc.z, alpha: rot?.alpha ?? 0, beta: rot?.beta ?? 0, gamma: rot?.gamma ?? 0 });
    if (buffer.length > WINDOW_SIZE) buffer.shift();
    if (buffer.length === WINDOW_SIZE) {
      const score = classifyWindow(buffer); // TODO: replace with real TF.js model call
      if (score > 0.8) onAnomalyDetected(score);
    }
  }

  window.addEventListener("devicemotion", handleMotion);
  return () => window.removeEventListener("devicemotion", handleMotion);
}

function classifyWindow(_window) {
  // Placeholder — swap in the trained motion_model TF.js export.
  return 0;
}
