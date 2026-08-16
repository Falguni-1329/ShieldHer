"""
SheildHer Phase 5 — Crime Hotspot Prediction Pipeline
Step 4: cluster.py

DBSCAN spatial clustering on geocoded incident locations / centroids to identify hotspot clusters.
Demo datasets are clearly labeled as "DEMO DATA, not representative of India".
"""

import os
import sys
import logging
import joblib
import pandas as pd
import numpy as np
from sklearn.cluster import DBSCAN

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FEATURES_DIR = os.path.join(BASE_DIR, "features")
MODELS_DIR = os.path.join(BASE_DIR, "saved_models")

def run_dbscan_clustering():
    os.makedirs(MODELS_DIR, exist_ok=True)
    logger.info("=" * 75)
    logger.info("  SHEILDHER PHASE 5: DBSCAN SPATIAL HOTSPOT CLUSTERING")
    logger.info("=" * 75)

    feat_path = os.path.join(FEATURES_DIR, "engineered_features.csv")
    if not os.path.exists(feat_path):
        logger.error(f"Features dataset not found: {feat_path}. Run feature_engineer.py first.")
        sys.exit(1)

    df = pd.read_csv(feat_path)
    logger.info(f"Loaded feature records: {len(df):,}")

    # Convert Lat / Lng to Radians for Haversine Metric (Earth Radius ~ 6371km)
    coords = np.radians(df[['latitude', 'longitude']].values)
    kms_per_radian = 6371.0088
    
    # DBSCAN: 15km epsilon radius, min_samples = 3
    epsilon_km = 15.0
    db = DBSCAN(eps=epsilon_km / kms_per_radian, min_samples=3, metric='haversine')
    df['cluster_id'] = db.fit_predict(coords)

    num_clusters = len(set(df['cluster_id'])) - (1 if -1 in df['cluster_id'] else 0)
    logger.info(f"DBSCAN identified {num_clusters} spatial crime hotspot clusters (Epsilon: 15km).")

    # Flag Demo Data Output Clearly
    demo_count = df['is_demo'].sum()
    if demo_count > 0:
        logger.info(f"⚠️ Note: {demo_count} records derived from DEMO DATA (not representative of India).")

    # Save cluster models & dataset with cluster IDs
    cluster_out = os.path.join(FEATURES_DIR, "clustered_features.csv")
    df.to_csv(cluster_out, index=False)

    model_out = os.path.join(MODELS_DIR, "dbscan_cluster_model.pkl")
    joblib.dump(db, model_out)
    logger.info(f"Saved DBSCAN cluster model to: {model_out}")
    logger.info("=" * 75 + "\n")

if __name__ == '__main__':
    run_dbscan_clustering()
