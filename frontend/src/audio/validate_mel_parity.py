"""
validate_mel_parity.py
Run this in the same Python env used to train the model.
Exports a 2-second 16kHz sine wave + its mel spectrogram to JSON,
then compare against the JS output for the same signal.

Usage:
  python validate_mel_parity.py          # writes parity_test.json
  # Open browser → DevTools console, paste the JS below, compare values.
"""
import json
import numpy as np
import librosa

SR        = 16000
DURATION  = 2.0          # seconds — matches AudioCapture WINDOW_SEC
N_FFT     = 1024         # must match melSpectrogram.js N_FFT
HOP       = 256          # must match melSpectrogram.js HOP
N_MELS    = 64           # must match melSpectrogram.js N_MELS
TOP_DB    = 80.0         # must match melSpectrogram.js TOP_DB

# ── 1. Generate deterministic test signal (440 Hz sine) ──────────────────────
t     = np.linspace(0, DURATION, int(SR * DURATION), endpoint=False)
audio = np.sin(2 * np.pi * 440 * t).astype(np.float32)

# ── 2. Replicate training preprocessing exactly ───────────────────────────────
S      = librosa.stft(audio, n_fft=N_FFT, hop_length=HOP, center=True)
power  = np.abs(S) ** 2
mel_fb = librosa.filters.mel(sr=SR, n_fft=N_FFT, n_mels=N_MELS)
mel_s  = mel_fb @ power                        # [64, T]
log_db = librosa.power_to_db(mel_s, ref=np.max, top_db=TOP_DB)  # [64, T]

# min-max normalize — MUST match melSpectrogram.js normalization
db_min  = log_db.min()
db_max  = log_db.max()
norm    = (log_db - db_min) / (db_max - db_min + 1e-6)          # [64, T]

num_frames = norm.shape[1]

# ── 3. Export ─────────────────────────────────────────────────────────────────
result = {
    "description":    "440Hz sine, 2s @ 16kHz — reference mel spectrogram for JS parity test",
    "sr":             SR,
    "n_fft":          N_FFT,
    "hop":            HOP,
    "n_mels":         N_MELS,
    "top_db":         TOP_DB,
    "num_frames":     int(num_frames),
    "first_frame":    norm[:, 0].tolist(),   # mel band 0..63 at frame 0
    "last_frame":     norm[:, -1].tolist(),
    "mean":           float(norm.mean()),
    "std":            float(norm.std()),
    # flat row-major [64 * T] — paste into JS to get identical tensor
    "flat_rowmajor":  norm.flatten(order='C').tolist(),
    # Also export mel filterbank so you can cross-check against mel_filterbank.json
    "mel_basis_row0": mel_fb[0].tolist(),
    "mel_basis_row63":mel_fb[63].tolist(),
}

with open("parity_test.json", "w") as f:
    json.dump(result, f, indent=2)

print(f"✓ Exported parity_test.json  shape=({N_MELS}, {num_frames})  mean={result['mean']:.4f}  std={result['std']:.4f}")
print("  Copy parity_test.json to frontend/public/parity_test.json, then run the JS snippet below.")
print()
print("── JS validation snippet (paste into DevTools console) ─────────────────")
print("""
fetch('/parity_test.json').then(r=>r.json()).then(async ref => {
  // Generate same 440Hz sine in JS
  const SR=16000, N=32000;
  const audio = new Float32Array(N);
  for(let i=0;i<N;i++) audio[i] = Math.sin(2*Math.PI*440*i/SR);

  // Load mel filterbank
  const fb = await fetch('/models/mel_filterbank.json').then(r=>r.json());

  // Run JS mel pipeline
  const { computeLogMel } = await import('/src/audio/melSpectrogram.js');
  const { flat, numFrames } = computeLogMel(audio, fb);

  // Compare first frame
  const jsFrame0 = Array.from(flat.subarray(0, 64));
  const pyFrame0 = ref.first_frame;
  const diffs = jsFrame0.map((v,i) => Math.abs(v - pyFrame0[i]));
  const maxDiff = Math.max(...diffs);
  const meanDiff = diffs.reduce((a,b)=>a+b,0)/diffs.length;

  console.log('numFrames JS:', numFrames, '  Python:', ref.num_frames);
  console.log('Max abs diff frame0:', maxDiff.toFixed(5));   // target < 0.01
  console.log('Mean abs diff frame0:', meanDiff.toFixed(5)); // target < 0.005
  if (maxDiff < 0.01) console.log('✅ PARITY PASS');
  else console.warn('❌ PARITY FAIL — check N_FFT / HOP / TOP_DB constants');
});
""")
