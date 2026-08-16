"""
SheildHer Phase 3a — Scream & Regional Voice Distress Detection Pipeline
Step 1: data_fetch.py

Loads raw audio dataset logs, all 4 Regional Indian Women's Safety Datasets,
AND the Master 13-Language SheildHer Emergency Keyword Dataset:
  1. Dataset/sheildher_master_multilingual_distress_dataset.csv
  2. women_safety_north_india_dataset.csv
  3. women_safety_east_northeast_india_dataset.csv
  4. women_safety_south_india_dataset.csv
  5. women_safety_west_central_india_dataset.csv

Organizes combined dataset into backend/audio_model/raw/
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

def ensure_dirs():
    os.makedirs(os.path.join(RAW_OUTPUT_DIR, "scream"), exist_ok=True)
    os.makedirs(os.path.join(RAW_OUTPUT_DIR, "keyword"), exist_ok=True)
    os.makedirs(os.path.join(RAW_OUTPUT_DIR, "ambient"), exist_ok=True)

def process_audio_datasets():
    ensure_dirs()
    logger.info("=" * 70)
    logger.info("  SHEILDHER AUDIO PIPELINE: STEP 1 - DATA FETCH & REGIONAL AUDIT")
    logger.info("=" * 70)
    logger.info(f"Project Root Directory: {PROJECT_ROOT}")

    audio_sources = [
        ("keyword", os.path.join(DATASET_DIR, "sheildher_master_multilingual_distress_dataset.csv")),
        ("scream", os.path.join(DATASET_DIR, "Human_Screaming_Detection_Dataset_Cleaned.csv")),
        ("scream", os.path.join(DATASET_DIR, "Human Screaming Detection Dataset_Dataset_Cleaned.csv")),
        ("keyword", os.path.join(DATASET_DIR, "Distress_Keywords_Multilanguage_Dataset_Cleaned.csv")),
        ("keyword", os.path.join(DATASET_DIR, "Voice_Distress_Dataset_Cleaned.csv")),
        ("ambient", os.path.join(DATASET_DIR, "Background_Ambient_Noise_Dataset_Cleaned.csv")),
        ("ambient", os.path.join(DATASET_DIR, "Audio_Recording_Log_Dataset_Cleaned.csv")),
        ("ambient", os.path.join(DATASET_DIR, "Audio-based Violence Detection Dataset_dataset_Cleaned.csv")),
    ]

    regional_indian_datasets = [
        ("keyword", os.path.join(PROJECT_ROOT, "women_safety_north_india_dataset.csv")),
        ("keyword", os.path.join(PROJECT_ROOT, "women_safety_east_northeast_india_dataset.csv")),
        ("keyword", os.path.join(PROJECT_ROOT, "women_safety_south_india_dataset.csv")),
        ("keyword", os.path.join(PROJECT_ROOT, "women_safety_west_central_india_dataset.csv")),
    ]

    all_dfs = []

    for cat, source_path in audio_sources + regional_indian_datasets:
        if not os.path.exists(source_path):
            logger.info(f"Dataset path not present: {os.path.basename(source_path)} (skipping)")
            continue

        logger.info(f"Ingesting {cat.upper()} dataset: {os.path.basename(source_path)}")
        try:
            df = pd.read_csv(source_path, on_bad_lines='skip', engine='python')
            df['category_group'] = cat
            df['source_file'] = os.path.basename(source_path)
            all_dfs.append(df)
        except Exception as e:
            logger.warning(f"Failed to load {source_path}: {e}")

    if not all_dfs:
        logger.error("No audio datasets found!")
        sys.exit(1)

    combined_df = pd.concat(all_dfs, ignore_index=True)
    logger.info(f"\n[SUMMARY] Combined raw audio metadata records: {len(combined_df):,} rows across 13 Indian Languages")

    raw_output_path = os.path.join(RAW_OUTPUT_DIR, "raw_audio_combined.csv")
    combined_df.to_csv(raw_output_path, index=False)
    logger.info(f"Saved raw audio metadata dataset to: {raw_output_path}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    process_audio_datasets()
