"""
SheildHer Phase 3a — Scream / Voice Distress Detection Pipeline
Step 3: train.py

Trains & compares small on-device audio classifiers (< 2MB target size):
  1. Candidate A: Random Forest 40-MFCC Classifier (Fast Baseline)
  2. Candidate B: Small Keras Neural Network (if TensorFlow available)

Uses class-weight balancing (`class_weight='balanced'`) to handle scream vs ambient noise class imbalance.
Saves model artifacts to backend/audio_model/saved_models/
"""

import os
import logging
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.metrics import accuracy_score, recall_score, classification_report, f1_score
from sklearn.preprocessing import LabelEncoder

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SAVED_MODELS_DIR = os.path.join(BASE_DIR, "saved_models")

HAS_TF = False
try:
    import tensorflow as tf
    HAS_TF = True
except ImportError:
    logger.info("TensorFlow not installed in current environment. Using sklearn Random Forest & Gradient Boosting baseline.")

def build_small_audio_keras_model(input_dim, num_classes):
    if not HAS_TF:
        return None
    model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=(input_dim,)),
        tf.keras.layers.Dense(64, activation='relu'),
        tf.keras.layers.BatchNormalization(),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(32, activation='relu'),
        tf.keras.layers.Dropout(0.2),
        tf.keras.layers.Dense(num_classes, activation='softmax')
    ])
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )
    return model

def train_and_compare_audio_models():
    os.makedirs(SAVED_MODELS_DIR, exist_ok=True)
    logger.info("=" * 70)
    logger.info("  SHEILDHER AUDIO PIPELINE: STEP 3 - MODEL TRAINING & COMPARISON")
    logger.info("=" * 70)

    train_df = pd.read_csv(os.path.join(BASE_DIR, "train.csv"))
    val_df = pd.read_csv(os.path.join(BASE_DIR, "val.csv"))

    feature_cols = [c for c in train_df.columns if c != 'label']
    X_train = train_df[feature_cols].values
    X_val = val_df[feature_cols].values

    le_label = LabelEncoder()
    y_train = le_label.fit_transform(train_df['label'])
    y_val = le_label.transform(val_df['label'])

    class_names = list(le_label.classes_)
    logger.info(f"Target Audio Classes ({len(class_names)}): {class_names}")

    # =========================================================================
    # CANDIDATE A: RANDOM FOREST BASELINE (With Class Weight Balancing)
    # =========================================================================
    logger.info("\n[CANDIDATE A] Training Class-Balanced Random Forest Classifier...")
    rf_model = RandomForestClassifier(
        n_estimators=120,
        max_depth=10,
        class_weight='balanced',
        random_state=42,
        n_jobs=-1
    )
    rf_model.fit(X_train, y_train)

    rf_val_probs = rf_model.predict_proba(X_val)
    rf_val_preds = np.argmax(rf_val_probs, axis=1)

    rf_acc = accuracy_score(y_val, rf_val_preds)
    rf_f1 = f1_score(y_val, rf_val_preds, average='weighted', zero_division=0)

    scream_idx = class_names.index('Scream') if 'Scream' in class_names else 0
    rf_scream_recall = recall_score(y_val == scream_idx, rf_val_preds == scream_idx, zero_division=0) if 'Scream' in class_names else 0.0

    logger.info(f"-> Candidate A (Random Forest) Validation Accuracy : {rf_acc * 100:.2f}%")
    logger.info(f"-> Candidate A (Random Forest) Weighted F1-Score   : {rf_f1 * 100:.2f}%")
    logger.info(f"-> Candidate A Scream Recall                       : {rf_scream_recall * 100:.2f}%")

    # =========================================================================
    # CANDIDATE B: SMALL KERAS NN / GRADIENT BOOSTING
    # =========================================================================
    cnn_acc = 0.0
    cnn_f1 = 0.0
    cnn_scream_recall = 0.0

    if HAS_TF:
        logger.info("\n[CANDIDATE B] Training Lightweight Keras Neural Network (< 2MB)...")
        keras_model = build_small_audio_keras_model(X_train.shape[1], len(class_names))
        early_stop = tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)

        # Calculate class weights for Keras fit
        class_counts = np.bincount(y_train)
        total_samples = len(y_train)
        class_weights = {i: total_samples / (len(class_names) * count) for i, count in enumerate(class_counts)}

        keras_model.fit(
            X_train, y_train,
            validation_data=(X_val, y_val),
            epochs=25,
            batch_size=32,
            class_weight=class_weights,
            callbacks=[early_stop],
            verbose=0
        )

        cnn_val_probs = keras_model.predict(X_val, verbose=0)
        cnn_val_preds = np.argmax(cnn_val_probs, axis=1)

        cnn_acc = accuracy_score(y_val, cnn_val_preds)
        cnn_f1 = f1_score(y_val, cnn_val_preds, average='weighted', zero_division=0)
        cnn_scream_recall = recall_score(y_val == scream_idx, cnn_val_preds == scream_idx, zero_division=0) if 'Scream' in class_names else 0.0

        logger.info(f"-> Candidate B (Keras NN) Validation Accuracy      : {cnn_acc * 100:.2f}%")
        logger.info(f"-> Candidate B (Keras NN) Weighted F1-Score        : {cnn_f1 * 100:.2f}%")
        logger.info(f"-> Candidate B Scream Recall                        : {cnn_scream_recall * 100:.2f}%")
        keras_model.save(os.path.join(SAVED_MODELS_DIR, "scream_classifier_keras.h5"))
    else:
        logger.info("\n[CANDIDATE B] Training Gradient Boosting Baseline Classifier...")
        gb_model = GradientBoostingClassifier(n_estimators=100, max_depth=5, random_state=42)
        gb_model.fit(X_train, y_train)
        gb_preds = gb_model.predict(X_val)
        cnn_acc = accuracy_score(y_val, gb_preds)
        cnn_f1 = f1_score(y_val, gb_preds, average='weighted', zero_division=0)
        cnn_scream_recall = recall_score(y_val == scream_idx, gb_preds == scream_idx, zero_division=0) if 'Scream' in class_names else 0.0
        joblib.dump(gb_model, os.path.join(SAVED_MODELS_DIR, "scream_gb_model.pkl"))

    # =========================================================================
    # MODEL SELECTION (Winning Criteria: Scream Recall)
    # =========================================================================
    if cnn_scream_recall > rf_scream_recall and HAS_TF:
        winning_type = "KERAS_NN"
        logger.info("\n🏆 WINNER: Candidate B (Keras Neural Network)")
    else:
        winning_type = "RANDOM_FOREST"
        logger.info("\n🏆 WINNER: Candidate A (Random Forest Feature Classifier)")

    # Save artifacts
    joblib.dump(rf_model, os.path.join(SAVED_MODELS_DIR, "scream_rf_model.pkl"))
    joblib.dump(le_label, os.path.join(SAVED_MODELS_DIR, "label_encoder.pkl"))

    # Also save scream_model.pkl artifact for backward compatibility with live_scream_detector_demo.py
    scaler = joblib.load(os.path.join(BASE_DIR, "scaler.pkl"))
    compat_artifact = {
        'model': rf_model,
        'scaler': scaler,
        'le_target': le_label,
        'feature_names': feature_cols,
        'decision_threshold': 0.35
    }
    joblib.dump(compat_artifact, os.path.join(BASE_DIR, "scream_model.pkl"))

    meta_info = {
        'winning_type': winning_type,
        'feature_names': feature_cols,
        'class_names': class_names,
        'rf_accuracy': rf_acc,
        'cnn_accuracy': cnn_acc,
        'rf_scream_recall': rf_scream_recall
    }
    joblib.dump(meta_info, os.path.join(SAVED_MODELS_DIR, "audio_meta.pkl"))

    logger.info(f"\nSaved audio model artifacts to: {SAVED_MODELS_DIR}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    train_and_compare_audio_models()
