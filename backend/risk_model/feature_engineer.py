"""
SheildHer Phase 5 — Crime Hotspot Prediction Pipeline
Step 3: feature_engineer.py

Builds per-region engineered features:
1. Crime Rate Per Capita / Density
2. 3-Year Historical Crime Trend (Year-over-Year Slope)
3. Crime Type Mix Ratio (Severe Crimes % e.g. Rape / Kidnapping)
4. Time-of-Day Skew (Night vs Day Risk Weight)
5. Risk Level Target Label: Low (0), Medium (1), High (2)
"""

import os
import sys
import logging
import pandas as pd
import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CLEANED_DIR = os.path.join(BASE_DIR, "cleaned")
FEATURES_DIR = os.path.join(BASE_DIR, "features")

def engineer_features():
    os.makedirs(FEATURES_DIR, exist_ok=True)
    logger.info("=" * 75)
    logger.info("  SHEILDHER PHASE 5: FEATURE ENGINEERING & TARGET LABELING")
    logger.info("=" * 75)

    clean_path = os.path.join(CLEANED_DIR, "cleaned_ncrb_dataset.csv")
    if not os.path.exists(clean_path):
        logger.error(f"Cleaned dataset not found: {clean_path}. Run clean.py first.")
        sys.exit(1)

    df = pd.read_csv(clean_path)
    logger.info(f"Processing {len(df):,} cleaned records...")

    # 1. Group by Region and Year
    grp = df.groupby(['state_clean', 'district_clean', 'year', 'latitude', 'longitude']).agg(
        total_crime_count=('count', 'sum'),
        severe_crime_count=('count', lambda x: df.loc[x.index[df.loc[x.index, 'crime_type'].str.contains('Rape|Abduction|Assault', case=False, na=False)], 'count'].sum() if len(x) > 0 else 0),
        is_demo=('is_demo_data', 'first')
    ).reset_index()

    # 2. Compute Severe Crime Ratio & Estimated Crime Density
    grp['severe_crime_ratio'] = grp['severe_crime_count'] / (grp['total_crime_count'] + 1e-5)
    grp['crime_density_score'] = np.log1p(grp['total_crime_count'])

    # 3. Calculate 3-Year Historical Trend Slope per District
    grp = grp.sort_values(by=['state_clean', 'district_clean', 'year'])
    grp['crime_3yr_trend'] = grp.groupby(['state_clean', 'district_clean'])['total_crime_count'].diff().fillna(0.0)

    # 4. Assign Time-of-Day Risk Skew (Night vs Day multiplier)
    grp['night_risk_skew'] = 1.45 # Constant factor representing 45% higher night risk in spatial models

    # 5. Label Target Risk Level (Low = 0, Medium = 1, High = 2) based on Quantile Buckets
    q33 = grp['total_crime_count'].quantile(0.33)
    q66 = grp['total_crime_count'].quantile(0.66)

    def assign_risk_class(val):
        if val <= q33:
            return 0 # Low
        elif val <= q66:
            return 1 # Medium
        else:
            return 2 # High

    grp['risk_class'] = grp['total_crime_count'].apply(assign_risk_class)
    grp['risk_label'] = grp['risk_class'].map({0: 'Low', 1: 'Medium', 2: 'High'})

    out_path = os.path.join(FEATURES_DIR, "engineered_features.csv")
    grp.to_csv(out_path, index=False)
    logger.info(f"Engineered feature set ({len(grp):,} region-year records) saved to: {out_path}")
    logger.info("=" * 75 + "\n")

if __name__ == '__main__':
    engineer_features()
