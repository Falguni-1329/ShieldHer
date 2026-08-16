"""
SheildHer Module C: Crime Hotspot Risk Model Trainer
Trains DBSCAN Spatial Clustering + Random Forest Risk Level Classifier
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix
from sklearn.preprocessing import StandardScaler, LabelEncoder

def train_crime_hotspot_model():
    print("=" * 70)
    print("  SHEILDHER MODULE C: CRIME HOTSPOT RISK MODEL TRAINING")
    print("=" * 70)

    # 1. Load Dataset
    data_path = 'Dataset/SheildHer_Crime_Dataset_Cleaned.csv'
    if not os.path.exists(data_path):
        data_path = 'SheildHer_Crime_Dataset_Cleaned.csv'
        
    print(f"\n[STEP 1] Loading cleaned crime dataset: {data_path}")
    df = pd.read_csv(data_path)
    print(f"-> Total records loaded: {len(df):,}")

    # 2. DBSCAN Spatial Clustering (Hotspot Identification)
    print("\n[STEP 2] Running DBSCAN Spatial Clustering...")
    coords = df[['Latitude', 'Longitude']].dropna().values
    
    # Haversine distance clustering
    coords_rad = np.radians(coords)
    dbscan = DBSCAN(eps=0.05, min_samples=5, metric='haversine')
    df['Cluster_ID'] = dbscan.fit_predict(coords_rad)
    
    n_clusters = len(set(df['Cluster_ID'])) - (1 if -1 in df['Cluster_ID'] else 0)
    n_noise = list(df['Cluster_ID']).count(-1)
    print(f"-> Spatial Crime Hotspot Clusters Identified: {n_clusters}")
    print(f"-> Outlier/Noise Points: {n_noise:,}")

    # 3. Feature Engineering for Risk Classifier
    print("\n[STEP 3] Feature Engineering...")
    le_time = LabelEncoder()
    df['Time_Enc'] = le_time.fit_transform(df['Time_of_Day'].astype(str))
    
    le_crime = LabelEncoder()
    df['Crime_Enc'] = le_crime.fit_transform(df['Crime_Type'].astype(str))

    X_features = ['Latitude', 'Longitude', 'Time_Enc', 'Crime_Enc', 'Reported_Cases', 'Crime_Rate_Per_Lakh', 'Cluster_ID']
    X = df[X_features].copy()
    
    le_target = LabelEncoder()
    y = le_target.fit_transform(df['Risk_Level'].astype(str))

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # 4. Model Training & Validation Split
    print("\n[STEP 4] Training Random Forest & Gradient Boosting Risk Classifier...")
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    model = RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    
    print("\n" + "=" * 70)
    print("                 MODEL EVALUATION METRICS")
    print("=" * 70)
    print(f"Overall Accuracy: {acc * 100:.2f}%\n")
    print("Classification Report:")
    target_names = [str(cls) for cls in le_target.classes_]
    print(classification_report(y_test, y_pred, target_names=target_names))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    # 5. Export Model Artifacts
    os.makedirs('backend/risk_model', exist_ok=True)
    model_export = {
        'model': model,
        'scaler': scaler,
        'le_time': le_time,
        'le_crime': le_crime,
        'le_target': le_target,
        'dbscan': dbscan,
        'feature_names': X_features
    }
    
    export_path = 'backend/risk_model/hotspot_model.pkl'
    joblib.dump(model_export, export_path)
    print(f"\n[STEP 5] Model Artifact Saved Successfully: {export_path}")
    print("=" * 70 + "\n")

if __name__ == '__main__':
    train_crime_hotspot_model()
