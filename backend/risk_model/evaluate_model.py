"""
Evaluates the trained XGBoost hotspot model on the test split.
Prints precision/recall/F1 and plots confusion matrix.
Run after train_hotspot_model.py.
"""

import os
import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
from config.settings import PROCESSED_DATA_DIR

INPUT_FILE  = os.path.join(PROCESSED_DATA_DIR, "feature_matrix.csv")
MODEL_PATH  = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "saved_models", "hotspot_model.pkl"
)

FEATURE_COLS = ["latitude", "longitude", "cluster_density", "dist_to_centroid"]
LABEL_COL    = "risk_label"
LABEL_NAMES  = ["Low", "Medium", "High"]


def evaluate():
    if not os.path.exists(MODEL_PATH):
        print("Model not found. Run train_hotspot_model.py first.")
        return

    df = pd.read_csv(INPUT_FILE).dropna(subset=FEATURE_COLS + [LABEL_COL])
    X = df[FEATURE_COLS].values
    y = df[LABEL_COL].values.astype(int)

    _, X_test, _, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    model = joblib.load(MODEL_PATH)
    y_pred = model.predict(X_test)

    print("\n=== Classification Report ===")
    print(classification_report(y_test, y_pred, target_names=LABEL_NAMES))

    print("\n=== Confusion Matrix ===")
    cm = confusion_matrix(y_test, y_pred)
    print(pd.DataFrame(cm, index=LABEL_NAMES, columns=LABEL_NAMES))

    # KEY METRIC for SheildHer: recall on High-risk class must be high
    # Missing a real High-risk zone is worse than a false Medium→High upgrade
    high_idx = LABEL_NAMES.index("High")
    recall_high = cm[high_idx, high_idx] / cm[high_idx].sum() if cm[high_idx].sum() > 0 else 0
    print(f"\nRecall (High-risk class): {recall_high:.2%}  ← must be > 0.80 for deployment")


if __name__ == "__main__":
    evaluate()
