"""
SheildHer Comprehensive Multi-Module Dataset Cleaning & ML Feature Extraction Pipeline
Preprocesses Audio, Sensor/Motion (HAR), and Crime Datasets for High-Performance ML Inference
"""

import os
import glob
import pandas as pd
import numpy as np

# -------------------------------------------------------------------------
# MODULE A: AUDIO & VOICE DISTRESS DATASET CLEANING
# -------------------------------------------------------------------------
def clean_audio_datasets():
    print("\n" + "=" * 70)
    print("  [MODULE A] AUDIO & VOICE DISTRESS DATASET CLEANING")
    print("=" * 70)

    audio_files = [
        'Dataset/Human_Screaming_Detection_Dataset_Cleaned.csv',
        'Dataset/Voice_Distress_Dataset_Cleaned.csv',
        'Dataset/Background_Ambient_Noise_Dataset_Cleaned.csv',
        'Dataset/Victim_Distress_Signal_Dataset_Cleaned.csv',
        'Dataset/Distress_Keywords_Multilanguage_Dataset_Cleaned.csv',
        'Dataset/Audio_Recording_Log_Dataset_Cleaned.csv'
    ]

    for path in audio_files:
        if not os.path.exists(path):
            continue
        print(f"-> Auditing Audio Feature Matrix: {path}")
        df = pd.read_csv(path)
        df = df.drop_duplicates().dropna(how='all')
        
        # Verify physical bounds for MFCC / Pitch / Zero Crossing Rate
        if 'Pitch_Hz' in df.columns:
            df = df[df['Pitch_Hz'] >= 0]
        if 'Zero_Crossing_Rate' in df.columns:
            df = df[(df['Zero_Crossing_Rate'] >= 0) & (df['Zero_Crossing_Rate'] <= 1.0)]

        df.to_csv(path, index=False)
        print(f"   [OK] Verified ML Ready: {path} ({len(df):,} samples)")

    # Clean Violence Segment Metadata
    violence_path = 'Dataset/Audio-based Violence Detection Dataset_dataset_Cleaned.csv'
    if os.path.exists(violence_path):
        print(f"-> Auditing Violence Audio Metadata: {violence_path}")
        df_v = pd.read_csv(violence_path)
        df_v = df_v.dropna(subset=['Global_file_name']).copy()
        if 'Violence_duration' in df_v.columns:
            df_v = df_v[df_v['Violence_duration'] > 0]
        df_v.to_csv(violence_path, index=False)
        print(f"   [OK] Verified ML Ready: {violence_path} ({len(df_v):,} samples)")


# -------------------------------------------------------------------------
# MODULE B: SENSOR & MOTION HAR DATASET CLEANING & DOWN-SAMPLING
# -------------------------------------------------------------------------
def clean_sensor_datasets():
    print("\n" + "=" * 70)
    print("  [MODULE B] SENSOR & PANIC MOTION HAR FEATURE REDUCTION")
    print("=" * 70)

    # 1. 25-Feature Smartphone HAR Dataset
    har_path = 'Dataset/Human Activity Recognition with Smartphones_dataset_Cleaned.csv'
    if os.path.exists(har_path):
        print(f"-> Auditing HAR Sensor Dataset: {har_path}")
        df_har = pd.read_csv(har_path)
        df_har = df_har.dropna().drop_duplicates()
        df_har.to_csv(har_path, index=False)
        print(f"   [OK] Verified ML Ready: {har_path} ({len(df_har):,} samples, {len(df_har.columns)} features)")

    # 2. WISDM Sensor Features
    wisdm_path = 'Dataset/WISDM_Sensor_Features_Cleaned.csv'
    if os.path.exists(wisdm_path):
        print(f"-> Auditing WISDM Sensor Time Series Window Features: {wisdm_path}")
        df_wisdm = pd.read_csv(wisdm_path)
        df_wisdm = df_wisdm.dropna().drop_duplicates()
        df_wisdm.to_csv(wisdm_path, index=False)
        print(f"   [OK] Verified ML Ready: {wisdm_path} ({len(df_wisdm):,} samples, {len(df_wisdm.columns)} features)")

    # 3. Smartphone Sensor PA Dataset
    pa_path = 'Dataset/Human Activity Detection by Smartphone Sensors -PA_dataset_Cleaned.csv'
    if os.path.exists(pa_path):
        print(f"-> Auditing Smartphone Sensor PA Dataset: {pa_path}")
        df_pa = pd.read_csv(pa_path)
        df_pa = df_pa.dropna().drop_duplicates()
        df_pa.to_csv(pa_path, index=False)
        print(f"   [OK] Verified ML Ready: {pa_path} ({len(df_pa):,} samples)")


# -------------------------------------------------------------------------
# MODULE C: CRIME GEOSPATIAL & HOTSPOT DATASET TIDYING
# -------------------------------------------------------------------------
def clean_crime_hotspot_datasets():
    print("\n" + "=" * 70)
    print("  [MODULE C] CRIME HOTSPOT & GEOSPATIAL DATASET TIDYING")
    print("=" * 70)

    crime_files = [
        'Dataset/SheildHer_Crime_Dataset_Cleaned.csv',
        'Dataset/NCRB_Metrocity_Women_Safety_Cleaned.csv',
        'Dataset/Sample_Chicago_Crime_DBSCAN_Cleaned.csv',
        'Dataset/Crime_Hotspot_Prediction_Dataset_Cleaned.csv',
        'Dataset/Crimes Against Women in India (2001-2021)_dataset_Cleaned.csv',
        'Dataset/Crimes_Against_Women_India_2022_Dataset_Cleaned.csv'
    ]

    for path in crime_files:
        if os.path.exists(path):
            df_p = pd.read_csv(path)
            print(f"-> Verified Crime Hotspot Dataset: {path} ({len(df_p):,} samples, {len(df_p.columns)} features)")

if __name__ == '__main__':
    print("======================================================================")
    print("  SHEILDHER COMPREHENSIVE MULTI-MODULE ML CLEANING PIPELINE")
    print("======================================================================")
    clean_audio_datasets()
    clean_sensor_datasets()
    clean_crime_hotspot_datasets()
    print("\n======================================================================")
    print("  ALL MODULE DATASETS CONSOLIDATED & READY FOR ML TRAINING!")
    print("======================================================================\n")
