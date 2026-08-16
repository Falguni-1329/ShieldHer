"""
SheildHer — Keras → TensorFlow.js Model Exporter
==================================================

Converts the trained CNN spectrogram model to TF.js format
with optional float16 quantization for minimal browser download size.

Outputs:
    web/models/tfjs_model/model.json       — model topology + weight manifest
    web/models/tfjs_model/group1-shard*.bin — quantized weight shards

Usage:
    python export_tfjs.py
    python export_tfjs.py --quantize float16
    python export_tfjs.py --model saved_models/scream_cnn_spectrogram.h5

Requirements:
    pip install tensorflow tensorflowjs
"""

import os
import sys
import json
import argparse
import logging
import shutil
from pathlib import Path

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
SAVED_MODELS_DIR = BASE_DIR / "saved_models"
WEB_MODELS_DIR = BASE_DIR.parent.parent / "web" / "models" / "tfjs_model"

DEFAULT_MODEL = SAVED_MODELS_DIR / "scream_cnn_spectrogram.h5"
FALLBACK_MODEL = SAVED_MODELS_DIR / "scream_cnn_best.h5"


def export_to_tfjs(model_path, output_dir, quantize="float16"):
    """
    Convert a Keras .h5 model to TensorFlow.js format.

    Args:
        model_path:  Path to the .h5 Keras model
        output_dir:  Directory for TF.js output (model.json + weight shards)
        quantize:    Quantization type: 'float16', 'uint8', or None
    """
    import tensorflow as tf

    # Verify model exists
    if not Path(model_path).exists():
        logger.error(f"Model not found: {model_path}")
        logger.info("Run train_cnn_spectrogram.py first to train the model.")
        sys.exit(1)

    # Load and verify model
    logger.info(f"Loading model from: {model_path}")
    model = tf.keras.models.load_model(str(model_path))
    model.summary(print_fn=logger.info)

    # Verify input shape matches browser expectations
    input_shape = model.input_shape
    expected = (None, 64, 126, 1)
    if input_shape != expected:
        logger.warning(
            f"Input shape {input_shape} doesn't match browser expected {expected}. "
            f"The inferenceWorker.js expects [batch, 64, 126, 1]."
        )

    # Create output directory
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)

    # ── Method 1: Use tensorflowjs_converter Python API ──────────────────
    try:
        import tensorflowjs as tfjs

        logger.info(f"Converting to TF.js format (quantization: {quantize})...")

        if quantize == "float16":
            tfjs.converters.save_keras_model(
                model,
                str(output_path),
                quantization_dtype_map={"float16": "*"},
            )
        elif quantize == "uint8":
            tfjs.converters.save_keras_model(
                model,
                str(output_path),
                quantization_dtype_map={"uint8": "*"},
            )
        else:
            tfjs.converters.save_keras_model(model, str(output_path))

        logger.info(f"✅ TF.js model exported to: {output_path}")

    except ImportError:
        # Fallback: save as SavedModel and use command-line converter
        logger.warning("tensorflowjs package not installed. Falling back to SavedModel export.")
        logger.info("Install it with: pip install tensorflowjs")

        saved_model_dir = SAVED_MODELS_DIR / "temp_saved_model"
        model.save(str(saved_model_dir))

        logger.info(
            f"\nTo convert manually, run:\n"
            f"  tensorflowjs_converter \\\n"
            f"    --input_format=tf_saved_model \\\n"
            f"    --output_format=tfjs_graph_model \\\n"
            f"    --quantize_float16 \\\n"
            f"    {saved_model_dir} \\\n"
            f"    {output_path}\n"
        )
        return

    # ── Verify output ────────────────────────────────────────────────────
    model_json_path = output_path / "model.json"
    if model_json_path.exists():
        with open(model_json_path, "r") as f:
            model_json = json.load(f)

        # Calculate total model size
        total_size = model_json_path.stat().st_size
        for weight_file in output_path.glob("*.bin"):
            total_size += weight_file.stat().st_size

        logger.info(f"\n{'='*50}")
        logger.info(f"  Model topology: {model_json_path}")
        logger.info(f"  Total model size: {total_size / 1024:.1f} KB ({total_size / (1024*1024):.2f} MB)")

        # Check size target
        if total_size > 2 * 1024 * 1024:
            logger.warning(f"  ⚠️  Model exceeds 2MB target! Consider more aggressive quantization.")
        else:
            logger.info(f"  ✅ Model is under 2MB target — good for browser loading!")

        # List output files
        for f in sorted(output_path.iterdir()):
            logger.info(f"  📄 {f.name}: {f.stat().st_size / 1024:.1f} KB")

        logger.info(f"{'='*50}")
    else:
        logger.error("model.json not found in output — conversion may have failed")


def export_mel_filterbank():
    """
    Also export/refresh the mel filterbank JSON alongside the model.
    This is used by the browser's melSpectrogram.js.
    """
    try:
        import librosa
    except ImportError:
        logger.info("librosa not available — skipping mel filterbank export")
        return

    mel_basis = librosa.filters.mel(sr=16000, n_fft=1024, n_mels=64)
    mel_path = WEB_MODELS_DIR.parent / "mel_filterbank.json"

    with open(mel_path, "w") as f:
        json.dump(mel_basis.tolist(), f)

    logger.info(f"Mel filterbank refreshed: {mel_path}")


def main():
    parser = argparse.ArgumentParser(description="Export Keras model to TensorFlow.js")
    parser.add_argument(
        "--model", type=str, default=None,
        help=f"Path to Keras .h5 model (default: {DEFAULT_MODEL})"
    )
    parser.add_argument(
        "--output", type=str, default=None,
        help=f"Output directory for TF.js files (default: {WEB_MODELS_DIR})"
    )
    parser.add_argument(
        "--quantize", type=str, default="float16",
        choices=["float16", "uint8", "none"],
        help="Quantization type (default: float16)"
    )
    args = parser.parse_args()

    # Determine model path
    model_path = args.model
    if model_path is None:
        if DEFAULT_MODEL.exists():
            model_path = str(DEFAULT_MODEL)
        elif FALLBACK_MODEL.exists():
            model_path = str(FALLBACK_MODEL)
        else:
            logger.error(
                f"No trained model found. Expected one of:\n"
                f"  {DEFAULT_MODEL}\n"
                f"  {FALLBACK_MODEL}\n"
                f"Run train_cnn_spectrogram.py first."
            )
            sys.exit(1)

    output_dir = args.output or str(WEB_MODELS_DIR)
    quantize = args.quantize if args.quantize != "none" else None

    logger.info("=" * 70)
    logger.info("  SHEILDHER — Keras → TF.js Model Export")
    logger.info("=" * 70)

    export_to_tfjs(model_path, output_dir, quantize)
    export_mel_filterbank()

    logger.info("\n✅ Export complete. Model is ready for browser inference.")
    logger.info(f"   Location: {output_dir}")
    logger.info(f"   Load in browser: tf.loadLayersModel('/models/tfjs_model/model.json')")


if __name__ == "__main__":
    main()
