"""
SheildHer Phase 2 — Motion Anomaly Detection Pipeline
Step 2: preprocess.py

1. 2-second sliding windows (50Hz = 100 samples per window), 50% overlap (step = 50)
2. Per-window feature extraction across axes:
   - mean, std, min, max, energy, jerk
3. Emergency-Preserving Window Labeling (Shake > Fall > Panic > Normal)
4. Train/Val/Test split (70/15/15) stratified by Label.
5. Saves train.csv, val.csv, test.csv in backend/motion_model/
"""

import os
import logging
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
import joblib

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_FILE = os.path.join(BASE_DIR, "raw", "raw_motion_combined.csv")

WINDOW_SIZE = 100  # 2 seconds @ 50 Hz = 100 samples
STEP_SIZE = 50     # 50% overlap = 50 samples step

def compute_window_features(window_data):
    """
    Extracts statistical & domain features from a (100, N_channels) sensor window:
    - mean, std, min, max, energy, jerk (mean diff) per channel
    """
    features = []
    
    for col_idx in range(window_data.shape[1]):
        signal = window_data[:, col_idx]
        
        mean_val = np.mean(signal)
        std_val = np.std(signal)
        min_val = np.min(signal)
        max_val = np.max(signal)
        energy_val = np.sum(signal ** 2) / len(signal)
        jerk_val = np.mean(np.abs(np.diff(signal))) if len(signal) > 1 else 0.0
        
        features.extend([mean_val, std_val, min_val, max_val, energy_val, jerk_val])
        
    return np.array(features)

def assign_emergency_priority_label(window_labels):
    """
    Emergency-preserving label priority rule:
    If a window contains any emergency signal (Shake/Fall/Panic), label it as emergency
    rather than swallowing it with Normal background noise.
    Priority: Shake > Fall > Panic > Normal
    """
    label_set = set(window_labels)
    if 'Shake' in label_set:
        return 'Shake'
    if 'Fall' in label_set:
        return 'Fall'
    if 'Panic' in label_set:
        return 'Panic'
    return 'Normal'

def preprocess_and_window():
    logger.info("=" * 70)
    logger.info("  SHEILDHER MOTION PIPELINE: STEP 2 - WINDOWING & FEATURE EXTRACTION")
    logger.info("=" * 70)

    if not os.path.exists(RAW_FILE):
        logger.error(f"Raw file not found: {RAW_FILE}. Run data_fetch.py first!")
        return

    df = pd.read_csv(RAW_FILE, low_memory=False)
    logger.info(f"Loaded raw dataset for preprocessing: {len(df):,} rows")

    # Map labels to standardized categories: Shake, Fall, Panic, Normal
    label_col = [c for c in ['Target_Motion', 'Activity_Label', 'Label', 'label', 'activity'] if c in df.columns][0]
    
    def map_class(val):
        v = str(val).lower()
        if 'shake' in v:
            return 'Shake'
        if 'fall' in v:
            return 'Fall'
        if any(w in v for w in ['panic', 'struggle', 'jerk', 'run', 'emergency']):
            return 'Panic'
        return 'Normal'

    df['Standard_Label'] = df[label_col].apply(map_class)
    logger.info("Standardized Sample Label Distribution:")
    logger.info(df['Standard_Label'].value_counts())

    # Subject ID handling
    if 'subject_id' not in df.columns and 'Subject' not in df.columns:
        df['subject_id'] = (np.arange(len(df)) // 1000) + 1
    else:
        sub_col = 'subject_id' if 'subject_id' in df.columns else 'Subject'
        df['subject_id'] = df[sub_col]

    # Select numerical sensor channels
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    sensor_cols = [c for c in numeric_cols if c not in ['subject_id', 'Target_Emergency_SOS', 'cluster_id']]
    
    if len(sensor_cols) < 3:
        sensor_cols = ['Accel_Magnitude', 'Gyro_Magnitude', 'Shake_Frequency_Hz', 'Step_Rate_Hz']
        sensor_cols = [c for c in sensor_cols if c in df.columns]

    logger.info(f"Sensor channels selected ({len(sensor_cols)}): {sensor_cols[:10]}... ({len(sensor_cols)} total)")

    sensor_values = df[sensor_cols].fillna(0).values
    labels = df['Standard_Label'].values
    subject_ids = df['subject_id'].values

    # Extract 2-second windows with 50% overlap
    X_windows_features = []
    X_windows_raw = []
    y_windows = []

    n_samples = len(df)
    for start in range(0, n_samples - WINDOW_SIZE + 1, STEP_SIZE):
        end = start + WINDOW_SIZE
        window_raw = sensor_values[start:end]
        window_labels = labels[start:end]

        feats = compute_window_features(window_raw)
        priority_label = assign_emergency_priority_label(window_labels)

        X_windows_features.append(feats)
        X_windows_raw.append(window_raw)
        y_windows.append(priority_label)

    X_feats = np.array(X_windows_features)
    X_raw = np.array(X_windows_raw)
    y = np.array(y_windows)

    logger.info(f"\nWindowing Complete: Created {len(X_feats):,} windows")
    logger.info("Window Priority Label Distribution:")
    label_series = pd.Series(y)
    logger.info(label_series.value_counts())

    # Stratified Train/Val/Test Split (70% Train, 15% Val, 15% Test)
    indices = np.arange(len(y))
    train_idx, temp_idx, y_train, y_temp = train_test_split(
        indices, y, test_size=0.30, random_state=42, stratify=y
    )

    val_idx, test_idx, y_val, y_test = train_test_split(
        temp_idx, y_temp, test_size=0.50, random_state=42, stratify=y_temp
    )

    X_train_f, X_val_f, X_test_f = X_feats[train_idx], X_feats[val_idx], X_feats[test_idx]
    X_train_r, X_val_r, X_test_r = X_raw[train_idx], X_raw[val_idx], X_raw[test_idx]

    logger.info("\nStratified Multi-Class Split Complete:")
    logger.info(f"  • Train Set : {len(X_train_f):,} windows (70%) | Classes: {set(y_train)}")
    logger.info(f"  • Val Set   : {len(X_val_f):,} windows (15%) | Classes: {set(y_val)}")
    logger.info(f"  • Test Set  : {len(X_test_f):,} windows (15%) | Classes: {set(y_test)}")

    # Fit Scaler on Training Set Features Only
    scaler = StandardScaler()
    X_train_f_scaled = scaler.fit_transform(X_train_f)
    X_val_f_scaled = scaler.transform(X_val_f)
    X_test_f_scaled = scaler.transform(X_test_f)

    # Save feature headers & datasets
    feature_names = []
    for col in sensor_cols:
        for stat in ['mean', 'std', 'min', 'max', 'energy', 'jerk']:
            feature_names.append(f"{col}_{stat}")

    train_df = pd.DataFrame(X_train_f_scaled, columns=feature_names)
    train_df['label'] = y_train
    train_df.to_csv(os.path.join(BASE_DIR, "train.csv"), index=False)

    val_df = pd.DataFrame(X_val_f_scaled, columns=feature_names)
    val_df['label'] = y_val
    val_df.to_csv(os.path.join(BASE_DIR, "val.csv"), index=False)

    test_df = pd.DataFrame(X_test_f_scaled, columns=feature_names)
    test_df['label'] = y_test
    test_df.to_csv(os.path.join(BASE_DIR, "test.csv"), index=False)

    # Save raw arrays for 1D-CNN / LSTM training & scaler artifact
    np.savez(
        os.path.join(BASE_DIR, "raw_sequences.npz"),
        X_train_r=X_train_r, y_train=y_train,
        X_val_r=X_val_r, y_val=y_val,
        X_test_r=X_test_r, y_test=y_test
    )
    joblib.dump(scaler, os.path.join(BASE_DIR, "scaler.pkl"))

    logger.info(f"\n[SUCCESS] Preprocessing artifacts saved in {BASE_DIR}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    preprocess_and_window()
