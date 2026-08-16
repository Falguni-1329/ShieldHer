"""
Evaluates the trained scream classifier on the test split.
Prints precision/recall/F1. Recall on 'scream' class is the key metric.
Run after train_scream_classifier.py.
"""

import os
import numpy as np
import tensorflow as tf
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
import pandas as pd

DATASET_DIR   = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dataset")
MODEL_PATH    = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "saved_models", "scream_classifier.h5"
)
FEATURES_FILE = os.path.join(DATASET_DIR, "features.npz")

LABEL_NAMES   = ["Non-Scream", "Scream"]
# Confidence threshold used in ScreamDetector.kt (must match)
THRESHOLD     = 0.75


def evaluate():
    if not os.path.exists(MODEL_PATH):
        print("Model not found. Run train_scream_classifier.py first.")
        return

    data = np.load(FEATURES_FILE)
    X, y = data["X"], data["y"]
    _, X_test, _, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    model = tf.keras.models.load_model(MODEL_PATH)
    proba = model.predict(X_test)

    # Apply threshold (same as ScreamDetector.kt SCREAM_CONFIDENCE_THRESHOLD = 0.75)
    y_pred = (proba[:, 1] >= THRESHOLD).astype(int)

    print(f"\n=== Evaluation with confidence threshold = {THRESHOLD} ===")
    print(classification_report(y_test, y_pred, target_names=LABEL_NAMES))

    print("=== Confusion Matrix ===")
    cm = confusion_matrix(y_test, y_pred)
    print(pd.DataFrame(cm, index=LABEL_NAMES, columns=LABEL_NAMES))

    # KEY: Recall on Scream class must be > 0.85
    recall_scream = cm[1, 1] / cm[1].sum() if cm[1].sum() > 0 else 0
    print(f"\nRecall (Scream): {recall_scream:.2%}  ← must be > 0.85 for deployment")


if __name__ == "__main__":
    evaluate()
