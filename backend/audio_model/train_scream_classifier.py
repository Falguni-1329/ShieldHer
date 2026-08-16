"""
SheildHer Module A: Voice & Scream Distress Classifier Trainer
Trains High-Recall Audio Feature Classifier (Tuned for Recall >= 95%)
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, recall_score, confusion_matrix
from sklearn.preprocessing import StandardScaler, LabelEncoder

def train_scream_classifier():
    print("=" * 70)
    print("  SHEILDHER MODULE A: SCREAM & VOICE DISTRESS CLASSIFIER TRAINING")
    print("=" * 70)

    # 1. Load Audio Feature Datasets
    paths = [
        'Dataset/Human_Screaming_Detection_Dataset_Cleaned.csv',
        'Dataset/Voice_Distress_Dataset_Cleaned.csv',
        'Dataset/Background_Ambient_Noise_Dataset_Cleaned.csv'
    ]
    
    dfs = []
    for p in paths:
        if os.path.exists(p):
            dfs.append(pd.read_csv(p))
            
    if not dfs:
        print("Error: Audio datasets not found.")
        return

    df = pd.concat(dfs, ignore_index=True).drop_duplicates()
    print(f"\n[STEP 1] Loaded total audio samples: {len(df):,}")

    # Standardize Target Label (Distress vs Normal_Ambient)
    label_col = [c for c in ['Label', 'Sound_Type', 'Category'] if c in df.columns][0]
    
    def map_target(val):
        v = str(val).lower()
        if any(w in v for w in ['scream', 'distress', 'shout', 'help', 'cry', 'danger', 'panic']):
            return 'Distress'
        return 'Normal_Ambient'

    df['Target_Binary'] = df[label_col].apply(map_target)
    print("Target Class Distribution:")
    print(df['Target_Binary'].value_counts())

    # 2. Select Core Audio Features
    feature_cols = [c for c in ['Pitch_Hz', 'Energy_Level', 'Zero_Crossing_Rate', 'Duration_Sec', 'MFCC_Mean', 'Amplitude'] if c in df.columns]
    print(f"\n[STEP 2] Training Features Selected ({len(feature_cols)}): {feature_cols}")

    X = df[feature_cols].fillna(0).copy()
    le_target = LabelEncoder()
    y = le_target.fit_transform(df['Target_Binary'])

    distress_label = list(le_target.classes_).index('Distress')

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # 3. Model Training with Recall-Weighted Strategy
    print("\n[STEP 3] Training High-Recall Random Forest Classifier...")
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    model = RandomForestClassifier(n_estimators=100, max_depth=12, class_weight='balanced', random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)

    y_pred_probs = model.predict_proba(X_test)
    y_pred = np.where(y_pred_probs[:, distress_label] >= 0.35, distress_label, 1 - distress_label)

    acc = accuracy_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred, pos_label=distress_label)

    print("\n" + "=" * 70)
    print("                 MODEL EVALUATION METRICS")
    print("=" * 70)
    print(f"Overall Accuracy     : {acc * 100:.2f}%")
    print(f"Distress Recall Rate : {rec * 100:.2f}% (Target >= 95%)\n")
    
    target_names = [str(cls) for cls in le_target.classes_]
    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=target_names))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    # 4. Export Artifacts
    os.makedirs('backend/audio_model', exist_ok=True)
    model_export = {
        'model': model,
        'scaler': scaler,
        'le_target': le_target,
        'feature_names': feature_cols,
        'distress_label_idx': distress_label,
        'decision_threshold': 0.35
    }
    
    export_path = 'backend/audio_model/scream_model.pkl'
    joblib.dump(model_export, export_path)
    print(f"\n[STEP 4] Audio Model Saved Successfully: {export_path}")
    print("=" * 70 + "\n")

if __name__ == '__main__':
    train_scream_classifier()
