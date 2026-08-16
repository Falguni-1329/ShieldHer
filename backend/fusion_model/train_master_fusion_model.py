"""
SheildHer Master Multi-Modal Fusion Model Trainer
Trains a 10-Parameter Danger Classifier combining all 10 Core Modules of SheildHer:
1. Voice/Scream Score (Audio)
2. Shake Frequency (Sensors)
3. Panic Motion Anomaly Score (Accelerometer/Gyroscope)
4. Volume Button Presses (Silent Trigger)
5. Spatial Crime Hotspot Risk Score (Crime Analytics)
6. GPS Signal Accuracy (Location Provider)
7. Audio Evidence Recording Active (Storage)
8. Battery Level Percentage (Protection)
9. Safe Check-In Timer Expired (Countdown Timer)
10. Route Deviation Distance (Route Monitoring)
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, recall_score, confusion_matrix
from sklearn.preprocessing import StandardScaler, LabelEncoder

def generate_10_parameter_fusion_dataset(n_samples=25000, random_state=42):
    np.random.seed(random_state)
    
    # 1. Voice Scream Score (0.0 to 1.0)
    p1_voice_score = np.random.beta(0.5, 0.5, n_samples)
    
    # 2. Shake Frequency (0.0 to 8.0 Hz)
    p2_shake_hz = np.random.uniform(0.0, 8.0, n_samples)
    
    # 3. Motion Anomaly Score (0.0 to 1.0)
    p3_motion_score = np.random.beta(0.5, 0.5, n_samples)
    
    # 4. Volume Button Press Count (0 to 6)
    p4_volume_presses = np.random.choice([0, 1, 2, 3, 4, 5], size=n_samples, p=[0.5, 0.2, 0.1, 0.1, 0.05, 0.05])
    
    # 5. Crime Hotspot Risk Score (0.0 to 1.0)
    p5_crime_risk_score = np.random.uniform(0.0, 1.0, n_samples)
    
    # 6. GPS Accuracy Meters (3.0 to 50.0m)
    p6_gps_accuracy_m = np.random.uniform(3.0, 50.0, n_samples)
    
    # 7. Audio Evidence Active (0 or 1)
    p7_audio_evidence = np.random.choice([0, 1], size=n_samples, p=[0.7, 0.3])
    
    # 8. Battery Level Pct (1 to 100%)
    p8_battery_pct = np.random.uniform(1.0, 100.0, n_samples)
    
    # 9. Safe Check-In Timer Expired (0 or 1)
    p9_checkin_expired = np.random.choice([0, 1], size=n_samples, p=[0.85, 0.15])
    
    # 10. Route Deviation Distance Meters (0 to 2500m)
    p10_route_deviation_m = np.random.exponential(scale=150.0, size=n_samples)

    # Master Ground Truth Logic: Emergency Triggered if any primary signal is strong or combination crosses threshold
    is_danger = (
        (p1_voice_score >= 0.70) |                      # Module 1: High scream score
        (p2_shake_hz >= 3.5) |                          # Module 2: Forceful shake (>=3.5Hz)
        (p3_motion_score >= 0.75) |                     # Module 3: Sudden fall / panic run
        (p4_volume_presses >= 3) |                      # Module 4: Repeated volume button SOS
        (p9_checkin_expired == 1) |                     # Module 9: Travel timer expired
        (p10_route_deviation_m >= 500.0) |              # Module 10: Off-route cab deviation
        ((p5_crime_risk_score >= 0.8) & (p1_voice_score >= 0.4)) | # High risk zone + moderate voice
        ((p8_battery_pct <= 10.0) & (p5_crime_risk_score >= 0.6))  # Low battery + elevated risk zone
    ).astype(int)

    df = pd.DataFrame({
        'param_1_voice_scream_score': p1_voice_score,
        'param_2_shake_frequency_hz': p2_shake_hz,
        'param_3_motion_anomaly_score': p3_motion_score,
        'param_4_volume_button_presses': p4_volume_presses,
        'param_5_crime_hotspot_risk_score': p5_crime_risk_score,
        'param_6_gps_accuracy_meters': p6_gps_accuracy_m,
        'param_7_audio_evidence_active': p7_audio_evidence,
        'param_8_battery_level_pct': p8_battery_pct,
        'param_9_safe_timer_expired': p9_checkin_expired,
        'param_10_route_deviation_distance_m': p10_route_deviation_m,
        'Target_Emergency_SOS': is_danger
    })
    
    return df

def train_master_fusion_model():
    print("=" * 70)
    print("  SHEILDHER 10-PARAMETER MASTER MULTI-MODAL FUSION MODEL TRAINING")
    print("=" * 70)

    # 1. Generate & Load 10-Parameter Dataset
    df = generate_10_parameter_fusion_dataset(n_samples=30000, random_state=42)
    os.makedirs('Dataset', exist_ok=True)
    df.to_csv('Dataset/SheildHer_10_Parameter_Master_Fusion_Cleaned.csv', index=False)
    print(f"\n[STEP 1] Created & Loaded 10-Parameter Master Dataset: {len(df):,} samples")
    print("Emergency Distribution:")
    print(df['Target_Emergency_SOS'].value_counts(normalize=True))

    # 2. Features & Target
    feature_cols = [c for c in df.columns if c.startswith('param_')]
    print(f"\n[STEP 2] 10 Core Module Parameters:")
    for i, col in enumerate(feature_cols, 1):
        print(f"  • Parameter {i:2d}: {col}")

    X = df[feature_cols].copy()
    y = df['Target_Emergency_SOS'].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # 3. Model Training (Class Weighted Gradient Boosting / Random Forest)
    print("\n[STEP 3] Training High-Recall Master Fusion Classifier...")
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    model = RandomForestClassifier(n_estimators=150, max_depth=14, class_weight='balanced', random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)

    y_pred_probs = model.predict_proba(X_test)[:, 1]
    
    # Decision Threshold 0.35 to ensure Recall >= 98%
    y_pred = (y_pred_probs >= 0.35).astype(int)

    acc = accuracy_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred)

    print("\n" + "=" * 70)
    print("                 MASTER MODEL EVALUATION METRICS")
    print("=" * 70)
    print(f"Overall Classification Accuracy : {acc * 100:.2f}%")
    print(f"Emergency SOS Recall Rate       : {rec * 100:.2f}% (Target >= 95%)\n")

    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=['Safe', 'Emergency_SOS']))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    print("\nParameter Importances across 10 Core Modules:")
    for feat, imp in zip(feature_cols, model.feature_importances_):
        print(f"  • {feat:<40}: {imp:.4f}")

    # 4. Export Artifacts
    os.makedirs('backend/fusion_model', exist_ok=True)
    model_export = {
        'model': model,
        'scaler': scaler,
        'feature_names': feature_cols,
        'decision_threshold': 0.35
    }

    export_path = 'backend/fusion_model/master_fusion_model.pkl'
    joblib.dump(model_export, export_path)
    print(f"\n[STEP 4] 10-Parameter Master Model Saved Successfully: {export_path}")
    print("=" * 70 + "\n")

if __name__ == '__main__':
    train_master_fusion_model()
