// main.js
// Entry point that wires: mic capture -> Web Worker (spectrogram + inference) -> smoothing -> UI

import { AudioCapture } from './audioCapture.js';
import { AlertSmoother } from './alertSmoother.js';

const MODEL_URL = '/models/tfjs_model/model.json'; // from tfjs.converters.save_keras_model()
const MEL_BASIS_URL = '/models/mel_filterbank.json'; // exported once from Python, see below

const smoother = new AlertSmoother({
  triggerThreshold: 0.6, // TUNE this based on your Colab threshold sweep (Step 9)
  releaseThreshold: 0.4,
  voteWindow: 5,
  votesNeeded: 3,
  cooldownMs: 15000,
});

let worker = null;
let audioCapture = null;
let workerReady = false;

function onDetectionEvent({ alert, justTriggered, justEnded }) {
  if (justTriggered) {
    console.warn('[ShieldHer] ALERT TRIGGERED');
    // TODO: fire your actual alert flow here (notify contacts, sound, vibration, etc.)
    document.dispatchEvent(new CustomEvent('shieldher:alert-start'));
  }
  if (justEnded) {
    console.info('[ShieldHer] Alert cleared');
    document.dispatchEvent(new CustomEvent('shieldher:alert-end'));
  }
}

async function startMonitoring() {
  worker = new Worker(new URL('./inferenceWorker.js', import.meta.url), { type: 'module' });

  worker.onmessage = (event) => {
    const { type, prob } = event.data;

    if (type === 'ready') {
      workerReady = true;
      console.log('[ShieldHer] Model loaded and warmed up');
    }

    if (type === 'result') {
      const result = smoother.update(prob);
      onDetectionEvent(result);
      // Optional: expose live probability for a debug UI
      document.dispatchEvent(
        new CustomEvent('shieldher:probability', { detail: { prob, ...result } })
      );
    }

    if (type === 'error') {
      console.error('[ShieldHer] Inference error:', event.data.message);
    }
  };

  worker.postMessage({
    type: 'init',
    payload: { modelUrl: MODEL_URL, melBasisUrl: MEL_BASIS_URL },
  });

  // Wait for the model to finish loading before starting mic capture
  await new Promise((resolve) => {
    const check = setInterval(() => {
      if (workerReady) {
        clearInterval(check);
        resolve();
      }
    }, 100);
  });

  audioCapture = new AudioCapture((audioWindow) => {
    if (!workerReady) return;
    worker.postMessage(
      {
        type: 'infer',
        payload: { audioWindow, timestamp: Date.now() },
      },
      [audioWindow.buffer] // transfer ownership, avoids copying 32000 floats every second
    );
  });

  await audioCapture.start();
  console.log('[ShieldHer] Monitoring started');
}

function stopMonitoring() {
  if (audioCapture) audioCapture.stop();
  if (worker) worker.terminate();
  smoother.reset();
  workerReady = false;
  console.log('[ShieldHer] Monitoring stopped');
}

// Expose to your app's UI (e.g. a start/stop toggle button)
window.ShieldHer = { startMonitoring, stopMonitoring };