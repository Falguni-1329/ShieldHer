"""
Feature engineering for crime-risk hotspot model.
Runs after clean_merge_datasets.py to produce the final training-ready CSV.

Steps:
  1. Load cleaned crime_data.csv
  2. Run DBSCAN to cluster crime locations into hotspot zones
  3. For each row, compute distance to its nearest cluster centroid
  4. Add cluster density (number of crimes in that cluster) as a feature
  5. Label risk level: Low / Medium / High based on cluster density percentiles
  6. Save feature_matrix.csv for model training
"""

import os
import pandas as pd
import numpy as np
from sklearn.cluster import DBSCAN
from sklearn.preprocessing import StandardScaler
import joblib
from config.settings import PROCESSED_DATA_DIR

INPUT_FILE  = os.path.join(PROCESSED_DATA_DIR, "crime_data.csv")
OUTPUT_FILE = os.path.join(PROCESSED_DATA_DIR, "feature_matrix.csv")
SCALER_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "saved_models", "scaler.pkl"
)

# DBSCAN params — tuned for ~500m clusters in urban India
DBSCAN_EPS_KM   = 0.5    # ~500 metres in degree-space
DBSCAN_MIN_PTS  = 5      # minimum crimes to form a cluster


def run_dbscan(df: pd.DataFrame) -> pd.DataFrame:
    """Cluster crime lat/lng with DBSCAN. Assigns cluster_id per row."""
    coords = df[["latitude", "longitude"]].dropna().values
    # Convert km eps to approximate degrees (1 deg ≈ 111 km)
    eps_deg = DBSCAN_EPS_KM / 111.0
    db = DBSCAN(eps=eps_deg, min_samples=DBSCAN_MIN_PTS, metric="euclidean")
    db.fit(coords)
    df = df.copy()
    df["cluster_id"] = db.labels_   # -1 = noise (not in any cluster)
    return df


def add_cluster_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add cluster_density and dist_to_centroid features."""
    # Cluster density = number of crimes in each cluster
    density = df[df["cluster_id"] >= 0].groupby("cluster_id").size().rename("cluster_density")
    df = df.join(density, on="cluster_id")
    df["cluster_density"] = df["cluster_density"].fillna(0)

    # Centroid per cluster
    centroids = (
        df[df["cluster_id"] >= 0]
        .groupby("cluster_id")[["latitude", "longitude"]]
        .mean()
        .rename(columns={"latitude": "centroid_lat", "longitude": "centroid_lng"})
    )
    df = df.join(centroids, on="cluster_id")
    df["centroid_lat"] = df["centroid_lat"].fillna(df["latitude"])
    df["centroid_lng"] = df["centroid_lng"].fillna(df["longitude"])

    df["dist_to_centroid"] = np.sqrt(
        (df["latitude"] - df["centroid_lat"]) ** 2
        + (df["longitude"] - df["centroid_lng"]) ** 2
    )
    return df


def label_risk(df: pd.DataFrame) -> pd.DataFrame:
    """
    Assign risk_label (0=Low, 1=Medium, 2=High) based on cluster_density percentiles.
    Percentile thresholds are intentionally conservative to keep recall high.
    """
    p33 = df["cluster_density"].quantile(0.33)
    p66 = df["cluster_density"].quantile(0.66)

    def _label(density):
        if density <= p33:
            return 0  # Low
        elif density <= p66:
            return 1  # Medium
        else:
            return 2  # High

    df["risk_label"] = df["cluster_density"].apply(_label)
    return df


def run():
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "saved_models"), exist_ok=True)
    df = pd.read_csv(INPUT_FILE)
    df = df.dropna(subset=["latitude", "longitude"])

    df = run_dbscan(df)
    df = add_cluster_features(df)
    df = label_risk(df)

    # Scale features for XGBoost
    feature_cols = ["latitude", "longitude", "cluster_density", "dist_to_centroid"]
    scaler = StandardScaler()
    df[feature_cols] = scaler.fit_transform(df[feature_cols])
    joblib.dump(scaler, SCALER_PATH)

    df.to_csv(OUTPUT_FILE, index=False)
    print(f"Feature matrix saved: {len(df)} rows → {OUTPUT_FILE}")
    print(f"Scaler saved → {SCALER_PATH}")


if __name__ == "__main__":
    run()
