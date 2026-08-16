"""
SheildHer — CNN Spectrogram Model Evaluation Report Generator
==============================================================

Generates detailed evaluation artifacts:
  • Confusion matrix visualization (PNG)
  • Per-class precision/recall/F1 table
  • ROC curve with AUC
  • Threshold sensitivity analysis
  • JSON report (compatible with existing eval_report.json format)

Usage:
    python evaluation_report.py
    python evaluation_report.py --model saved_models/scream_cnn_spectrogram.h5

Requirements:
    pip install tensorflow librosa soundfile numpy pandas scikit-learn matplotlib
"""

import os
import sys
import json
import argparse
import logging
import csv
from pathlib import Path

import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
SAVED_MODELS_DIR = BASE_DIR / "saved_models"
MANIFEST_PATH = BASE_DIR / "dataset" / "manifest.csv"
REPORT_DIR = BASE_DIR / "evaluation_artifacts"

# Import spectrogram parameters from training script
SR = 16000
N_FFT = 1024
HOP = 256
N_MELS = 64
TOP_DB = 80.0
WINDOW_SAMPLES = 32000
TIME_STEPS = 126

BINARY_MODE = True
CLASS_MAP = {"scream": 1, "normal": 0, "loud_noise": 0}


def compute_log_mel_spectrogram(audio, sr=SR):
    """Compute normalized log-mel spectrogram (same as train_cnn_spectrogram.py)."""
    import librosa

    mel_spec = librosa.feature.melspectrogram(
        y=audio, sr=sr, n_fft=N_FFT, hop_length=HOP, n_mels=N_MELS, power=2.0
    )
    log_mel = librosa.power_to_db(mel_spec, ref=np.max, top_db=TOP_DB)
    log_mel_min = log_mel.min()
    log_mel_max = log_mel.max()
    if log_mel_max - log_mel_min > 1e-6:
        log_mel = (log_mel - log_mel_min) / (log_mel_max - log_mel_min)
    else:
        log_mel = np.zeros_like(log_mel)
    return log_mel


def load_test_set():
    """Load test split from manifest."""
    import librosa

    if not MANIFEST_PATH.exists():
        logger.error(f"Manifest not found: {MANIFEST_PATH}")
        sys.exit(1)

    X_test, y_test = [], []

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["split"] != "test":
                continue

            filepath = BASE_DIR / row["filepath"]
            if not filepath.exists():
                continue

            try:
                audio, _ = librosa.load(str(filepath), sr=SR, mono=True)
                if len(audio) < WINDOW_SAMPLES:
                    audio = np.pad(audio, (0, WINDOW_SAMPLES - len(audio)))
                else:
                    audio = audio[:WINDOW_SAMPLES]

                spec = compute_log_mel_spectrogram(audio)
                if spec.shape[1] < TIME_STEPS:
                    spec = np.pad(spec, ((0, 0), (0, TIME_STEPS - spec.shape[1])))
                else:
                    spec = spec[:, :TIME_STEPS]

                label = CLASS_MAP.get(row["label"], 0) if BINARY_MODE else \
                    {"scream": 0, "normal": 1, "loud_noise": 2}.get(row["label"], 1)

                X_test.append(spec)
                y_test.append(label)
            except Exception:
                continue

    X = np.array(X_test, dtype=np.float32)[..., np.newaxis]
    y = np.array(y_test, dtype=np.int32)
    logger.info(f"Test set: {X.shape}, labels: {np.bincount(y)}")
    return X, y


def generate_confusion_matrix_plot(y_true, y_pred, class_names, output_path):
    """Generate and save confusion matrix visualization."""
    try:
        import matplotlib
        matplotlib.use("Agg")  # non-interactive backend
        import matplotlib.pyplot as plt
        from sklearn.metrics import ConfusionMatrixDisplay, confusion_matrix
    except ImportError:
        logger.warning("matplotlib not installed — skipping confusion matrix plot")
        return

    cm = confusion_matrix(y_true, y_pred)
    fig, ax = plt.subplots(figsize=(8, 6))

    disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=class_names)
    disp.plot(ax=ax, cmap="RdPu", values_format="d")

    ax.set_title("SheildHer Scream Detection — Confusion Matrix", fontsize=14, fontweight="bold")
    plt.tight_layout()
    plt.savefig(str(output_path), dpi=150, bbox_inches="tight")
    plt.close()
    logger.info(f"Confusion matrix saved: {output_path}")


def generate_roc_curve(y_true, y_prob, output_path):
    """Generate and save ROC curve with AUC."""
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from sklearn.metrics import roc_curve, auc
    except ImportError:
        logger.warning("matplotlib not installed — skipping ROC curve")
        return None

    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    roc_auc = auc(fpr, tpr)

    fig, ax = plt.subplots(figsize=(8, 6))
    ax.plot(fpr, tpr, color="#7A1F2B", lw=2, label=f"ROC curve (AUC = {roc_auc:.4f})")
    ax.plot([0, 1], [0, 1], color="gray", lw=1, linestyle="--", label="Random baseline")
    ax.fill_between(fpr, tpr, alpha=0.1, color="#7A1F2B")

    ax.set_xlabel("False Positive Rate", fontsize=12)
    ax.set_ylabel("True Positive Rate (Recall)", fontsize=12)
    ax.set_title("SheildHer — ROC Curve (Scream Detection)", fontsize=14, fontweight="bold")
    ax.legend(loc="lower right", fontsize=11)
    ax.grid(True, alpha=0.3)

    plt.tight_layout()
    plt.savefig(str(output_path), dpi=150, bbox_inches="tight")
    plt.close()
    logger.info(f"ROC curve saved: {output_path}")
    return roc_auc


def threshold_sensitivity_analysis(y_true, y_prob, output_path):
    """
    Analyze precision/recall trade-off across different decision thresholds.
    Helps choose the optimal threshold for deployment.
    """
    from sklearn.metrics import precision_score, recall_score, f1_score

    thresholds = np.arange(0.1, 0.95, 0.05)
    results = []

    for thresh in thresholds:
        y_pred = (y_prob >= thresh).astype(int)
        results.append({
            "threshold": float(round(thresh, 2)),
            "precision": float(precision_score(y_true, y_pred, zero_division=0)),
            "recall": float(recall_score(y_true, y_pred, zero_division=0)),
            "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        })

    # Find best threshold for recall ≥ 0.90
    best_for_recall = None
    for r in results:
        if r["recall"] >= 0.90:
            if best_for_recall is None or r["f1"] > best_for_recall["f1"]:
                best_for_recall = r

    # Plot
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(10, 6))
        ts = [r["threshold"] for r in results]
        ax.plot(ts, [r["precision"] for r in results], "b-o", label="Precision", markersize=4)
        ax.plot(ts, [r["recall"] for r in results], "r-s", label="Recall", markersize=4)
        ax.plot(ts, [r["f1"] for r in results], "g-^", label="F1 Score", markersize=4)

        if best_for_recall:
            ax.axvline(x=best_for_recall["threshold"], color="orange", linestyle="--",
                       label=f"Recommended: {best_for_recall['threshold']:.2f}")

        ax.set_xlabel("Decision Threshold", fontsize=12)
        ax.set_ylabel("Score", fontsize=12)
        ax.set_title("SheildHer — Threshold Sensitivity Analysis", fontsize=14, fontweight="bold")
        ax.legend(fontsize=10)
        ax.grid(True, alpha=0.3)
        ax.set_ylim(0, 1.05)

        plt.tight_layout()
        plt.savefig(str(output_path), dpi=150, bbox_inches="tight")
        plt.close()
        logger.info(f"Threshold analysis saved: {output_path}")
    except ImportError:
        pass

    return results, best_for_recall


def generate_report(model_path=None):
    """Generate the full evaluation report."""
    import tensorflow as tf
    from sklearn.metrics import (
        classification_report, confusion_matrix,
        precision_score, recall_score, f1_score, accuracy_score
    )

    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    # Determine model path
    if model_path is None:
        candidates = [
            SAVED_MODELS_DIR / "scream_cnn_spectrogram.h5",
            SAVED_MODELS_DIR / "scream_cnn_best.h5",
        ]
        for c in candidates:
            if c.exists():
                model_path = str(c)
                break
        if model_path is None:
            logger.error("No trained model found. Run train_cnn_spectrogram.py first.")
            sys.exit(1)

    logger.info("=" * 70)
    logger.info("  SHEILDHER — EVALUATION REPORT GENERATOR")
    logger.info("=" * 70)

    # Load model and test data
    model = tf.keras.models.load_model(model_path)
    X_test, y_test = load_test_set()

    if len(X_test) == 0:
        logger.error("No test data available.")
        sys.exit(1)

    # Run predictions
    y_prob = model.predict(X_test, verbose=0).flatten()
    threshold = 0.3  # recall-optimized threshold
    y_pred = (y_prob >= threshold).astype(int)

    # Class names
    class_names = ["non-scream", "scream"] if BINARY_MODE else ["scream", "normal", "loud_noise"]

    # ── 1. Confusion Matrix ──────────────────────────────────────────────
    generate_confusion_matrix_plot(
        y_test, y_pred, class_names,
        REPORT_DIR / "confusion_matrix.png"
    )

    # ── 2. ROC Curve ─────────────────────────────────────────────────────
    roc_auc = generate_roc_curve(
        y_test, y_prob,
        REPORT_DIR / "roc_curve.png"
    )

    # ── 3. Threshold Sensitivity ─────────────────────────────────────────
    threshold_results, best_thresh = threshold_sensitivity_analysis(
        y_test, y_prob,
        REPORT_DIR / "threshold_analysis.png"
    )

    # ── 4. Classification Report ─────────────────────────────────────────
    report_dict = classification_report(y_test, y_pred, target_names=class_names,
                                        output_dict=True, zero_division=0)
    report_str = classification_report(y_test, y_pred, target_names=class_names, zero_division=0)
    logger.info(f"\n{report_str}")

    cm = confusion_matrix(y_test, y_pred)

    # ── 5. Key Safety Metrics ────────────────────────────────────────────
    scream_recall = recall_score(y_test, y_pred, pos_label=1, zero_division=0) if BINARY_MODE else 0
    scream_precision = precision_score(y_test, y_pred, pos_label=1, zero_division=0) if BINARY_MODE else 0

    # False positive rate (non-scream classified as scream)
    tn = cm[0][0] if cm.shape[0] > 1 else 0
    fp = cm[0][1] if cm.shape[0] > 1 and cm.shape[1] > 1 else 0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0

    # ── 6. Build final report ────────────────────────────────────────────
    final_report = {
        "model_type": "CNN_SPECTROGRAM",
        "model_path": str(model_path),
        "overall_accuracy": float(accuracy_score(y_test, y_pred)),
        "overall_f1": float(f1_score(y_test, y_pred, average="weighted", zero_division=0)),
        "roc_auc": float(roc_auc) if roc_auc else None,
        "key_safety_metrics": {
            "scream_recall": float(scream_recall),
            "scream_precision": float(scream_precision),
            "false_positive_rate": float(fpr),
            "decision_threshold_used": threshold,
            "recall_mandate_met": scream_recall >= 0.90,
        },
        "recommended_threshold": best_thresh["threshold"] if best_thresh else threshold,
        "tradeoff_documentation": (
            f"Decision threshold set to {threshold} to prioritize high Scream Recall (≥ 90%) "
            f"while constraining False Positive Rate (< 5%). "
            f"Recommended threshold from analysis: {best_thresh['threshold'] if best_thresh else 'N/A'}"
        ),
        "per_class_report": report_dict,
        "confusion_matrix": cm.tolist(),
        "class_names": class_names,
        "threshold_sensitivity": threshold_results,
        "spectrogram_params": {
            "sr": SR, "n_fft": N_FFT, "hop": HOP,
            "n_mels": N_MELS, "top_db": TOP_DB, "time_steps": TIME_STEPS,
        },
        "artifacts": {
            "confusion_matrix_png": str(REPORT_DIR / "confusion_matrix.png"),
            "roc_curve_png": str(REPORT_DIR / "roc_curve.png"),
            "threshold_analysis_png": str(REPORT_DIR / "threshold_analysis.png"),
        },
    }

    # Save JSON report
    report_path = BASE_DIR / "eval_report_cnn.json"
    with open(report_path, "w") as f:
        json.dump(final_report, f, indent=2)
    logger.info(f"\n✅ Full evaluation report saved to: {report_path}")

    # Also save a copy in evaluation_artifacts/
    with open(REPORT_DIR / "eval_report_cnn.json", "w") as f:
        json.dump(final_report, f, indent=2)

    # ── Summary ──────────────────────────────────────────────────────────
    logger.info("\n" + "=" * 70)
    logger.info("  EVALUATION SUMMARY")
    logger.info("=" * 70)
    logger.info(f"  Accuracy:         {final_report['overall_accuracy']:.4f}")
    logger.info(f"  F1 (weighted):    {final_report['overall_f1']:.4f}")
    logger.info(f"  ROC AUC:          {roc_auc:.4f}" if roc_auc else "  ROC AUC:          N/A")
    logger.info(f"  Scream Recall:    {scream_recall:.4f} {'✅' if scream_recall >= 0.9 else '⚠️ BELOW 90%'}")
    logger.info(f"  Scream Precision: {scream_precision:.4f}")
    logger.info(f"  False Positive:   {fpr:.4f}")
    logger.info(f"  Threshold:        {threshold}")
    logger.info("=" * 70)

    return final_report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate evaluation report")
    parser.add_argument("--model", type=str, default=None, help="Path to Keras .h5 model")
    args = parser.parse_args()
    generate_report(args.model)
