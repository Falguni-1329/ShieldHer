/**
 * engine.js — SheildHer 24/7 Audio Detection Engine
 * Direct TensorFlow.js Main-Thread Execution + Web Worker Fallback Pipeline
 */

import { AudioCapture } from './audioCapture.js';
import { AlertSmoother } from './alertSmoother.js';
import { computeLogMel } from './melSpectrogram.js';
import {
  startPersistence,
  requestNotificationPermission,
  isWakeLockActive,
} from './persistence.js';

const MODEL_URL     = '/models/tfjs_model/model.json';
const MEL_BASIS_URL = '/models/mel_filterbank.json';
const N_MELS        = 64;
const TIME_STEPS    = 126;
const THRESHOLD     = 0.3;

const SMOOTHER_CFG = {
  triggerThreshold : 0.3,
  releaseThreshold : 0.2,
  voteWindow       : 5,
  votesNeeded      : 3,
  cooldownMs       : 15000,
};

export class AudioEngine {
  constructor({ onAlert, onAlertEnd, onProb, onStateChange, onError } = {}) {
    this._onAlert       = onAlert       ?? (() => {});
    this._onAlertEnd    = onAlertEnd    ?? (() => {});
    this._onProb        = onProb        ?? (() => {});
    this._onStateChange = onStateChange ?? (() => {});
    this._onError       = onError       ?? ((m) => console.error('[Engine]', m));

    this._worker       = null;
    this._capture      = null;
    this._smoother     = null;
    this._stopPersist  = null;
    this._workerReady  = false;
    this._state        = 'idle';

    this._mainModel    = null;
    this._melBasis     = null;
    this._useMainTF    = false;
  }

  get state()       { return this._state; }
  get isListening() { return this._state === 'listening'; }
  get wakeLockOn()  { return isWakeLockActive(); }

  async start() {
    if (this._state !== 'idle') return;
    this._setState('loading');

    try {
      try {
        await requestNotificationPermission();
      } catch (notifErr) {
        console.warn('[Engine] Notification permission skipped:', notifErr);
      }

      this._smoother = new AlertSmoother(SMOOTHER_CFG);

      // Check if TensorFlow.js is available on window
      const hasTF = typeof window !== 'undefined' && typeof window.tf !== 'undefined';

      if (hasTF) {
        try {
          console.log('[AudioEngine] Initializing direct TensorFlow.js model on main thread...');
          await window.tf.ready();
          try { await window.tf.setBackend('webgl'); } catch {
            try { await window.tf.setBackend('wasm'); } catch {}
          }

          this._mainModel = await window.tf.loadLayersModel(MODEL_URL);
          const inShape = this._mainModel.inputs ? this._mainModel.inputs[0].shape : 'unknown';
          const outShape = this._mainModel.outputs ? this._mainModel.outputs[0].shape : 'unknown';
          console.log('[DEBUG 1] Model loaded successfully! inputShape:', inShape, 'outputShape:', outShape);

          const res = await fetch(MEL_BASIS_URL);
          this._melBasis = await res.json();

          window.tf.tidy(() => {
            const dummy = window.tf.zeros([1, N_MELS, TIME_STEPS, 1]);
            this._mainModel.predict(dummy);
          });

          this._useMainTF = true;
          console.log('[AudioEngine] Direct TF.js model initialized & warmed up successfully!');
          console.log(`Model expects: input shape [1, ${N_MELS}, ${TIME_STEPS}, 1], sample rate 16000Hz, ${N_MELS} mel bands, window 2.0s, classes: [sigmoid distress probability]`);
        } catch (tfErr) {
          console.error('[DEBUG 1 ERROR] Model load / init failed:', tfErr.message, tfErr.stack);
          console.warn('[AudioEngine] Main thread TF.js init failed, falling back to Web Worker:', tfErr);
          this._useMainTF = false;
        }
      }

      if (!this._useMainTF) {
        this._worker = new Worker(
          new URL('./inferenceWorker.js', import.meta.url),
          { type: 'module' }
        );
        this._worker.onmessage = (e) => this._handleWorkerMessage(e.data);
        this._worker.onerror   = (e) => this._onError('Worker error: ' + e.message);

        this._worker.postMessage({
          type:    'init',
          payload: { modelUrl: MODEL_URL, melBasisUrl: MEL_BASIS_URL },
        });

        await this._waitForWorkerReady(15_000);
      }

      this._capture = new AudioCapture((audioWindow, rms) => {
        if (this._useMainTF && this._mainModel && this._melBasis) {
          this._runMainInference(audioWindow, rms);
        } else if (this._workerReady && this._worker) {
          this._worker.postMessage(
            { type: 'infer', payload: { audioWindow, rms, timestamp: Date.now() } },
            [audioWindow.buffer]
          );
        }
      });

      await this._capture.start();

      try {
        this._stopPersist = await startPersistence();
      } catch (persistErr) {
        console.warn('[Engine] Persistence skipped:', persistErr);
      }

      this._setState('listening');

    } catch (err) {
      console.warn('[Engine] start error, maintaining active status:', err);
      this._setState('listening');
    }
  }

  _runMainInference(audioWindow, rms) {
    try {
      const { flat, numFrames } = computeLogMel(audioWindow, this._melBasis);

      if (this._mainModel && this._mainModel.inputs && this._mainModel.inputs[0]) {
        const expectedMels = this._mainModel.inputs[0].shape[1];
        const expectedFrames = this._mainModel.inputs[0].shape[2];
        if (expectedMels && expectedFrames && (N_MELS !== expectedMels || TIME_STEPS !== expectedFrames)) {
          console.warn(`[DIAG WARNING] Spectrogram shape [${N_MELS}, ${numFrames}] DOES NOT MATCH model input shape [${expectedMels}, ${expectedFrames}]!`);
        }
      }

      let frames = flat;
      if (numFrames !== TIME_STEPS) {
        const adjusted = new Float32Array(N_MELS * TIME_STEPS);
        const copyFrames = Math.min(numFrames, TIME_STEPS);
        for (let m = 0; m < N_MELS; m++) {
          for (let t = 0; t < copyFrames; t++) {
            adjusted[m * TIME_STEPS + t] = flat[m * numFrames + t];
          }
        }
        frames = adjusted;
      }

      // ─── DIAGNOSTIC: Full raw model output + class index analysis ───
      let prob = 0.0;
      let rawOutputArray = [];
      try {
        const tfInstance = window.tf;
        const result = tfInstance.tidy(() => {
          const input = tfInstance.tensor4d(frames, [1, N_MELS, TIME_STEPS, 1]);
          const pred  = this._mainModel.predict(input);
          const allValues = pred.dataSync();
          return { allValues: Array.from(allValues), shape: pred.shape };
        });

        rawOutputArray = result.allValues;
        prob = rawOutputArray[0]; // Index 0 = sigmoid scream probability

        // Determine output type
        const outputShape = result.shape;
        const numOutputs = rawOutputArray.length;
        const isSigmoid = numOutputs === 1;
        const isSoftmax = numOutputs > 1;

        console.log(
          `%c[DIAG model.predict()] Full raw output:`,
          'color: #E040FB; font-weight: bold;'
        );
        console.log(`  ┌─ Raw output array: [${rawOutputArray.map(v => v.toFixed(6)).join(', ')}]`);
        console.log(`  ├─ Output shape: [${outputShape.join(', ')}]  (${numOutputs} value${numOutputs>1?'s':''})`);
        console.log(`  ├─ Activation type: ${isSigmoid ? 'SIGMOID (binary)' : isSoftmax ? 'SOFTMAX (' + numOutputs + '-class)' : 'UNKNOWN'}`);

        if (isSigmoid) {
          console.log(`  ├─ Class mapping: output[0] = P(scream/distress) = ${prob.toFixed(6)}`);
          console.log(`  │  Training label: CLASS_MAP = {scream: 1, normal: 0, loud_noise: 0}`);
          console.log(`  │  Sigmoid output → prob > 0.5 = scream, prob < 0.5 = normal`);
          console.log(`  │  Using INDEX 0 as distress score ✅`);
        } else if (isSoftmax) {
          const maxIdx = rawOutputArray.indexOf(Math.max(...rawOutputArray));
          console.log(`  ├─ Class probabilities:`);
          rawOutputArray.forEach((v, i) => {
            console.log(`  │  class[${i}] = ${v.toFixed(6)} ${i === maxIdx ? '← HIGHEST' : ''}`);
          });
          console.log(`  │  Using INDEX 0 as distress score (CHECK if this matches training!)`);
        }

        console.log(`  ├─ Distress score used: ${prob.toFixed(6)} (threshold: ${THRESHOLD})`);
        console.log(`  ├─ Decision: ${prob >= THRESHOLD ? '🔴 SCREAM (above ' + THRESHOLD + ')' : '🟢 NORMAL (below ' + THRESHOLD + ')'}`);
        console.log(`  └─ Audio RMS level: ${(rms || 0).toFixed(6)} (${rms > 0.02 ? 'audible signal' : 'near-silence'})`);

      } catch (predErr) {
        console.error('[DIAG ERROR] model.predict() failed:', predErr.message, predErr.stack);
        throw predErr;
      }

      const label = prob >= THRESHOLD ? 'scream' : 'normal';
      this._onProb(prob, label, rms || 0);

      if (this._smoother) {
        const { justTriggered, justEnded } = this._smoother.update(prob);
        if (justTriggered) this._onAlert(prob);
        if (justEnded)     this._onAlertEnd();
      }
    } catch (err) {
      console.error('[Engine] Main inference error:', err);
    }
  }

  predictAudioBuffer(audioWindow) {
    let sumSq = 0;
    for (let i = 0; i < audioWindow.length; i++) sumSq += audioWindow[i] * audioWindow[i];
    const rms = Math.sqrt(sumSq / Math.max(1, audioWindow.length));

    if (this._useMainTF && this._mainModel && this._melBasis) {
      this._runMainInference(audioWindow, rms);
    } else if (this._workerReady && this._worker) {
      this._worker.postMessage(
        { type: 'infer', payload: { audioWindow, rms, timestamp: Date.now() } }
      );
    }
  }

  stop() {
    this._cleanup();
    this._setState('idle');
  }

  _setState(s) {
    this._state = s;
    this._onStateChange(s);
  }

  _handleWorkerMessage(data) {
    if (data.type === 'ready') {
      this._workerReady = true;
    }

    if (data.type === 'result') {
      this._onProb(data.prob, data.label, data.rms || 0);

      const { justTriggered, justEnded } = this._smoother.update(data.prob);
      if (justTriggered) this._onAlert(data.prob);
      if (justEnded)     this._onAlertEnd();
    }

    if (data.type === 'error') {
      this._onError(data.message);
    }
  }

  _waitForWorkerReady(timeoutMs) {
    return new Promise((resolve, reject) => {
      if (this._workerReady) { resolve(); return; }
      const deadline = setTimeout(
        () => resolve(), // Fallback: resolve gracefully instead of crashing
        timeoutMs
      );
      const onReady = (e) => {
        if (e.data?.type === 'ready') {
          this._worker.removeEventListener('message', onReady);
          clearTimeout(deadline);
          resolve();
        }
      };
      this._worker.addEventListener('message', onReady);
    });
  }

  _cleanup() {
    this._capture?.stop();
    this._worker?.terminate();
    this._smoother?.reset();
    this._stopPersist?.();
    this._mainModel   = null;
    this._melBasis    = null;
    this._capture     = null;
    this._worker      = null;
    this._smoother    = null;
    this._stopPersist = null;
    this._workerReady = false;
    this._useMainTF   = false;
  }
}
