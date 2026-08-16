// Assumption: model expects input shape [1, T, N_MELS] (time-first 2-D spectrogram).
// Assumption: model output is a single sigmoid scalar (scream probability).
// N-of-M voter: alert only when screamCount >= N_VOTES within last M_WINDOW inferences.

import * as tf from "@tensorflow/tfjs";
import { extractMelSpectrogram, N_MELS } from "./feature-extract.js";

const MODEL_URL     = "/model/model.json";
const THRESHOLD     = 0.3;
const N_VOTES       = 3;   // positives required …
const M_WINDOW      = 5;   // … within last M inferences

let _model   = null;
const _votes = []; // circular buffer of booleans, length <= M_WINDOW

// ─── Model loading ────────────────────────────────────────────────────────────
export async function loadModel() {
  if (_model) return _model;
  _model = await tf.loadGraphModel(MODEL_URL);
  return _model;
}

// ─── Single-frame inference ───────────────────────────────────────────────────
async function inferFrame(pcm) {
  const model   = await loadModel();
  const specData = extractMelSpectrogram(pcm); // Float32Array [T * N_MELS]
  const T        = specData.length / N_MELS;

  const input      = tf.tensor3d(specData, [1, T, N_MELS]);
  const output     = model.predict(input);
  const [screamProb] = await output.data();
  tf.dispose([input, output]);

  return screamProb;
}

// ─── N-of-M temporal voter ────────────────────────────────────────────────────
function castVote(isPositive) {
  _votes.push(isPositive);
  if (_votes.length > M_WINDOW) _votes.shift();
  const positiveCount = _votes.filter(Boolean).length;
  return positiveCount >= N_VOTES;
}

// ─── Public: run one window ───────────────────────────────────────────────────
/**
 * runPrediction(pcm: Float32Array) → { screamProb, alert: boolean }
 * alert is true only when N-of-M voter fires.
 */
export async function runPrediction(pcm) {
  const screamProb = await inferFrame(pcm);
  const isPositive = screamProb >= THRESHOLD;
  const alert      = castVote(isPositive);
  // Surface raw prob to any UI listener (e.g. HomeScreen meter).
  if (typeof window !== "undefined" && window.__sheildherProbCallback) {
    window.__sheildherProbCallback(screamProb);
  }
  return { screamProb, alert };
}

export function resetVoter() {
  _votes.length = 0;
}
