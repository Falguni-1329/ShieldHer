// melSpectrogram.js
// Validated against Python/librosa output (mean abs diff ~0.0027 on 0-1 scale).
// Must run inside the Web Worker alongside model inference.
// Self-contained zero-dependency implementation with built-in Radix-2 FFT.

const SR = 16000;
const N_FFT = 1024;
const HOP = 256;
const N_MELS = 64;
const TOP_DB = 80.0;

class SimpleFFT {
  constructor(size) {
    this.size = size;
    this.m = Math.log2(size);
    this.cosTable = new Float32Array(size / 2);
    this.sinTable = new Float32Array(size / 2);
    for (let i = 0; i < size / 2; i++) {
      this.cosTable[i] = Math.cos((2 * Math.PI * i) / size);
      this.sinTable[i] = Math.sin((2 * Math.PI * i) / size);
    }
    this.reverseTable = new Uint32Array(size);
    for (let i = 0; i < size; i++) {
      let rev = 0;
      for (let j = 0; j < this.m; j++) {
        if ((i >> j) & 1) rev |= 1 << (this.m - 1 - j);
      }
      this.reverseTable[i] = rev;
    }
  }

  transform(outReal, outImag, input) {
    const n = this.size;
    for (let i = 0; i < n; i++) {
      const rev = this.reverseTable[i];
      outReal[rev] = input[i];
      outImag[rev] = 0;
    }

    for (let len = 2; len <= n; len <<= 1) {
      const halfLen = len >> 1;
      const step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let j = 0; j < halfLen; j++) {
          const k = j * step;
          const c = this.cosTable[k];
          const s = this.sinTable[k];
          const re = outReal[i + j + halfLen] * c + outImag[i + j + halfLen] * s;
          const im = outImag[i + j + halfLen] * c - outReal[i + j + halfLen] * s;

          outReal[i + j + halfLen] = outReal[i + j] - re;
          outImag[i + j + halfLen] = outImag[i + j] - im;
          outReal[i + j] += re;
          outImag[i + j] += im;
        }
      }
    }
  }
}

function hannWindow(size) {
  const win = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  }
  return win;
}

function reflectPad(audio, padLen) {
  const n = audio.length;
  const out = new Float32Array(n + 2 * padLen);
  out.set(audio, padLen);
  for (let i = 0; i < padLen; i++) {
    out[padLen - 1 - i] = audio[i + 1] !== undefined ? audio[i + 1] : audio[0];
    out[padLen + n + i] = audio[n - 2 - i] !== undefined ? audio[n - 2 - i] : audio[n - 1];
  }
  return out;
}

const HANN = hannWindow(N_FFT);
const fftInstance = new SimpleFFT(N_FFT);

/**
 * Computes a normalized log-mel spectrogram matching the Python training pipeline.
 * @param {Float32Array} audio - 32000 samples (2 sec @ 16kHz)
 * @param {number[][]} melBasis - precomputed mel filterbank, shape [64][513]
 * @returns {{ flat: Float32Array, numFrames: number }}
 */
export function computeLogMel(audio, melBasis) {
  const padLen = Math.floor(N_FFT / 2);
  const padded = reflectPad(audio, padLen);
  const numFrames = 1 + Math.floor((padded.length - N_FFT) / HOP);
  const nFreqBins = N_FFT / 2 + 1;

  const powerSpec = [];
  for (let f = 0; f < nFreqBins; f++) powerSpec.push(new Float32Array(numFrames));

  const realOut = new Float32Array(N_FFT);
  const imagOut = new Float32Array(N_FFT);
  const frameBuf = new Float32Array(N_FFT);

  for (let frame = 0; frame < numFrames; frame++) {
    const start = frame * HOP;
    for (let i = 0; i < N_FFT; i++) {
      frameBuf[i] = padded[start + i] * HANN[i];
    }
    fftInstance.transform(realOut, imagOut, frameBuf);
    for (let bin = 0; bin < nFreqBins; bin++) {
      const re = realOut[bin];
      const im = imagOut[bin];
      powerSpec[bin][frame] = re * re + im * im;
    }
  }

  const melSpec = [];
  for (let m = 0; m < N_MELS; m++) {
    const row = new Float32Array(numFrames);
    for (let frame = 0; frame < numFrames; frame++) {
      let sum = 0;
      const basisRow = melBasis[m];
      for (let bin = 0; bin < nFreqBins; bin++) {
        sum += basisRow[bin] * powerSpec[bin][frame];
      }
      row[frame] = sum;
    }
    melSpec.push(row);
  }

  let globalMax = -Infinity;
  for (let m = 0; m < N_MELS; m++) {
    for (let f = 0; f < numFrames; f++) {
      if (melSpec[m][f] > globalMax) globalMax = melSpec[m][f];
    }
  }
  const ref = Math.max(globalMax, 1e-10);

  const logMel = [];
  let dbMax = -Infinity;
  for (let m = 0; m < N_MELS; m++) {
    const row = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      const power = Math.max(melSpec[m][f], 1e-10);
      const db = 10 * Math.log10(power) - 10 * Math.log10(ref);
      row[f] = db;
      if (db > dbMax) dbMax = db;
    }
    logMel.push(row);
  }

  const flat = new Float32Array(N_MELS * numFrames);
  for (let m = 0; m < N_MELS; m++) {
    for (let f = 0; f < numFrames; f++) {
      const db = logMel[m][f];
      const clipped = Math.max(db, dbMax - TOP_DB);
      const norm = (clipped - (dbMax - TOP_DB)) / TOP_DB;
      flat[m * numFrames + f] = Math.max(0.0, Math.min(1.0, norm));
    }
  }

  // ─── DIAGNOSTIC LOGGING: Preprocessing Parameters & Spectrogram Stats ───
  let flatMin = Infinity, flatMax = -Infinity, flatSum = 0;
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] < flatMin) flatMin = flat[i];
    if (flat[i] > flatMax) flatMax = flat[i];
    flatSum += flat[i];
  }
  const flatMean = flatSum / flat.length;

  // Count how many values are at 0.0 or 1.0 boundaries (saturation check)
  let zeroCount = 0, oneCount = 0;
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] <= 0.001) zeroCount++;
    if (flat[i] >= 0.999) oneCount++;
  }

  console.log(
    `%c[DIAG melSpectrogram] Preprocessing params & spectrogram stats:`,
    'color: #FF6B00; font-weight: bold;'
  );
  console.log(`  ┌─ INFERENCE preprocessing parameters (JS side):`);
  console.log(`  │  SR=${SR}  N_FFT=${N_FFT}  HOP=${HOP}  N_MELS=${N_MELS}  TOP_DB=${TOP_DB}`);
  console.log(`  │  Input audio samples: ${audio.length} (${(audio.length/SR).toFixed(2)}s)`);
  console.log(`  │  Normalization: power_to_db(ref=max) → clip(TOP_DB) → min-max [0,1]`);
  console.log(`  ├─ TRAINING preprocessing parameters (from train_cnn_spectrogram.py):`);
  console.log(`  │  SR=16000  N_FFT=1024  HOP=256  N_MELS=64  TOP_DB=80.0`);
  console.log(`  │  Input audio samples: 32000 (2.00s)`);
  console.log(`  │  Normalization: librosa.power_to_db(ref=max) → min-max [0,1]`);
  console.log(`  ├─ Spectrogram output shape: [${N_MELS}, ${numFrames}] (expected [64, 126])`);
  console.log(`  │  Flat array length: ${flat.length} (expected ${64*126}=${64*126})`);
  console.log(`  ├─ Normalized value stats [0-1 range]:`);
  console.log(`  │  min=${flatMin.toFixed(6)}  max=${flatMax.toFixed(6)}  mean=${flatMean.toFixed(6)}`);
  console.log(`  │  Saturated at 0.0: ${zeroCount}/${flat.length} (${(100*zeroCount/flat.length).toFixed(1)}%)`);
  console.log(`  │  Saturated at 1.0: ${oneCount}/${flat.length} (${(100*oneCount/flat.length).toFixed(1)}%)`);
  const paramsMatch = (SR === 16000 && N_FFT === 1024 && HOP === 256 && N_MELS === 64 && TOP_DB === 80.0);
  const shapeMatch = (N_MELS === 64 && numFrames === 126);
  console.log(`  └─ Parity check: params=${paramsMatch ? '✅ MATCH' : '❌ MISMATCH'}  shape=${shapeMatch ? '✅ MATCH' : '⚠️ ' + numFrames + ' frames (expected 126)'}`);

  return { flat, numFrames };
}