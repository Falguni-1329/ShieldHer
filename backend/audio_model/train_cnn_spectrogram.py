"""
SheildHer — CNN Mel-Spectrogram Distress Audio Classifier
==========================================================

Trains a lightweight CNN on mel-spectrogram images for browser-side inference.

Architecture: 3 Conv2D layers + MaxPooling → GlobalAveragePooling → Dense head
Input shape:  [batch, 64 mels, 126 time_steps, 1 channel]
Output:       sigmoid (binary: scream probability) or softmax (3-class)

The mel-spectrogram parameters are EXACTLY matched to the browser-side
JavaScript pipeline (melSpectrogram.js):
    SR       = 16000 Hz
    N_FFT    = 1024
    HOP      = 256
    N_MELS   = 64
    WINDOW   = 2.0 seconds (32000 samples)
    TOP_DB   = 80.0

This ensures training ↔ inference parity between Python and the browser.

Usage:
    python train_cnn_spectrogram.py

Requirements:
    pip install tensorflow librosa soundfile numpy pandas scikit-learn

Outputs:
    saved_models/scream_cnn_spectrogram.h5   — Keras model
    saved_models/training_history.json        — loss/accuracy curves
    eval_report_cnn.json                      — evaluation metrics
"""

import os
import sys
import json
import logging
import csv
from pathlib import Path

import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
SAVED_MODELS_DIR = BASE_DIR / "saved_models"
DATASET_DIR = BASE_DIR / "dataset"
MANIFEST_PATH = DATASET_DIR / "manifest.csv"

# ─── Spectrogram parameters (MUST match melSpectrogram.js exactly) ───────────
SR        = 16000
N_FFT     = 1024
HOP       = 256
N_MELS    = 64
TOP_DB    = 80.0
WINDOW_SEC = 2.0
WINDOW_SAMPLES = int(SR * WINDOW_SEC)  # 32000

# Model input shape: [n_mels, time_steps, 1]
# time_steps = 1 + floor((32000 + 2*512 - 1024) / 256) = 126
TIME_STEPS = 126

# Training hyperparameters
EPOCHS     = 50
BATCH_SIZE = 32
LEARNING_RATE = 0.001
PATIENCE   = 8   # early stopping patience

# Classes
CLASS_MAP = {"scream": 1, "normal": 0, "loud_noise": 0}
# For 3-class model, use: CLASS_MAP_MULTI = {"scream": 0, "normal": 1, "loud_noise": 2}
BINARY_MODE = True  # True = scream vs non-scream; False = 3-class


def compute_log_mel_spectrogram(audio, sr=SR):
    """
    Compute a normalized log-mel spectrogram matching the browser pipeline.

    CRITICAL: This must produce IDENTICAL output to melSpectrogram.js
    so that the model trained in Python works correctly in the browser.
    """
    import librosa

    # librosa.feature.melspectrogram uses the same STFT + mel filterbank
    mel_spec = librosa.feature.melspectrogram(
        y=audio,
        sr=sr,
        n_fft=N_FFT,
        hop_length=HOP,
        n_mels=N_MELS,
        power=2.0,  # power spectrogram (matches JS: re*re + im*im)
    )

    # Convert to dB scale (matches JS log10 conversion)
    log_mel = librosa.power_to_db(mel_spec, ref=np.max, top_db=TOP_DB)

    # Normalize to [0, 1] range (matches JS: (val - min) / (max - min))
    log_mel_min = log_mel.min()
    log_mel_max = log_mel.max()
    if log_mel_max - log_mel_min > 1e-6:
        log_mel = (log_mel - log_mel_min) / (log_mel_max - log_mel_min)
    else:
        log_mel = np.zeros_like(log_mel)

    return log_mel  # shape: [N_MELS, num_frames]


def pad_or_trim_audio(audio, target_length):
    """Pad with zeros or trim to exact sample count."""
    if len(audio) >= target_length:
        return audio[:target_length]
    padded = np.zeros(target_length, dtype=np.float32)
    padded[:len(audio)] = audio
    return padded


def pad_or_trim_spectrogram(spec, target_frames):
    """Pad or trim the time axis of a spectrogram to exactly target_frames."""
    n_mels, n_frames = spec.shape
    if n_frames >= target_frames:
        return spec[:, :target_frames]
    padded = np.zeros((n_mels, target_frames), dtype=np.float32)
    padded[:, :n_frames] = spec
    return padded


def load_dataset_from_manifest():
    """
    Load audio files listed in manifest.csv and convert to spectrograms.
    Returns: (X_train, y_train), (X_val, y_val), (X_test, y_test)
    """
    import librosa
    import soundfile as sf

    if not MANIFEST_PATH.exists():
        logger.error(f"Manifest not found at {MANIFEST_PATH}. Run prepare_dataset.py first!")
        sys.exit(1)

    splits = {"train": ([], []), "val": ([], []), "test": ([], [])}

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    logger.info(f"Loading {len(rows)} audio clips from manifest...")

    loaded = 0
    skipped = 0

    for row in rows:
        filepath = BASE_DIR / row["filepath"]
        label_str = row["label"]
        split = row["split"]

        if not filepath.exists():
            skipped += 1
            continue

        try:
            # Load audio at target sample rate
            audio, sr = librosa.load(str(filepath), sr=SR, mono=True)
            audio = pad_or_trim_audio(audio, WINDOW_SAMPLES)

            # Compute spectrogram
            spec = compute_log_mel_spectrogram(audio)
            spec = pad_or_trim_spectrogram(spec, TIME_STEPS)

            # Map label
            if BINARY_MODE:
                label = CLASS_MAP.get(label_str, 0)
            else:
                label = {"scream": 0, "normal": 1, "loud_noise": 2}.get(label_str, 1)

            splits[split][0].append(spec)
            splits[split][1].append(label)
            loaded += 1

        except Exception as e:
            logger.debug(f"Skipping {filepath}: {e}")
            skipped += 1

    logger.info(f"Loaded: {loaded}, Skipped: {skipped}")

    result = {}
    for split_name in ["train", "val", "test"]:
        X_list, y_list = splits[split_name]
        if X_list:
            X = np.array(X_list, dtype=np.float32)[..., np.newaxis]  # add channel dim
            y = np.array(y_list, dtype=np.int32)
            result[split_name] = (X, y)
            logger.info(f"  {split_name}: {X.shape}, labels: {np.bincount(y)}")
        else:
            result[split_name] = (np.empty((0, N_MELS, TIME_STEPS, 1)), np.empty(0, dtype=np.int32))

    return result["train"], result["val"], result["test"]


def build_cnn_model(input_shape, num_classes=1):
    """
    Build a lightweight CNN for mel-spectrogram classification.

    Architecture designed for <2MB model size target:
      Conv2D(32) → MaxPool → Conv2D(64) → MaxPool → Conv2D(128) → GAP → Dense → Output

    Total params: ~30K (well under 2MB when quantized)
    """
    import tensorflow as tf
    from tensorflow import keras
    from tensorflow.keras import layers

    model = keras.Sequential([
        # Input: [batch, 64, 126, 1]
        layers.Input(shape=input_shape, name="mel_spectrogram"),

        # Block 1: Extract low-level features (edges, onsets)
        layers.Conv2D(32, (3, 3), activation="relu", padding="same", name="conv1"),
        layers.BatchNormalization(name="bn1"),
        layers.MaxPooling2D((2, 2), name="pool1"),
        layers.Dropout(0.25, name="drop1"),

        # Block 2: Mid-level features (formant patterns, energy contours)
        layers.Conv2D(64, (3, 3), activation="relu", padding="same", name="conv2"),
        layers.BatchNormalization(name="bn2"),
        layers.MaxPooling2D((2, 2), name="pool2"),
        layers.Dropout(0.25, name="drop2"),

        # Block 3: High-level features (scream patterns, harmonic structures)
        layers.Conv2D(128, (3, 3), activation="relu", padding="same", name="conv3"),
        layers.BatchNormalization(name="bn3"),
        layers.GlobalAveragePooling2D(name="gap"),
        layers.Dropout(0.4, name="drop3"),

        # Classification head
        layers.Dense(64, activation="relu", name="fc1"),
        layers.Dropout(0.3, name="drop4"),
    ], name="sheildher_scream_cnn")

    # Output layer depends on binary vs multi-class
    if num_classes == 1:
        model.add(layers.Dense(1, activation="sigmoid", name="output"))
        model.compile(
            optimizer=keras.optimizers.Adam(learning_rate=LEARNING_RATE),
            loss="binary_crossentropy",
            metrics=[
                "accuracy",
                keras.metrics.Precision(name="precision"),
                keras.metrics.Recall(name="recall"),
            ],
        )
    else:
        model.add(layers.Dense(num_classes, activation="softmax", name="output"))
        model.compile(
            optimizer=keras.optimizers.Adam(learning_rate=LEARNING_RATE),
            loss="sparse_categorical_crossentropy",
            metrics=["accuracy"],
        )

    return model


def compute_class_weights(y_train):
    """
    Compute class weights to handle imbalanced data.
    Scream recall is more important than overall accuracy —
    missing a real distress call is worse than a false alarm.
    """
    from sklearn.utils.class_weight import compute_class_weight

    classes = np.unique(y_train)
    weights = compute_class_weight("balanced", classes=classes, y=y_train)
    weight_dict = {int(c): float(w) for c, w in zip(classes, weights)}

    # Boost scream class weight by 1.5x (recall > precision priority)
    scream_class = 1 if BINARY_MODE else 0
    if scream_class in weight_dict:
        weight_dict[scream_class] *= 1.5

    logger.info(f"Class weights (scream-boosted): {weight_dict}")
    return weight_dict


def train_model():
    """Main training function."""
    import tensorflow as tf
    from tensorflow import keras

    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)

    logger.info("=" * 70)
    logger.info("  SHEILDHER CNN SPECTROGRAM MODEL — TRAINING PIPELINE")
    logger.info("=" * 70)
    logger.info(f"  Spectrogram params: SR={SR}, N_FFT={N_FFT}, HOP={HOP}, N_MELS={N_MELS}")
    logger.info(f"  Input shape: [{N_MELS}, {TIME_STEPS}, 1]")
    logger.info(f"  Mode: {'Binary (scream vs non-scream)' if BINARY_MODE else '3-class'}")
    logger.info("=" * 70)

    # ── 1. Load dataset ──────────────────────────────────────────────────
    (X_train, y_train), (X_val, y_val), (X_test, y_test) = load_dataset_from_manifest()

    if len(X_train) == 0:
        logger.error("No training data! Run prepare_dataset.py first.")
        sys.exit(1)

    if len(X_train) < 20:
        logger.warning(f"Only {len(X_train)} training samples — model quality will be limited. "
                       "Add more audio clips to dataset/audio/ and re-run prepare_dataset.py.")

    # ── 2. Build model ───────────────────────────────────────────────────
    input_shape = (N_MELS, TIME_STEPS, 1)
    num_classes = 1 if BINARY_MODE else 3
    model = build_cnn_model(input_shape, num_classes)
    model.summary(print_fn=logger.info)

    # ── 3. Class weights ─────────────────────────────────────────────────
    class_weights = compute_class_weights(y_train)

    # ── 4. Callbacks ─────────────────────────────────────────────────────
    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=PATIENCE,
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.5,
            patience=4,
            min_lr=1e-6,
            verbose=1,
        ),
        keras.callbacks.ModelCheckpoint(
            filepath=str(SAVED_MODELS_DIR / "scream_cnn_best.h5"),
            monitor="val_loss",
            save_best_only=True,
            verbose=1,
        ),
    ]

    # ── 5. Data augmentation (on-the-fly) ────────────────────────────────
    # Simple augmentation that doesn't change the spectrogram shape:
    # frequency masking + time masking (SpecAugment-lite)
    def spec_augment(X_batch, y_batch):
        """Apply SpecAugment-style masking during training."""
        augmented = X_batch.copy()
        for i in range(len(augmented)):
            if np.random.random() > 0.5:
                # Frequency masking: zero out 1-8 mel bands
                f_mask = np.random.randint(1, 8)
                f_start = np.random.randint(0, N_MELS - f_mask)
                augmented[i, f_start:f_start + f_mask, :, :] = 0.0

            if np.random.random() > 0.5:
                # Time masking: zero out 1-15 time steps
                t_mask = np.random.randint(1, 15)
                t_start = np.random.randint(0, TIME_STEPS - t_mask)
                augmented[i, :, t_start:t_start + t_mask, :] = 0.0

        return augmented, y_batch

    # Create augmented training generator
    def train_generator():
        indices = np.arange(len(X_train))
        while True:
            np.random.shuffle(indices)
            for start in range(0, len(indices), BATCH_SIZE):
                batch_idx = indices[start:start + BATCH_SIZE]
                X_batch = X_train[batch_idx]
                y_batch = y_train[batch_idx]
                X_aug, y_aug = spec_augment(X_batch, y_batch)
                yield X_aug, y_aug

    steps_per_epoch = max(1, len(X_train) // BATCH_SIZE)

    # ── 6. Train ─────────────────────────────────────────────────────────
    logger.info("\n🚀 Starting training...")

    history = model.fit(
        train_generator(),
        steps_per_epoch=steps_per_epoch,
        validation_data=(X_val, y_val) if len(X_val) > 0 else None,
        epochs=EPOCHS,
        class_weight=class_weights,
        callbacks=callbacks,
        verbose=1,
    )

    # ── 7. Save model ────────────────────────────────────────────────────
    model_path = SAVED_MODELS_DIR / "scream_cnn_spectrogram.h5"
    model.save(str(model_path))
    logger.info(f"Model saved to: {model_path}")

    # Save training history
    history_data = {k: [float(v) for v in vals] for k, vals in history.history.items()}
    history_path = SAVED_MODELS_DIR / "training_history.json"
    with open(history_path, "w") as f:
        json.dump(history_data, f, indent=2)

    # ── 8. Evaluate on test set ──────────────────────────────────────────
    if len(X_test) > 0:
        logger.info("\n📊 Evaluating on test set...")
        test_results = model.evaluate(X_test, y_test, verbose=0)
        for name, value in zip(model.metrics_names, test_results):
            logger.info(f"  Test {name}: {value:.4f}")

        # Predictions for detailed metrics
        y_pred_prob = model.predict(X_test, verbose=0)
        if BINARY_MODE:
            y_pred = (y_pred_prob.flatten() >= 0.3).astype(int)  # threshold 0.3 (recall-optimized)
        else:
            y_pred = np.argmax(y_pred_prob, axis=1)

        from sklearn.metrics import (
            classification_report, confusion_matrix, f1_score, precision_score, recall_score
        )

        report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)
        cm = confusion_matrix(y_test, y_pred)

        logger.info(f"\nClassification Report:\n{classification_report(y_test, y_pred, zero_division=0)}")
        logger.info(f"Confusion Matrix:\n{cm}")

        # Save evaluation report
        eval_report = {
            "model_type": "CNN_SPECTROGRAM",
            "binary_mode": BINARY_MODE,
            "input_shape": [N_MELS, TIME_STEPS, 1],
            "spectrogram_params": {
                "sr": SR, "n_fft": N_FFT, "hop": HOP,
                "n_mels": N_MELS, "top_db": TOP_DB
            },
            "threshold": 0.3,
            "test_metrics": {name: float(val) for name, val in zip(model.metrics_names, test_results)},
            "classification_report": report,
            "confusion_matrix": cm.tolist(),
            "training_epochs": len(history.history.get("loss", [])),
            "model_size_bytes": os.path.getsize(model_path),
        }

        eval_path = BASE_DIR / "eval_report_cnn.json"
        with open(eval_path, "w") as f:
            json.dump(eval_report, f, indent=2)
        logger.info(f"Evaluation report saved to: {eval_path}")

    # ── 9. Export mel filterbank ──────────────────────────────────────────
    export_mel_filterbank()

    logger.info("\n" + "=" * 70)
    logger.info("  TRAINING COMPLETE")
    logger.info(f"  Model size: {os.path.getsize(model_path) / 1024:.1f} KB")
    logger.info(f"  Next step: python export_tfjs.py")
    logger.info("=" * 70)


def export_mel_filterbank():
    """
    Export the mel filterbank matrix as JSON for browser-side inference.
    This is loaded by inferenceWorker.js to match Python's librosa.filters.mel().
    """
    import librosa

    mel_basis = librosa.filters.mel(sr=SR, n_fft=N_FFT, n_mels=N_MELS)
    # mel_basis shape: [N_MELS, N_FFT//2 + 1] = [64, 513]

    mel_list = mel_basis.tolist()

    # Save to web/models/ for the browser
    web_models_dir = BASE_DIR.parent.parent / "web" / "models"
    web_models_dir.mkdir(parents=True, exist_ok=True)

    mel_path = web_models_dir / "mel_filterbank.json"
    with open(mel_path, "w") as f:
        json.dump(mel_list, f)

    logger.info(f"Mel filterbank exported to: {mel_path} (shape: {mel_basis.shape})")


if __name__ == "__main__":
    train_model()
