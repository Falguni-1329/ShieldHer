/**
 * Scream Detection — orchestration module.
 * Wires audio-capture → feature-extract → predict → alert.
 * Import startScreamDetection() from here; it replaces the old single-file impl.
 */
import { startCapture }           from "./audio-capture.js";
import { runPrediction, loadModel, resetVoter } from "./predict.js";
import { startPersistence, requestNotificationPermission } from "./persistence.js";

let _stopCapture      = null;
let _stopPersistence  = null;

/**
 * startScreamDetection(onScreamDetected: (prob: number) => void)
 *   → Promise<stop: () => void>
 *
 * onScreamDetected fires only when the N-of-M voter confirms a scream
 * (not on every positive frame — eliminates false-positives).
 */
export async function startScreamDetection(onScreamDetected) {
  // Ensure model is warm before first frame arrives.
  await loadModel();

  await requestNotificationPermission();
  _stopPersistence = await startPersistence();

  _stopCapture = await startCapture(async (pcm) => {
    const { screamProb, alert } = await runPrediction(pcm);
    if (alert) onScreamDetected(screamProb);
  });

  return async function stop() {
    _stopCapture?.();
    await _stopPersistence?.();
    resetVoter();
    _stopCapture = _stopPersistence = null;
  };
}

// Re-export loadModel for pre-warming from the app shell.
export { loadModel } from "./predict.js";
