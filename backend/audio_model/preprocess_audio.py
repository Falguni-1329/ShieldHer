"""
Audio preprocessing for SheildHer scream classifier.
Converts raw .wav audio files into MFCC feature arrays for model training.

Input:  audio_model/dataset/  (folders: scream/, non_scream/)
Output: audio_model/dataset/features.npz  (X, y arrays)

Dataset source: Kaggle "Human Screaming Detection Dataset"
Label convention: 1 = scream, 0 = non-scream
"""

# pyrefly: ignore [missing-import]
import os
import numpy as np
# pyrefly: ignore [missing-import]
import librosa

DATASET_DIR  = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dataset")
OUTPUT_FILE  = os.path.join(DATASET_DIR, "features.npz")

SAMPLE_RATE  = 16000   # must match the TFLite model input
DURATION     = 2.0     # seconds per audio clip (pad/truncate to this)
N_MFCC       = 40      # number of MFCC coefficients — matches Android ScreamDetector.kt


def extract_mfcc(file_path: str) -> np.ndarray:
    """Load audio, pad/truncate to DURATION, extract N_MFCC MFCC features."""
    y, sr = librosa.load(file_path, sr=SAMPLE_RATE, duration=DURATION)
    # Pad with silence if clip is shorter than DURATION
    target_len = int(SAMPLE_RATE * DURATION)
    if len(y) < target_len:
        y = np.pad(y, (0, target_len - len(y)))
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=N_MFCC)
    return mfcc.mean(axis=1)   # shape: (N_MFCC,) — 1D vector per clip


def load_dataset() -> tuple[np.ndarray, np.ndarray]:
    """Walk dataset folder, extract MFCCs, return (X, y) arrays."""
    X, y = [], []
    categories = {"scream": 1, "non_scream": 0}

    for label_name, label_val in categories.items():
        folder = os.path.join(DATASET_DIR, label_name)
        if not os.path.exists(folder):
            print(f"Warning: {folder} not found — add audio files to this folder")
            continue
        for fname in os.listdir(folder):
            if not fname.lower().endswith(".wav"):
                continue
            fpath = os.path.join(folder, fname)
            try:
                features = extract_mfcc(fpath)
                X.append(features)
                y.append(label_val)
            except Exception as e:
                print(f"Skipping {fname}: {e}")

    return np.array(X), np.array(y)


def run():
    os.makedirs(DATASET_DIR, exist_ok=True)
    X, y = load_dataset()
    if len(X) == 0:
        print("No audio files found. Download the Kaggle scream dataset first.")
        return
    np.savez(OUTPUT_FILE, X=X, y=y)
    print(f"Features saved: X={X.shape}, y={y.shape} → {OUTPUT_FILE}")
    print(f"  Scream clips   : {int(y.sum())}")
    print(f"  Non-scream clips: {len(y) - int(y.sum())}")


if __name__ == "__main__":
    run()
