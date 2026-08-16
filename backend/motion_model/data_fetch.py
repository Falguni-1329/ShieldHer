"""
SheildHer Phase 2 — Motion Anomaly Detection Pipeline
Step 1: data_fetch.py

Loads raw motion sensor datasets (WISDM, HAR, Fall Detection, Panic, Shake)
and handles self-collected CSV with graceful fallback logging.
Streams large CSVs in chunks to keep memory footprint under control.
Outputs standardized raw datasets to backend/motion_model/raw/
"""

import os
import sys
import logging
import pandas as pd
import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(os.path.dirname(BASE_DIR))
DATASET_DIR = os.path.join(PROJECT_ROOT, "Dataset")
RAW_OUTPUT_DIR = os.path.join(BASE_DIR, "raw")

CHUNK_SIZE = 50000  # Process large CSVs in 50k row chunks to prevent high memory usage

def ensure_dirs():
    os.makedirs(RAW_OUTPUT_DIR, exist_ok=True)

def load_self_collected_csv(file_path):
    """
    Loads self-collected 'shake SOS' gesture data.
    Schema expected: timestamp, acc_x, acc_y, acc_z, gyro_x, gyro_y, gyro_z, label, subject_id
    Logs warning and returns empty DataFrame if missing.
    """
    if not os.path.exists(file_path):
        logger.warning(f"Self-collected shake file not found at: {file_path}. Skipping self-collected class.")
        return pd.DataFrame()

    try:
        df = pd.read_csv(file_path)
        logger.info(f"Successfully loaded self-collected shake data: {len(df):,} rows")
        return df
    except Exception as e:
        logger.warning(f"Failed to read self-collected shake data: {e}. Skipping.")
        return pd.DataFrame()

def process_motion_datasets():
    ensure_dirs()
    logger.info("=" * 70)
    logger.info("  SHEILDHER MOTION PIPELINE: STEP 1 - DATA FETCH & STREAMING")
    logger.info("=" * 70)
    logger.info(f"Dataset Search Directory: {DATASET_DIR}")

    motion_dataset_sources = [
        os.path.join(DATASET_DIR, "Shake_Detection_Dataset_Cleaned.csv"),
        os.path.join(DATASET_DIR, "Panic_Movement_Dataset_Cleaned.csv"),
        os.path.join(DATASET_DIR, "Human_Activity_Recognition_Dataset_Cleaned.csv"),
        os.path.join(DATASET_DIR, "Human Activity Recognition with Smartphones_dataset_Cleaned.csv"),
        os.path.join(DATASET_DIR, "WISDM_Sensor_Features_Cleaned.csv"),
        os.path.join(DATASET_DIR, "Fall Detection Dataset_dataset_Cleaned.csv"),
        os.path.join(DATASET_DIR, "Human Activity Detection by Smartphone Sensors -PA_dataset_Cleaned.csv")
    ]

    all_chunks = []

    for source_path in motion_dataset_sources:
        if not os.path.exists(source_path):
            logger.info(f"Dataset path not present: {os.path.basename(source_path)} (skipping)")
            continue

        file_size_mb = os.path.getsize(source_path) / (1024 * 1024)
        logger.info(f"Reading dataset: {os.path.basename(source_path)} ({file_size_mb:.2f} MB)")

        if file_size_mb > 100:
            # Stream in chunks for large files
            chunk_count = 0
            for chunk in pd.read_csv(source_path, chunksize=CHUNK_SIZE):
                chunk_count += 1
                all_chunks.append(chunk)
            logger.info(f"  -> Read in {chunk_count} chunks ({CHUNK_SIZE} rows per chunk)")
        else:
            df = pd.read_csv(source_path)
            all_chunks.append(df)

    # Load self-collected CSV with fallback
    self_collected_path = os.path.join(BASE_DIR, "self_collected_shake.csv")
    self_df = load_self_collected_csv(self_collected_path)
    if not self_df.empty:
        all_chunks.append(self_df)

    if not all_chunks:
        logger.error("No motion datasets found!")
        sys.exit(1)

    combined_df = pd.concat(all_chunks, ignore_index=True).drop_duplicates()
    logger.info(f"\n[SUMMARY] Combined raw motion samples: {len(combined_df):,} rows")

    raw_output_path = os.path.join(RAW_OUTPUT_DIR, "raw_motion_combined.csv")
    combined_df.to_csv(raw_output_path, index=False)
    logger.info(f"Saved raw combined dataset to: {raw_output_path}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    process_motion_datasets()
