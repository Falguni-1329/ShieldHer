"""
SheildHer Module B: Shake & Panic Motion Anomaly Model Trainer
Trains Random Forest Classifier to detect emergency motion (forceful shakes, falls, panic running)
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, recall_score, confusion_matrix
from sklearn.preprocessing import StandardScaler, LabelEncoder

def train_motion_anomaly_model():
    print("=" * 70)
    print("  SHEILDHER MODULE B: SHAKE & PANIC MOTION ANOMALY MODEL TRAINING")
    print("=" * 70)

    # 1. Load Motion Sensor Datasets
    paths = [
        'Dataset/Shake_Detection_Dataset_Cleaned.csv',
        'Dataset/Panic_Movement_Dataset_Cleaned.csv',
        'Dataset/Human_Activity_Recognition_Dataset_Cleaned.csv',
        'Dataset/WISDM_Sensor_Features_Cleaned.csv'
    ]

    dfs = []
    for p in paths:
        if os.path.exists(p):
            dfs.append(pd.read_csv(p))

    if not dfs:
        print("Error: Motion sensor datasets not found.")
        return

    # Combine datasets
    df = pd.concat(dfs, ignore_index=True).drop_duplicates()
    print(f"\n[STEP 1] Loaded total motion sensor samples: {len(df):,}")

    # Standardize Target Label (Emergency Motion vs Normal Motion)
    label_cols = [c for c in ['Activity_Label', 'Label', 'label', 'activity'] if c in df.columns]
    lcol = label_cols[0] if label_cols else 'Activity_Label'
    
    def map_motion_target(val):
        v = str(val).lower()
        if any(w in v for w in ['shake', 'fall', 'panic', 'run', 'struggle', 'jerk', 'emergency']):
            return 'Emergency_Motion'
        return 'Normal_Motion'

    df['Target_Motion'] = df[lcol].apply(map_motion_target) if lcol in df.columns else 'Normal_Motion'
    print("Motion Target Distribution:")
    print(df['Target_Motion'].value_counts())

    # 2. Extract Core Sensor Features
    possible_feats = [
        'Accel_Magnitude', 'Magnitude', 'accel_mag', 'accel_mean', 'accel_std',
        'accel_max', 'accel_min', 'Gyro_Magnitude', 'Shake_Frequency_Hz',
        'Step_Rate_Hz', 'Accel_X', 'Accel_Y', 'Accel_Z'
    ]
    feature_cols = [c for c in possible_feats if c in df.columns]
    print(f"\n[STEP 2] Training Sensor Features Selected ({len(feature_cols)}): {feature_cols}")

    X = df[feature_cols].fillna(0).copy()
    le_target = LabelEncoder()
    y = le_target.fit_transform(df['Target_Motion'])

    distress_idx = list(le_target.classes_).index('Emergency_Motion')

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # 3. Model Training
    print("\n[STEP 3] Training Random Forest Motion Classifier...")
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    model = RandomForestClassifier(n_estimators=100, max_depth=12, class_weight='balanced', random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)

    y_pred_probs = model.predict_proba(X_test)
    y_pred = np.where(y_pred_probs[:, distress_idx] >= 0.40, distress_idx, 1 - distress_idx)

    acc = accuracy_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred, pos_label=distress_idx)

    print("\n" + "=" * 70)
    print("                 MODEL EVALUATION METRICS")
    print("=" * 70)
    print(f"Overall Accuracy         : {acc * 100:.2f}%")
    print(f"Emergency Motion Recall  : {rec * 100:.2f}% (Target >= 95%)\n")

    target_names = [str(cls) for cls in le_target.classes_]
    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=target_names))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    # 4. Export Artifacts
    os.makedirs('backend/motion_model', exist_ok=True)
    model_export = {
        'model': model,
        'scaler': scaler,
        'le_target': le_target,
        'feature_names': feature_cols,
        'distress_label_idx': distress_idx,
        'decision_threshold': 0.40
    }

    export_path = 'backend/motion_model/motion_model.pkl'
    joblib.dump(model_export, export_path)
    print(f"\n[STEP 4] Motion Model Saved Successfully: {export_path}")
    print("=" * 70 + "\n")

if __name__ == '__main__':
    train_motion_anomaly_model()
