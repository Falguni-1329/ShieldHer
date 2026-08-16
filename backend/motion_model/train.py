"""
SheildHer Phase 2 — Motion Anomaly Detection Pipeline
Step 3: train.py

Trains & compares candidate models:
  1. Candidate A: Random Forest Classifier on window features (Fast Baseline)
  2. Candidate B: 1D-CNN / MLP Neural Network directly on raw window sequences (if TF installed)

Logs metrics for both, compares validation performance, and saves winning artifacts.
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

# Optional TensorFlow import with fallback
HAS_TF = False
try:
    import tensorflow as tf
    HAS_TF = True
except ImportError:
    logger.info("TensorFlow not installed in current environment. Using sklearn Random Forest & Gradient Boosting baseline.")

def build_1d_cnn_model(input_shape, num_classes):
    if not HAS_TF:
        return None
    model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=input_shape),
        tf.keras.layers.Conv1D(filters=32, kernel_size=5, activation='relu', padding='same'),
        tf.keras.layers.BatchNormalization(),
        tf.keras.layers.MaxPooling1D(pool_size=2),
        
        tf.keras.layers.Conv1D(filters=64, kernel_size=3, activation='relu', padding='same'),
        tf.keras.layers.BatchNormalization(),
        tf.keras.layers.GlobalAveragePooling1D(),
        
        tf.keras.layers.Dense(32, activation='relu'),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(num_classes, activation='softmax')
    ])
    
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )
    return model

def train_and_compare_models():
    os.makedirs(SAVED_MODELS_DIR, exist_ok=True)
    logger.info("=" * 70)
    logger.info("  SHEILDHER MOTION PIPELINE: STEP 3 - MODEL TRAINING & COMPARISON")
    logger.info("=" * 70)

    # 1. Load Feature Datasets (for Random Forest Baseline)
    train_df = pd.read_csv(os.path.join(BASE_DIR, "train.csv"))
    val_df = pd.read_csv(os.path.join(BASE_DIR, "val.csv"))

    feature_cols = [c for c in train_df.columns if c != 'label']
    X_train_f = train_df[feature_cols].values
    X_val_f = val_df[feature_cols].values

    le_label = LabelEncoder()
    y_train = le_label.fit_transform(train_df['label'])
    y_val = le_label.transform(val_df['label'])

    class_names = list(le_label.classes_)
    logger.info(f"Target Classes ({len(class_names)}): {class_names}")

    # =========================================================================
    # CANDIDATE A: RANDOM FOREST BASELINE
    # =========================================================================
    logger.info("\n[CANDIDATE A] Training Random Forest Baseline Classifier...")
    rf_model = RandomForestClassifier(
        n_estimators=150,
        max_depth=12,
        class_weight='balanced',
        random_state=42,
        n_jobs=-1
    )
    rf_model.fit(X_train_f, y_train)

    rf_val_probs = rf_model.predict_proba(X_val_f)
    rf_val_preds = np.argmax(rf_val_probs, axis=1)

    rf_acc = accuracy_score(y_val, rf_val_preds)
    rf_f1 = f1_score(y_val, rf_val_preds, average='weighted')
    
    shake_idx = class_names.index('Shake') if 'Shake' in class_names else 0
    fall_idx = class_names.index('Fall') if 'Fall' in class_names else 0
    
    rf_shake_recall = recall_score(y_val == shake_idx, rf_val_preds == shake_idx, zero_division=0) if 'Shake' in class_names else 0
    rf_fall_recall = recall_score(y_val == fall_idx, rf_val_preds == fall_idx, zero_division=0) if 'Fall' in class_names else 0

    logger.info(f"-> Candidate A (Random Forest) Validation Accuracy : {rf_acc * 100:.2f}%")
    logger.info(f"-> Candidate A (Random Forest) Weighted F1-Score   : {rf_f1 * 100:.2f}%")
    logger.info(f"-> Candidate A Shake Recall: {rf_shake_recall * 100:.2f}% | Fall Recall: {rf_fall_recall * 100:.2f}%")

    # =========================================================================
    # CANDIDATE B: GRADIENT BOOSTING / 1D-CNN MODEL
    # =========================================================================
    cnn_acc = 0.0
    cnn_f1 = 0.0
    cnn_shake_recall = 0.0
    cnn_fall_recall = 0.0

    if HAS_TF:
        logger.info("\n[CANDIDATE B] Training 1D-CNN Deep Sequence Model...")
        raw_data = np.load(os.path.join(BASE_DIR, "raw_sequences.npz"))
        X_train_r = raw_data['X_train_r']
        X_val_r = raw_data['X_val_r']

        mean_seq = np.mean(X_train_r, axis=(0, 1))
        std_seq = np.std(X_train_r, axis=(0, 1)) + 1e-8
        X_train_r_scaled = (X_train_r - mean_seq) / std_seq
        X_val_r_scaled = (X_val_r - mean_seq) / std_seq

        cnn_model = build_1d_cnn_model(input_shape=X_train_r.shape[1:], num_classes=len(class_names))
        early_stop = tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)
        
        cnn_model.fit(
            X_train_r_scaled, y_train,
            validation_data=(X_val_r_scaled, y_val),
            epochs=20,
            batch_size=32,
            callbacks=[early_stop],
            verbose=0
        )

        cnn_val_probs = cnn_model.predict(X_val_r_scaled, verbose=0)
        cnn_val_preds = np.argmax(cnn_val_probs, axis=1)

        cnn_acc = accuracy_score(y_val, cnn_val_preds)
        cnn_f1 = f1_score(y_val, cnn_val_preds, average='weighted')
        cnn_shake_recall = recall_score(y_val == shake_idx, cnn_val_preds == shake_idx, zero_division=0) if 'Shake' in class_names else 0
        cnn_fall_recall = recall_score(y_val == fall_idx, cnn_val_preds == fall_idx, zero_division=0) if 'Fall' in class_names else 0

        logger.info(f"-> Candidate B (1D-CNN) Validation Accuracy       : {cnn_acc * 100:.2f}%")
        logger.info(f"-> Candidate B (1D-CNN) Weighted F1-Score         : {cnn_f1 * 100:.2f}%")
        cnn_model.save(os.path.join(SAVED_MODELS_DIR, "motion_model_keras.h5"))
    else:
        logger.info("\n[CANDIDATE B] Training Gradient Boosting Baseline Classifier...")
        gb_model = GradientBoostingClassifier(n_estimators=100, max_depth=6, random_state=42)
        gb_model.fit(X_train_f, y_train)
        gb_preds = gb_model.predict(X_val_f)
        cnn_acc = accuracy_score(y_val, gb_preds)
        cnn_f1 = f1_score(y_val, gb_preds, average='weighted')
        cnn_shake_recall = recall_score(y_val == shake_idx, gb_preds == shake_idx, zero_division=0) if 'Shake' in class_names else 0
        cnn_fall_recall = recall_score(y_val == fall_idx, gb_preds == fall_idx, zero_division=0) if 'Fall' in class_names else 0
        joblib.dump(gb_model, os.path.join(SAVED_MODELS_DIR, "motion_gb_model.pkl"))

    # =========================================================================
    # MODEL SELECTION (Winning Criteria: Combined Shake + Fall Recall)
    # =========================================================================
    rf_score = (rf_shake_recall + rf_fall_recall) / 2.0
    cnn_score = (cnn_shake_recall + cnn_fall_recall) / 2.0

    logger.info("\n" + "=" * 70)
    logger.info("                 MODEL SELECTION SUMMARY")
    logger.info("=" * 70)
    logger.info(f"Random Forest Combined Emergency Recall : {rf_score * 100:.2f}%")
    logger.info(f"Candidate B Combined Emergency Recall   : {cnn_score * 100:.2f}%")

    if cnn_score > rf_score and HAS_TF:
        winning_type = "1D_CNN"
        logger.info("🏆 WINNER: Candidate B (1D-CNN Deep Sequence Model)")
    else:
        winning_type = "RANDOM_FOREST"
        logger.info("🏆 WINNER: Candidate A (Random Forest Feature Classifier)")

    # Save Model & LabelEncoder Artifacts
    joblib.dump(rf_model, os.path.join(SAVED_MODELS_DIR, "motion_rf_model.pkl"))
    joblib.dump(le_label, os.path.join(SAVED_MODELS_DIR, "label_encoder.pkl"))
    
    meta_info = {
        'winning_type': winning_type,
        'feature_names': feature_cols,
        'class_names': class_names,
        'rf_accuracy': rf_acc,
        'cnn_accuracy': cnn_acc
    }
    joblib.dump(meta_info, os.path.join(SAVED_MODELS_DIR, "motion_meta.pkl"))

    logger.info(f"\nSaved model artifacts to: {SAVED_MODELS_DIR}")
    logger.info("=" * 70 + "\n")

if __name__ == "__main__":
    train_and_compare_models()
