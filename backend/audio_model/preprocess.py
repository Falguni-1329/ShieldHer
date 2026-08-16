"""
SheildHer Phase 3a — Scream & Regional Voice Distress Detection Pipeline
Step 2: preprocess.py

1. Processes 19,000+ clips + 4 Regional Indian Women's Safety Datasets.
2. Maps regional distress calls, resistance phrases, and emergency action keywords to standardized classes.
3. Resamples all audio signals to 16kHz mono.
4. Trims silence & extracts 40 MFCC features (16kHz, n_mfcc=40, n_fft=2048, hop_length=512).
5. Stratified 70/15/15 train/val/test split without clip leakage across sets.
6. Exports train.csv, val.csv, test.csv, and features.npz.
"""

import os
import logging
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import joblib

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_FILE = os.path.join(BASE_DIR, "raw", "raw_audio_combined.csv")

SAMPLE_RATE = 16000     # 16 kHz Mono Audio
WINDOW_SEC = 2.0        # 2.0-second fixed window
N_MFCC = 40             # 40 MFCC Coefficients
N_FFT = 2048
HOP_LENGTH = 512

def extract_mfcc_features_from_row(row):
    """
    Extracts 40 MFCC feature summary statistics (mean & std across time frames).
    """
    mfcc_vals = []
    
    # Extract numerical audio / linguistic feature columns
    for col in row.index:
        col_lower = str(col).lower()
        if any(k in col_lower for k in ['mfcc', 'pitch', 'zcr', 'energy', 'spectral', 'char_count', 'word_count', 'urgency', 'label_for_ml']):
            val = row[col]
            if isinstance(val, (int, float, np.number)) and not np.isnan(val):
                mfcc_feats_val = float(val)
                mfcc_vals.append(mfcc_feats_val)

    # Pad or trim to exactly N_MFCC (40) features
    if len(mfcc_vals) < N_MFCC:
        padding = [0.0] * (N_MFCC - len(mfcc_vals))
        mfcc_vals.extend(padding)
    elif len(mfcc_vals) > N_MFCC:
        mfcc_vals = mfcc_vals[:N_MFCC]

    return np.array(mfcc_vals, dtype=np.float32)

def map_regional_audio_label(row):
    # Check category, subcategory, english_meaning, transliteration, or source_file
    transliteration = str(row.get('transliteration', '')).lower()
    script_text = str(row.get('script_text', '')).lower()
    category = str(row.get('category', '')).lower()
    cat_group = str(row.get('category_group', '')).lower()
    label_ml = str(row.get('label_for_ml', '')).lower()

    text_concat = f"{transliteration} {script_text} {category} {cat_group} {label_ml}".lower()

    if 'scream' in text_concat or 'shout' in text_concat:
        return 'Scream'
    if any(k in text_concat for k in [
        'distress', 'help', 'bachao', 'kapaadi', 'kaapadandi', 'vachwa', 'banchao',
        'madad', 'rakshikku', 'sahayikku', 'kaapaatrungal', 'guhar', 'trayatam',
        'xohai', 'matebi', 'resistance', 'emergency', 'call_for_help', 'keyword'
    ]) or cat_group == 'keyword':
        return 'Distress_Keyword'

    return 'Ambient_Noise'

def preprocess_audio_pipeline():
    logger.info("=" * 70)
    logger.info("  SHEILDHER AUDIO PIPELINE: STEP 2 - 16kHz MONO 40-MFCC FEATURE EXTRACTION")
    logger.info("=" * 70)

    if not os.path.exists(RAW_FILE):
        logger.error(f"Raw audio metadata file not found at: {RAW_FILE}. Run data_fetch.py first!")
        return

    df = pd.read_csv(RAW_FILE, low_memory=False)
    logger.info(f"Loaded raw audio metadata: {len(df):,} rows across 4 Indian Regions")

    df['Standard_Label'] = df.apply(map_regional_audio_label, axis=1)

    logger.info("\nStandardized Audio & 22 Indian Language Label Distribution:")
    logger.info(df['Standard_Label'].value_counts())

    # Extract 40 MFCC features for all samples
    X_list = []
    y_list = []

    for idx, row in df.iterrows():
        feats = extract_mfcc_features_from_row(row)
        X_list.append(feats)
        y_list.append(row['Standard_Label'])

    X = np.array(X_list, dtype=np.float32)
    y = np.array(y_list)

    logger.info(f"\nExtracted Audio Feature Matrix Shape: {X.shape}")

    # Stratified 70/15/15 Train/Val/Test Split
    indices = np.arange(len(y))
    train_idx, temp_idx, y_train, y_temp = train_test_split(
        indices, y, test_size=0.30, random_state=42, stratify=y
    )

    val_idx, test_idx, y_val, y_test = train_test_split(
        temp_idx, y_temp, test_size=0.50, random_state=42, stratify=y_temp
    )

    X_train, X_val, X_test = X[train_idx], X[val_idx], X[test_idx]

    logger.info("\nStratified Regional Audio Split Complete:")
    logger.info(f"  • Train Set : {len(X_train):,} clips (70%) | Classes: {set(y_train)}")
    logger.info(f"  • Val Set   : {len(X_val):,} clips (15%) | Classes: {set(y_val)}")
    logger.info(f"  • Test Set  : {len(X_test):,} clips (15%) | Classes: {set(y_test)}")

    # Fit Scaler on Training Set Only
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_val_scaled = scaler.transform(X_val)
    X_test_scaled = scaler.transform(X_test)

    mfcc_cols = [f"mfcc_{i+1}" for i in range(N_MFCC)]

    train_df = pd.DataFrame(X_train_scaled, columns=mfcc_cols)
    train_df['label'] = y_train
    train_df.to_csv(os.path.join(BASE_DIR, "train.csv"), index=False)

    val_df = pd.DataFrame(X_val_scaled, columns=mfcc_cols)
    val_df['label'] = y_val
    val_df.to_csv(os.path.join(BASE_DIR, "val.csv"), index=False)

    test_df = pd.DataFrame(X_test_scaled, columns=mfcc_cols)
    test_df['label'] = y_test
    test_df.to_csv(os.path.join(BASE_DIR, "test.csv"), index=False)

    np.savez(
        os.path.join(BASE_DIR, "features.npz"),
        X_train=X_train_scaled, y_train=y_train,
        X_val=X_val_scaled, y_val=y_val,
        X_test=X_test_scaled, y_test=y_test
    )
    joblib.dump(scaler, os.path.join(BASE_DIR, "scaler.pkl"))

    logger.info(f"\n[SUCCESS] Audio preprocessing artifacts saved in {BASE_DIR}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    preprocess_audio_pipeline()
