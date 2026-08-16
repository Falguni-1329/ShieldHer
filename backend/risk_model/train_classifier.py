"""
SheildHer Phase 5 — Crime Hotspot Prediction Pipeline
Step 5: train_classifier.py

Trains XGBoost & Random Forest Classifiers for Low (0) / Medium (1) / High (2) Risk Level Prediction.
Uses TIME-BASED TRAIN/TEST SPLIT (Train: Years 2001-2020, Test: Years 2021-2022) to evaluate forecasting ability.
"""

import os
import sys
import logging
import joblib
import pandas as pd
import numpy as np

from sklearn.ensemble import RandomForestClassifier
try:
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FEATURES_DIR = os.path.join(BASE_DIR, "features")
MODELS_DIR = os.path.join(BASE_DIR, "saved_models")

def train_risk_classifiers():
    os.makedirs(MODELS_DIR, exist_ok=True)
    logger.info("=" * 75)
    logger.info("  SHEILDHER PHASE 5: XGBOOST & RANDOM FOREST RISK MODEL TRAINING")
    logger.info("=" * 75)

    clust_path = os.path.join(FEATURES_DIR, "clustered_features.csv")
    if not os.path.exists(clust_path):
        logger.error(f"Clustered features not found: {clust_path}. Run cluster.py first.")
        sys.exit(1)

    df = pd.read_csv(clust_path)
    logger.info(f"Loaded dataset: {len(df):,} records spanning years {df['year'].min()} to {df['year'].max()}")

    # TIME-BASED SPLIT (Train <= 2020, Test >= 2021)
    split_year = 2020
    train_df = df[df['year'] <= split_year]
    test_df = df[df['year'] > split_year]

    logger.info(f"Time-Based Split -> Train Set (2001-{split_year}): {len(train_df):,} rows | Test Set ({split_year+1}-2022): {len(test_df):,} rows")

    feature_cols = ['latitude', 'longitude', 'severe_crime_ratio', 'crime_density_score', 'crime_3yr_trend', 'night_risk_skew', 'cluster_id']
    X_train, y_train = train_df[feature_cols], train_df['risk_class']
    X_test, y_test = test_df[feature_cols], test_df['risk_class']

    # Candidate A: Random Forest Baseline
    rf_model = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
    rf_model.fit(X_train, y_train)
    rf_acc = rf_model.score(X_test, y_test)
    logger.info(f"Candidate A (Random Forest) Time-Split Test Accuracy: {rf_acc * 100:.2f}%")

    winning_model = rf_model
    model_name = "RandomForest"

    # Candidate B: XGBoost Classifier
    if HAS_XGBOOST:
        try:
            xgb_model = XGBClassifier(n_estimators=100, max_depth=6, learning_rate=0.1, random_state=42)
            xgb_model.fit(X_train, y_train)
            xgb_acc = xgb_model.score(X_test, y_test)
            logger.info(f"Candidate B (XGBoost Classifier) Time-Split Test Accuracy: {xgb_acc * 100:.2f}%")

            if xgb_acc >= rf_acc:
                winning_model = xgb_model
                model_name = "XGBoost"
        except Exception as e:
            logger.warning(f"XGBoost training exception: {e}")

    logger.info(f"\n🏆 WINNER: {model_name} Risk Classifier Architecture")

    # Save Models & Split Datasets for Evaluation
    joblib.dump(winning_model, os.path.join(MODELS_DIR, "hotspot_risk_model.pkl"))
    test_df.to_csv(os.path.join(FEATURES_DIR, "test_split_dataset.csv"), index=False)
    
    logger.info(f"Saved winning model to: {os.path.join(MODELS_DIR, 'hotspot_risk_model.pkl')}")
    logger.info("=" * 75 + "\n")

if __name__ == '__main__':
    train_risk_classifiers()
