"""
SheildHer — Model Inference Diagnostic Script
================================================

Tests the deployed CNN model with 3 synthetic audio inputs to verify:
1. Whether the model discriminates between silence, speech, and screams
2. That the correct class index is used as the distress score
3. Side-by-side comparison of training vs inference preprocessing params

Usage:
    python diagnose_inference_mismatch.py

Requires:
    pip install tensorflow numpy librosa
"""

import os
import sys
import json
import logging
import numpy as np
from pathlib import Path

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
SAVED_MODELS_DIR = BASE_DIR / "saved_models"
WEB_MODELS_DIR = BASE_DIR.parent.parent / "web" / "models" / "tfjs_model"

# ─── Training parameters (from train_cnn_spectrogram.py) ─────────────────────
TRAIN_SR = 16000
TRAIN_N_FFT = 1024
TRAIN_HOP = 256
TRAIN_N_MELS = 64
TRAIN_TOP_DB = 80.0
TRAIN_WINDOW_SEC = 2.0
TRAIN_WINDOW_SAMPLES = int(TRAIN_SR * TRAIN_WINDOW_SEC)  # 32000
TRAIN_TIME_STEPS = 126

# ─── JS inference parameters (from src/detection/feature-extract.js) ──────────
JS_OLD_SR = 16000
JS_OLD_N_FFT = 512
JS_OLD_HOP = 160
JS_OLD_N_MELS = 64
JS_OLD_WIN_LENGTH = 400

# ─── JS inference parameters (from frontend/src/audio/melSpectrogram.js) ──────
JS_NEW_SR = 16000
JS_NEW_N_FFT = 1024
JS_NEW_HOP = 256
JS_NEW_N_MELS = 64
JS_NEW_TOP_DB = 80.0


def generate_test_signals():
    """Generate 3 synthetic audio test signals at 16kHz, 2 seconds each."""
    sr = TRAIN_SR
    duration = TRAIN_WINDOW_SEC
    n_samples = TRAIN_WINDOW_SAMPLES

    signals = {}

    # (a) Silence / quiet room (very low amplitude noise)
    signals['silence'] = np.random.randn(n_samples).astype(np.float32) * 0.001

    # (b) Normal conversational speech (simulated with overlapping tones + modulation)
    t = np.linspace(0, duration, n_samples, dtype=np.float32)
    # Fundamental frequency typical of male/female speech (~120-250 Hz)
    speech = (
        0.15 * np.sin(2 * np.pi * 180 * t) +
        0.10 * np.sin(2 * np.pi * 360 * t) +  # harmonic
        0.05 * np.sin(2 * np.pi * 540 * t) +  # harmonic
        0.03 * np.sin(2 * np.pi * 720 * t) +  # harmonic
        0.02 * np.random.randn(n_samples)      # breath/noise
    ).astype(np.float32)
    # Amplitude modulation to simulate syllables
    envelope = (0.5 + 0.5 * np.sin(2 * np.pi * 4 * t)).astype(np.float32)
    signals['speech'] = speech * envelope

    # (c) Scream / distress (high-pitched, high energy, sustained)
    scream = (
        0.6 * np.sin(2 * np.pi * 1200 * t) +   # high fundamental
        0.4 * np.sin(2 * np.pi * 2400 * t) +   # harmonic
        0.3 * np.sin(2 * np.pi * 3600 * t) +   # harmonic
        0.2 * np.sin(2 * np.pi * 4800 * t) +   # harmonic
        0.15 * np.sin(2 * np.pi * 800 * t) +   # sub-harmonic
        0.1 * np.random.randn(n_samples)        # distortion
    ).astype(np.float32)
    # Sustain with attack transient
    attack = np.minimum(t / 0.05, 1.0).astype(np.float32)  # 50ms attack
    signals['scream'] = scream * attack * 0.8

    return signals


def compute_training_spectrogram(audio, sr=TRAIN_SR):
    """
    Reproduce the EXACT training preprocessing from train_cnn_spectrogram.py.
    This is the 'ground truth' spectrogram the model was trained on.
    """
    import librosa

    mel_spec = librosa.feature.melspectrogram(
        y=audio, sr=sr,
        n_fft=TRAIN_N_FFT,
        hop_length=TRAIN_HOP,
        n_mels=TRAIN_N_MELS,
        power=2.0,
    )

    log_mel = librosa.power_to_db(mel_spec, ref=np.max, top_db=TRAIN_TOP_DB)

    # Min-max normalize to [0, 1]
    log_mel_min = log_mel.min()
    log_mel_max = log_mel.max()
    if log_mel_max - log_mel_min > 1e-6:
        log_mel = (log_mel - log_mel_min) / (log_mel_max - log_mel_min)
    else:
        log_mel = np.zeros_like(log_mel)

    return log_mel  # shape: [N_MELS, num_frames]


def pad_or_trim_spectrogram(spec, target_frames):
    """Pad or trim the time axis to exactly target_frames."""
    n_mels, n_frames = spec.shape
    if n_frames >= target_frames:
        return spec[:, :target_frames]
    padded = np.zeros((n_mels, target_frames), dtype=np.float32)
    padded[:, :n_frames] = spec
    return padded


def run_keras_model(model, spec):
    """Run inference with a Keras model. Input spec shape: [N_MELS, TIME_STEPS]."""
    # Add batch and channel dimensions: [1, N_MELS, TIME_STEPS, 1]
    x = spec[np.newaxis, :, :, np.newaxis].astype(np.float32)
    output = model.predict(x, verbose=0)
    return output


def main():
    logger.info("=" * 75)
    logger.info("  SHEILDHER — MODEL INFERENCE DIAGNOSTIC")
    logger.info("  Testing whether the model discriminates between audio types")
    logger.info("=" * 75)

    # ─── 1. Print preprocessing parameter comparison ─────────────────────
    logger.info("")
    logger.info("=" * 75)
    logger.info("  STEP 1: PREPROCESSING PARAMETER COMPARISON")
    logger.info("=" * 75)
    logger.info("")
    logger.info("  +-------------------+------------+------------------+------------------+")
    logger.info("  | Parameter         | Training   | JS (OLD legacy)  | JS (NEW live)    |")
    logger.info("  +-------------------+------------+------------------+------------------+")
    logger.info(f"  | Sample Rate       | {TRAIN_SR:>10} | {JS_OLD_SR:>16} | {JS_NEW_SR:>16} |")
    logger.info(f"  | N_FFT             | {TRAIN_N_FFT:>10} | {JS_OLD_N_FFT:>16} | {JS_NEW_N_FFT:>16} |")
    logger.info(f"  | HOP_LENGTH        | {TRAIN_HOP:>10} | {JS_OLD_HOP:>16} | {JS_NEW_HOP:>16} |")
    logger.info(f"  | N_MELS            | {TRAIN_N_MELS:>10} | {JS_OLD_N_MELS:>16} | {JS_NEW_N_MELS:>16} |")
    logger.info(f"  | TOP_DB            | {TRAIN_TOP_DB:>10} | {'N/A':>16} | {JS_NEW_TOP_DB:>16} |")
    logger.info(f"  | Window (sec)      | {TRAIN_WINDOW_SEC:>10} | {'3.0 (48000)':>16} | {'2.0 (32000)':>16} |")
    logger.info(f"  | Normalization     | {'dB+minmax':>10} | {'raw log':>16} | {'dB+minmax':>16} |")
    logger.info(f"  | Mel filterbank    | {'librosa':>10} | {'manual':>16} | {'librosa JSON':>16} |")
    logger.info("  +-------------------+------------+------------------+------------------+")
    logger.info("")

    # Check which pipeline is live
    old_match = (TRAIN_N_FFT == JS_OLD_N_FFT and TRAIN_HOP == JS_OLD_HOP)
    new_match = (TRAIN_N_FFT == JS_NEW_N_FFT and TRAIN_HOP == JS_NEW_HOP
                 and TRAIN_N_MELS == JS_NEW_N_MELS and TRAIN_TOP_DB == JS_NEW_TOP_DB)

    if new_match:
        logger.info("  [OK] NEW JS pipeline (frontend/src/audio & web/audio) MATCHES training params!")
        logger.info("     The mel spectrogram parameters are correctly aligned.")
    else:
        logger.info("  [FAIL] NEW JS pipeline does NOT match training params!")

    if not old_match:
        logger.info("  [WARN] OLD JS pipeline (src/detection) has DIFFERENT params (N_FFT=512, HOP=160)")
        logger.info("     If THIS pipeline is being used, it explains why all sounds trigger distress.")

    # ─── 2. Load model ───────────────────────────────────────────────────
    logger.info("")
    logger.info("=" * 75)
    logger.info("  STEP 2: LOADING MODEL & CHECKING ARCHITECTURE")
    logger.info("=" * 75)

    model = None
    model_path = None

    # Try Keras .h5 models first
    h5_candidates = [
        SAVED_MODELS_DIR / "scream_cnn_spectrogram.h5",
        SAVED_MODELS_DIR / "scream_cnn_best.h5",
        SAVED_MODELS_DIR / "scream_classifier_keras.h5",
    ]

    for candidate in h5_candidates:
        if candidate.exists():
            model_path = candidate
            break

    if model_path:
        try:
            import tensorflow as tf
            logger.info(f"  Loading Keras model from: {model_path}")
            model = tf.keras.models.load_model(str(model_path))
            model.summary(print_fn=lambda s: logger.info(f"    {s}"))
        except Exception as e:
            logger.error(f"  Failed to load Keras model: {e}")
    else:
        logger.warning("  No Keras .h5 model found in saved_models/")
        logger.info("  Checking for TFJS model at: " + str(WEB_MODELS_DIR / "model.json"))

        if (WEB_MODELS_DIR / "model.json").exists():
            logger.info("  TFJS model.json found - loading to check architecture...")
            with open(WEB_MODELS_DIR / "model.json", "r") as f:
                model_json = json.load(f)

            topology = model_json.get("modelTopology", {})
            model_config = topology.get("model_config", {})
            layers = model_config.get("config", {}).get("layers", [])

            logger.info(f"  Model format: {model_json.get('format', 'unknown')}")
            logger.info(f"  Generated by: {model_json.get('generatedBy', 'unknown')}")
            logger.info(f"  Layers ({len(layers)}):")

            for layer in layers:
                name = layer.get("config", {}).get("name", "?")
                cls = layer.get("class_name", "?")
                if cls == "Dense":
                    units = layer["config"].get("units", "?")
                    activation = layer["config"].get("activation", "?")
                    logger.info(f"    -> {cls}({name}): units={units}, activation={activation}")
                elif cls == "Conv2D":
                    filters = layer["config"].get("filters", "?")
                    kernel = layer["config"].get("kernel_size", "?")
                    logger.info(f"    -> {cls}({name}): filters={filters}, kernel={kernel}")
                elif cls == "InputLayer":
                    shape = layer["config"].get("batch_shape", "?")
                    logger.info(f"    -> {cls}({name}): shape={shape}")
                else:
                    logger.info(f"    -> {cls}({name})")

            # Check output layer
            output_layer = layers[-1] if layers else {}
            output_activation = output_layer.get("config", {}).get("activation", "?")
            output_units = output_layer.get("config", {}).get("units", "?")
            logger.info(f"\n  Output: {output_units} unit(s), activation={output_activation}")

            if output_activation == "sigmoid" and output_units == 1:
                logger.info("  -> Binary classifier: output[0] = P(scream)")
                logger.info("     Training CLASS_MAP = {scream: 1, normal: 0, loud_noise: 0}")
                logger.info("     Sigmoid output > 0.5 -> scream; < 0.5 -> normal")
            elif output_activation == "softmax":
                logger.info(f"  -> Multi-class classifier: {output_units} classes")
            else:
                logger.warning(f"  -> Unexpected output: units={output_units}, activation={output_activation}")

            logger.info("\n  [WARN] Cannot run inference without Keras model file.")
            logger.info("     To generate the .h5 model, run: python train_cnn_spectrogram.py")
            logger.info("     Then re-run this diagnostic script.")
        else:
            logger.error("  No model found at all! Cannot proceed with inference test.")

        logger.info("")
        logger.info("=" * 75)
        logger.info("  DIAGNOSTIC COMPLETE (architecture-only mode)")
        logger.info("=" * 75)
        return

    # ─── 3. Check model I/O shapes ──────────────────────────────────────
    logger.info("")
    logger.info(f"  Input shape:  {model.input_shape}")
    logger.info(f"  Output shape: {model.output_shape}")

    output_units = model.output_shape[-1]
    last_layer = model.layers[-1]
    activation = getattr(last_layer, 'activation', None)
    activation_name = getattr(activation, '__name__', str(activation)) if activation else 'unknown'

    logger.info(f"  Output units: {output_units}, activation: {activation_name}")

    if activation_name == "sigmoid" and output_units == 1:
        logger.info("  -> BINARY sigmoid: output[0] = P(scream/distress)")
        logger.info("     CLASS_MAP = {scream: 1, normal: 0, loud_noise: 0}")
        logger.info("     Using index 0 as distress score")
    elif activation_name == "softmax":
        logger.info(f"  -> SOFTMAX {output_units}-class output")
        logger.info("     Check which class index maps to 'scream'!")

    # ─── 4. Generate test signals and run inference ──────────────────────
    logger.info("")
    logger.info("=" * 75)
    logger.info("  STEP 3: RUNNING INFERENCE ON 3 TEST INPUTS")
    logger.info("=" * 75)

    test_signals = generate_test_signals()

    results = {}
    for name, audio in test_signals.items():
        logger.info(f"\n  -- Test input: {name.upper()} --")
        logger.info(f"     Audio stats: len={len(audio)}, min={audio.min():.6f}, "
                     f"max={audio.max():.6f}, RMS={np.sqrt(np.mean(audio**2)):.6f}")

        # Compute spectrogram using training-identical preprocessing
        spec = compute_training_spectrogram(audio)
        spec = pad_or_trim_spectrogram(spec, TRAIN_TIME_STEPS)

        logger.info(f"     Spectrogram shape: {spec.shape} (expected: [{TRAIN_N_MELS}, {TRAIN_TIME_STEPS}])")
        logger.info(f"     Spectrogram stats: min={spec.min():.6f}, max={spec.max():.6f}, "
                     f"mean={spec.mean():.6f}")

        # Run model inference
        raw_output = run_keras_model(model, spec)
        raw_output_flat = raw_output.flatten()

        logger.info(f"     RAW MODEL OUTPUT: [{', '.join(f'{v:.6f}' for v in raw_output_flat)}]")
        logger.info(f"     Output shape: {raw_output.shape}")

        if output_units == 1:
            prob = raw_output_flat[0]
            logger.info(f"     Distress probability (sigmoid): {prob:.6f}")
            logger.info(f"     Decision at threshold 0.3: {'SCREAM' if prob >= 0.3 else 'NORMAL'}")
            results[name] = prob
        else:
            logger.info(f"     Class probabilities: {raw_output_flat}")
            max_idx = np.argmax(raw_output_flat)
            logger.info(f"     Predicted class index: {max_idx} (prob={raw_output_flat[max_idx]:.6f})")
            results[name] = raw_output_flat

    # ─── 5. Summary & Diagnosis ──────────────────────────────────────────
    logger.info("")
    logger.info("=" * 75)
    logger.info("  STEP 4: DIAGNOSIS")
    logger.info("=" * 75)
    logger.info("")

    if output_units == 1:
        silence_prob = results.get('silence', -1)
        speech_prob = results.get('speech', -1)
        scream_prob = results.get('scream', -1)

        logger.info(f"  Raw sigmoid outputs (using training-correct preprocessing):")
        logger.info(f"    Silence:  {silence_prob:.6f}")
        logger.info(f"    Speech:   {speech_prob:.6f}")
        logger.info(f"    Scream:   {scream_prob:.6f}")
        logger.info("")

        # Check discrimination
        spread = scream_prob - silence_prob
        speech_vs_scream = scream_prob - speech_prob

        if scream_prob > 0.5 and silence_prob < 0.3 and speech_prob < 0.5:
            logger.info("  [OK] MODEL DISCRIMINATES CORRECTLY with correct preprocessing!")
            logger.info("     -> The bug is likely a PREPROCESSING MISMATCH in the JS pipeline,")
            logger.info("       or the old src/detection/ pipeline (N_FFT=512) is being used.")
        elif spread < 0.1:
            logger.info("  [FAIL] MODEL DOES NOT DISCRIMINATE - all outputs are similar!")
            logger.info(f"     Spread (scream - silence) = {spread:.6f}")
            logger.info("     -> This is a MODEL QUALITY issue - the model needs retraining")
            logger.info("       with more diverse real audio data.")
        elif scream_prob < silence_prob:
            logger.info("  [WARN] CLASS INDEX MAY BE REVERSED!")
            logger.info(f"     Silence score ({silence_prob:.4f}) > Scream score ({scream_prob:.4f})")
            logger.info("     -> Try using (1 - output[0]) as the distress score.")
        else:
            logger.info(f"  [WARN] PARTIAL DISCRIMINATION (spread={spread:.4f})")
            logger.info("     -> The model shows some signal but may need threshold tuning")
            logger.info("       or more training data.")

        logger.info("")
        logger.info(f"  If the model DOES discriminate here but not in the browser:")
        logger.info(f"    1. Check which JS pipeline is active (old src/detection/ or new frontend/web)")
        logger.info(f"    2. The old pipeline uses N_FFT=512, HOP=160 -> MISMATCHED")
        logger.info(f"    3. The new pipeline uses N_FFT=1024, HOP=256 -> matches training")
        logger.info(f"    4. Check if model.json is actually being served at the expected URL")

    logger.info("")
    logger.info("=" * 75)
    logger.info("  DIAGNOSTIC COMPLETE")
    logger.info("=" * 75)


if __name__ == "__main__":
    main()
