// Assumption: n_mels=64, hop_length=160 (10ms@16kHz), win_length=400 (25ms),
//             fft_size=512, sample_rate=16000. Adjust MEL_* constants if different.
// Assumption: spectrogram is NOT normalized — raw log-power. Add per-channel
//             normalization here if your training pipeline applied it.

const SAMPLE_RATE = 16000;
const N_FFT       = 512;
const WIN_LENGTH  = 400;
const HOP_LENGTH  = 160;
const N_MELS      = 64;
const F_MIN       = 0;
const F_MAX       = SAMPLE_RATE / 2;

// ─── Hann window ─────────────────────────────────────────────────────────────
const HANN = new Float32Array(WIN_LENGTH);
for (let i = 0; i < WIN_LENGTH; i++) {
  HANN[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (WIN_LENGTH - 1)));
}

// ─── Mel filterbank (built once) ─────────────────────────────────────────────
function hzToMel(hz) {
  return 2595 * Math.log10(1 + hz / 700);
}
function melToHz(mel) {
  return 700 * (10 ** (mel / 2595) - 1);
}

const _melPoints = (() => {
  const melMin = hzToMel(F_MIN);
  const melMax = hzToMel(F_MAX);
  const pts    = new Float32Array(N_MELS + 2);
  for (let i = 0; i < N_MELS + 2; i++) {
    pts[i] = melToHz(melMin + (i / (N_MELS + 1)) * (melMax - melMin));
  }
  return pts;
})();

// filterbank[m] = Float32Array(N_FFT/2+1) triangle weights
const MEL_FB = (() => {
  const bins  = N_FFT / 2 + 1;
  const freqs = new Float32Array(bins);
  for (let k = 0; k < bins; k++) freqs[k] = (k * SAMPLE_RATE) / N_FFT;

  const fb = [];
  for (let m = 1; m <= N_MELS; m++) {
    const row = new Float32Array(bins);
    const lo  = _melPoints[m - 1];
    const cen = _melPoints[m];
    const hi  = _melPoints[m + 1];
    for (let k = 0; k < bins; k++) {
      const f = freqs[k];
      if (f >= lo && f <= cen)       row[k] = (f - lo)  / (cen - lo);
      else if (f > cen && f <= hi)   row[k] = (hi - f)  / (hi - cen);
    }
    fb.push(row);
  }
  return fb;
})();

// ─── Bit-reversal permutation for FFT ────────────────────────────────────────
function bitReverseOrder(n) {
  const order = new Uint32Array(n);
  let bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let rev = 0, x = i;
    for (let b = 0; b < bits; b++) { rev = (rev << 1) | (x & 1); x >>= 1; }
    order[i] = rev;
  }
  return order;
}

const _BRO = bitReverseOrder(N_FFT);

// In-place Cooley–Tukey FFT (real input, returns [re, im] Float64Arrays)
function rfft(signal) {
  const N  = N_FFT;
  const re = new Float64Array(N);
  const im = new Float64Array(N);

  // Zero-pad / copy windowed signal
  for (let i = 0; i < N; i++) re[_BRO[i]] = signal[i] ?? 0;

  for (let s = 2; s <= N; s *= 2) {
    const half = s / 2;
    const wRe  = Math.cos(-2 * Math.PI / s);
    const wIm  = Math.sin(-2 * Math.PI / s);
    for (let k = 0; k < N; k += s) {
      let curRe = 1, curIm = 0;
      for (let j = 0; j < half; j++) {
        const tRe = curRe * re[k + j + half] - curIm * im[k + j + half];
        const tIm = curRe * im[k + j + half] + curIm * re[k + j + half];
        re[k + j + half] = re[k + j] - tRe;
        im[k + j + half] = im[k + j] - tIm;
        re[k + j]        += tRe;
        im[k + j]        += tIm;
        const newRe = curRe * wRe - curIm * wIm;
        const newIm = curRe * wIm + curIm * wRe;
        curRe = newRe; curIm = newIm;
      }
    }
  }
  return [re, im];
}

// ─── Public API ───────────────────────────────────────────────────────────────
/**
 * extractMelSpectrogram(pcm: Float32Array) → Float32Array shape [T * N_MELS]
 * Row-major: frame 0 all mels, frame 1 all mels, …
 * T = Math.floor((pcm.length - WIN_LENGTH) / HOP_LENGTH) + 1
 */
export function extractMelSpectrogram(pcm) {
  const T      = Math.floor((pcm.length - WIN_LENGTH) / HOP_LENGTH) + 1;
  const result = new Float32Array(T * N_MELS);
  const bins   = N_FFT / 2 + 1;
  const frame  = new Float32Array(N_FFT);

  for (let t = 0; t < T; t++) {
    const start = t * HOP_LENGTH;
    // Apply Hann window
    for (let i = 0; i < WIN_LENGTH; i++) frame[i] = (pcm[start + i] ?? 0) * HANN[i];
    for (let i = WIN_LENGTH; i < N_FFT; i++) frame[i] = 0;

    const [re, im] = rfft(frame);

    // Power spectrum
    const power = new Float32Array(bins);
    for (let k = 0; k < bins; k++) power[k] = re[k] * re[k] + im[k] * im[k];

    // Apply mel filterbank → log
    for (let m = 0; m < N_MELS; m++) {
      let energy = 0;
      const row  = MEL_FB[m];
      for (let k = 0; k < bins; k++) energy += row[k] * power[k];
      result[t * N_MELS + m] = Math.log(energy + 1e-10);
    }
  }

  return result; // [T * N_MELS]
}

export { N_MELS, HOP_LENGTH, WIN_LENGTH, N_FFT, SAMPLE_RATE };
