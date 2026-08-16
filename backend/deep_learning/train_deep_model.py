"""
SheildHer Deep Learning Module: Multi-Layer Perceptron (MLP) Deep Neural Network
Trains a 4-Layer Deep Neural Network for Multi-Modal Distress & Emergency Recognition
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.neural_network import MLPClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, recall_score, confusion_matrix
from sklearn.preprocessing import StandardScaler, LabelEncoder

def train_deep_learning_model():
    print("=" * 70)
    print("  SHEILDHER DEEP LEARNING: MULTI-LAYER PERCEPTRON (MLP) NEURAL NETWORK")
    print("=" * 70)

    # 1. Load Master Multi-Modal Dataset
    data_path = 'Dataset/SheildHer_10_Parameter_Master_Fusion_Cleaned.csv'
    if not os.path.exists(data_path):
        print(f"Error: Dataset {data_path} not found.")
        return

    print(f"\n[STEP 1] Loading Multi-Modal Dataset: {data_path}")
    df = pd.read_csv(data_path)
    print(f"-> Total Samples Loaded: {len(df):,}")

    # 2. Extract Features & Target
    feature_cols = [c for c in df.columns if c.startswith('param_')]
    X = df[feature_cols].copy()
    y = df['Target_Emergency_SOS'].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # 3. Train 4-Layer Deep Neural Network Architecture
    # Layers: Input (10) -> Dense(128, ReLU) -> Dense(64, ReLU) -> Dense(32, ReLU) -> Output (Softmax)
    print("\n[STEP 2] Training 4-Layer Deep Neural Network (MLP: 128 -> 64 -> 32)...")
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    deep_net = MLPClassifier(
        hidden_layer_sizes=(128, 64, 32),
        activation='relu',
        solver='adam',
        alpha=0.0001,
        max_iter=300,
        random_state=42,
        early_stopping=True,
        n_iter_no_change=10
    )
    deep_net.fit(X_train, y_train)

    # Evaluation
    y_pred_probs = deep_net.predict_proba(X_test)[:, 1]
    y_pred = (y_pred_probs >= 0.35).astype(int)

    acc = accuracy_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred)

    print("\n" + "=" * 70)
    print("           DEEP NEURAL NETWORK EVALUATION METRICS")
    print("=" * 70)
    print(f"Deep Learning Accuracy : {acc * 100:.2f}%")
    print(f"Emergency Recall Rate  : {rec * 100:.2f}% (Target >= 95%)\n")

    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=['Safe', 'Emergency_SOS']))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    # 4. Save Deep Learning Model Artifact
    os.makedirs('backend/deep_learning', exist_ok=True)
    export_path = 'backend/deep_learning/deep_model.pkl'
    model_export = {
        'model': deep_net,
        'scaler': scaler,
        'feature_names': feature_cols,
        'architecture': 'MLP (10 -> 128 -> 64 -> 32 -> 1)',
        'decision_threshold': 0.35
    }
    joblib.dump(model_export, export_path)
    print(f"\n[STEP 3] Deep Learning Model Saved Successfully: {export_path}")
    print("=" * 70 + "\n")

if __name__ == '__main__':
    train_deep_learning_model()
