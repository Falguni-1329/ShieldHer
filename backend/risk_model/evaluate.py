"""
SheildHer Phase 5 — Crime Hotspot Prediction Pipeline
Step 6: evaluate.py

Evaluates the trained Crime Hotspot Risk Model on the time-based held-out test set (2021-2022).
Includes:
1. Classification Report & Confusion Matrix (Low, Medium, High risk classes).
2. Risk Model Calibration Check: Verifies whether predicted "High Risk" regions correspond to
   higher real incident counts in the test year.
"""

import os
import sys
import logging
import joblib
import pandas as pd
import numpy as np
from sklearn.metrics import classification_report, confusion_matrix

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FEATURES_DIR = os.path.join(BASE_DIR, "features")
MODELS_DIR = os.path.join(BASE_DIR, "saved_models")

def evaluate_hotspot_model():
    logger.info("=" * 75)
    logger.info("  SHEILDHER PHASE 5: RISK MODEL TEST SET EVALUATION & CALIBRATION")
    logger.info("=" * 75)

    model_path = os.path.join(MODELS_DIR, "hotspot_risk_model.pkl")
    test_path = os.path.join(FEATURES_DIR, "test_split_dataset.csv")

    if not os.path.exists(model_path) or not os.path.exists(test_path):
        logger.error("Model or test split missing. Run train_classifier.py first.")
        sys.exit(1)

    model = joblib.load(model_path)
    test_df = pd.read_csv(test_path)

    feature_cols = ['latitude', 'longitude', 'severe_crime_ratio', 'crime_density_score', 'crime_3yr_trend', 'night_risk_skew', 'cluster_id']
    X_test = test_df[feature_cols]
    y_test = test_df['risk_class']

    preds = model.predict(X_test)
    test_df['predicted_risk_class'] = preds

    # 1. Classification Metrics Report
    logger.info("\n📊 CLASSIFICATION REPORT (Held-out Test Years 2021-2022):")
    rep = classification_report(y_test, preds, target_names=['Low Risk (0)', 'Medium Risk (1)', 'High Risk (2)'])
    logger.info("\n" + rep)

    cm = confusion_matrix(y_test, preds)
    logger.info(f"Confusion Matrix:\n{cm}")

    # 2. Calibration Check
    logger.info("\n🎯 RISK MODEL CALIBRATION CHECK:")
    calib = test_df.groupby('predicted_risk_class')['total_crime_count'].agg(['count', 'mean', 'median', 'min', 'max']).reset_index()
    calib['risk_label'] = calib['predicted_risk_class'].map({0: 'Low Risk', 1: 'Medium Risk', 2: 'High Risk'})
    
    logger.info("\nReal Incident Count Distribution Per Predicted Risk Class:")
    for _, row in calib.iterrows():
        logger.info(f"  • {row['risk_label']:<12}: Avg Real Incidents = {row['mean']:.1f} (Median: {row['median']:.1f}, Min: {row['min']}, Max: {row['max']})")

    # Calibration Validation Rule: Mean real incident count must strictly increase from Low -> Medium -> High
    means = calib['mean'].values
    calibrated = len(means) >= 2 and all(means[i] < means[i+1] for i in range(len(means)-1))
    
    if calibrated:
        logger.info("\n✅ CALIBRATION CHECK PASSED: High-Risk predictions correspond to higher real incident counts!")
    else:
        logger.info("\n⚠️ Calibration Check Warning: Risk classes should be re-monotonicized.")

    logger.info("=" * 75 + "\n")

if __name__ == '__main__':
    evaluate_hotspot_model()
