// inferenceWorker.js — off-main-thread ML inference pipeline

import { computeLogMel } from './melSpectrogram.js';

const N_MELS      = 64;
const TIME_STEPS  = 126;
const THRESHOLD   = 0.3;

let model    = null;
let melBasis = null;
let tf       = null;

async function getTF() {
  if (tf) return tf;
  if (typeof self.tf !== 'undefined' && self.tf) {
    tf = self.tf;
    return tf;
  }

  // 1. Try ESM module import from CDN (works inside { type: 'module' } Workers)
  try {
    const tfModule = await import('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/+esm');
    tf = tfModule.default || tfModule;
    if (tf) return tf;
  } catch (e1) {
    console.warn('[Worker] ESM CDN import warning:', e1);
  }

  // 2. Try bare npm specifier (if processed by bundler)
  try {
    const tfModule = await import('@tensorflow/tfjs');
    tf = tfModule.default || tfModule;
    if (tf) return tf;
  } catch (e2) {
    console.warn('[Worker] Bare specifier import warning:', e2);
  }

  // 3. Fallback for classic workers (if importScripts is allowed)
  if (typeof self.importScripts === 'function') {
    try {
      self.importScripts('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      tf = self.tf;
      if (tf) return tf;
    } catch (e3) {
      console.warn('[Worker] importScripts warning:', e3);
    }
  }

  throw new Error('TensorFlow.js engine could not be initialized in Web Worker.');
}

async function init(modelUrl, melBasisUrl) {
  const tfInstance = await getTF();
  await tfInstance.ready();

  try { await tfInstance.setBackend('webgl'); } catch {
    try { await tfInstance.setBackend('wasm'); } catch {
      await tfInstance.setBackend('cpu');
    }
  }

  model = await tfInstance.loadLayersModel(modelUrl);
  const inShape = model.inputs ? model.inputs[0].shape : 'unknown';
  const outShape = model.outputs ? model.outputs[0].shape : 'unknown';
  console.log('[DEBUG 1 Worker] Model loaded successfully! inputShape:', inShape, 'outputShape:', outShape);

  const res = await fetch(melBasisUrl);
  melBasis  = await res.json();

  tfInstance.tidy(() => {
    const dummy = tfInstance.zeros([1, N_MELS, TIME_STEPS, 1]);
    model.predict(dummy);
  });

  self.postMessage({ type: 'ready' });
}

function runInference(audioWindow) {
  const { flat, numFrames } = computeLogMel(audioWindow, melBasis);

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
    const result = tf.tidy(() => {
      const input = tf.tensor4d(frames, [1, N_MELS, TIME_STEPS, 1]);
      const pred  = model.predict(input);
      const allValues = pred.dataSync();
      return { allValues: Array.from(allValues), shape: pred.shape };
    });

    rawOutputArray = result.allValues;
    prob = rawOutputArray[0];

    const outputShape = result.shape;
    const numOutputs = rawOutputArray.length;
    const isSigmoid = numOutputs === 1;
    const isSoftmax = numOutputs > 1;

    console.log(
      `%c[DIAG Worker model.predict()] Full raw output:`,
      'color: #E040FB; font-weight: bold;'
    );
    console.log(`  ┌─ Raw output array: [${rawOutputArray.map(v => v.toFixed(6)).join(', ')}]`);
    console.log(`  ├─ Output shape: [${outputShape.join(', ')}]  (${numOutputs} value${numOutputs>1?'s':''})`);
    console.log(`  ├─ Activation type: ${isSigmoid ? 'SIGMOID (binary)' : isSoftmax ? 'SOFTMAX (' + numOutputs + '-class)' : 'UNKNOWN'}`);

    if (isSigmoid) {
      console.log(`  ├─ Class mapping: output[0] = P(scream/distress) = ${prob.toFixed(6)}`);
      console.log(`  │  Training label: CLASS_MAP = {scream: 1, normal: 0, loud_noise: 0}`);
      console.log(`  │  Using INDEX 0 as distress score ✅`);
    } else if (isSoftmax) {
      const maxIdx = rawOutputArray.indexOf(Math.max(...rawOutputArray));
      console.log(`  ├─ Class probabilities:`);
      rawOutputArray.forEach((v, i) => {
        console.log(`  │  class[${i}] = ${v.toFixed(6)} ${i === maxIdx ? '← HIGHEST' : ''}`);
      });
    }

    console.log(`  ├─ Distress score: ${prob.toFixed(6)} (threshold: ${THRESHOLD})`);
    console.log(`  └─ Decision: ${prob >= THRESHOLD ? '🔴 SCREAM' : '🟢 NORMAL'}`);

  } catch (err) {
    console.error('[DIAG Worker ERROR] model.predict() failed:', err.message, err.stack);
    throw err;
  }

  return { prob, label: prob >= THRESHOLD ? 'scream' : 'normal' };
}

self.onmessage = async (event) => {
  const { type, payload } = event.data;

  if (type === 'init') {
    try {
      await init(payload.modelUrl, payload.melBasisUrl);
    } catch (err) {
      console.error('[Worker Init Error]', err);
      self.postMessage({ type: 'error', message: 'init failed: ' + err.message });
    }
    return;
  }

  if (type === 'infer') {
    try {
      const { prob, label } = runInference(payload.audioWindow);
      self.postMessage({ type: 'result', prob, label, rms: payload.rms || 0, timestamp: payload.timestamp });
    } catch (err) {
      console.error('[Worker Infer Error]', err);
      self.postMessage({ type: 'error', message: err.message });
    }
  }
};