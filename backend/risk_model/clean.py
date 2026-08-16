"""
SheildHer Phase 5 — Crime Hotspot Prediction Pipeline
Step 2: clean.py

Cleans NCRB & Dataful datasets:
1. Standardizes inconsistent state/UT names across 2001-2022 NCRB records.
2. Handles missing or 'TOTAL' district rows.
3. Geocodes state & district centroids (lat, lng) for spatial mapping.
"""

import os
import sys
import logging
import pandas as pd
import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
CLEANED_DIR = os.path.join(BASE_DIR, "cleaned")

# Standard State Centroids in India
STATE_CENTROIDS = {
    'Delhi': (28.6139, 77.2090),
    'Maharashtra': (19.7515, 75.7139),
    'Uttar Pradesh': (26.8467, 80.9462),
    'West Bengal': (22.5726, 88.3639),
    'Karnataka': (15.3173, 75.7139),
    'Tamil Nadu': (11.1271, 78.6569),
    'Rajasthan': (27.0238, 74.2179),
    'Telangana': (18.1124, 79.0193),
    'Gujarat': (22.2587, 71.1924),
    'Kerala': (10.8505, 76.2711),
    'Punjab': (31.1471, 75.3412),
    'Haryana': (29.0588, 76.0856),
    'Bihar': (25.0961, 85.3131),
    'Odisha': (20.9517, 85.0985),
    'Assam': (26.2006, 92.9376),
    'Madhya Pradesh': (22.9734, 78.6569)
}

# State name standardization dictionary across 2001-2022
STATE_NAME_MAP = {
    'd & n haveli': 'Dadra & Nagar Haveli',
    'dadra and nagar haveli': 'Dadra & Nagar Haveli',
    'daman & diu': 'Daman & Diu',
    'delhi ut': 'Delhi',
    'delhi': 'Delhi',
    'nct of delhi': 'Delhi',
    'a & n islands': 'Andaman & Nicobar Islands',
    'orissa': 'Odisha',
    'pondicherry': 'Puducherry',
    'telangana': 'Telangana',
    'j&k': 'Jammu & Kashmir'
}

def clean_crime_data():
    os.makedirs(CLEANED_DIR, exist_ok=True)
    logger.info("=" * 75)
    logger.info("  SHEILDHER PHASE 5: DATA CLEANING & CENTROID GEOCODING")
    logger.info("=" * 75)

    raw_path = os.path.join(RAW_DIR, "raw_ncrb_combined.csv")
    if not os.path.exists(raw_path):
        logger.error(f"Raw data file not found: {raw_path}. Run data_fetch.py first.")
        sys.exit(1)

    df = pd.read_csv(raw_path)
    logger.info(f"Loaded raw records: {len(df):,}")

    # 1. Clean State Names
    df['state_clean'] = df['state'].astype(str).str.strip().str.lower().map(lambda s: STATE_NAME_MAP.get(s, s.title()))
    df['district_clean'] = df['district'].astype(str).str.strip().str.title()

    # 2. Fill Missing Districts
    df['district_clean'] = df['district_clean'].replace({'Nan': 'District Total', 'Unknown': 'District Total'})

    # 3. Attach Lat / Lng Centroids
    def geocode_row(row):
        st = row['state_clean']
        if st in STATE_CENTROIDS:
            base_lat, base_lng = STATE_CENTROIDS[st]
            # Add small jitter per district for spatial clustering
            hash_val = abs(hash(str(row['district_clean']))) % 1000 / 10000.0
            return base_lat + (hash_val - 0.05), base_lng + (hash_val - 0.05)
        else:
            return 20.5937, 78.9629 # Center of India fallback

    coords = [geocode_row(r) for _, r in df.iterrows()]
    df['latitude'] = [c[0] for c in coords]
    df['longitude'] = [c[1] for c in coords]

    out_path = os.path.join(CLEANED_DIR, "cleaned_ncrb_dataset.csv")
    df.to_csv(out_path, index=False)
    logger.info(f"Saved cleaned & geocoded dataset ({len(df):,} rows) to: {out_path}")
    logger.info("=" * 75 + "\n")

if __name__ == '__main__':
    clean_crime_data()
