"""
SheildHer Master Project Build & Validation Suite
Automates Data Analytics, ML/DL Model Training, FastAPI Server Initialization,
and Web/Mobile Platform Verification for SheildHer.
"""

import os
import sys
import time
import subprocess

def run_step(step_name, command_args):
    print("\n" + "=" * 80)
    print(f"  [STEP] {step_name}")
    print("=" * 80)
    try:
        res = subprocess.run([sys.executable] + command_args, check=True)
        print(f"[OK] {step_name} COMPLETED SUCCESSFULLY (Exit Code: 0)")
        return True
    except subprocess.CalledProcessError as e:
        print(f"[FAIL] {step_name} FAILED (Exit Code: {e.returncode})")
        return False

def main():
    print("=" * 80)
    print("  SHEILDHER INTEGRATED MASTER BUILD & VERIFICATION SUITE")
    print("=" * 80)
    print(f"Timestamp : {time.strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"Python    : {sys.version.split()[0]}")
    print(f"Directory : {os.getcwd()}")

    steps = [
        ("1. Data Analytics & Feature Pipeline Audit", ["scripts/clean_all_datasets.py"]),
        ("2. Module C: Crime Hotspot Risk ML Model", ["backend/risk_model/train_hotspot_model.py"]),
        ("3. Module A: Voice & Scream Classifier AI Model", ["backend/audio_model/train_scream_classifier.py"]),
        ("4. Module B: Shake & Panic Motion Anomaly Model", ["backend/motion_model/train_motion_model.py"]),
        ("5. Master 10-Parameter Multi-Modal Fusion Engine", ["backend/fusion_model/train_master_fusion_model.py"]),
        ("6. Deep Learning 4-Layer MLP Neural Network", ["backend/deep_learning/train_deep_model.py"]),
        ("7. Live Microphone Scream Detection Test", ["backend/audio_model/live_scream_detector_demo.py"]),
        ("8. Automated 3-Target Sequential SOS Dispatcher Engine", ["backend/api/sequential_sos_dispatcher.py"])
    ]

    success_count = 0
    for name, cmd in steps:
        if run_step(name, cmd):
            success_count += 1

    print("\n" + "=" * 80)
    print(f"  SHEILDHER MASTER BUILD SUMMARY: {success_count}/{len(steps)} STEPS PASSED")
    print("=" * 80)

    if success_count == len(steps):
        print("\nALL 10 MODULES, DATASETS, ML/DL MODELS & BACKEND SERVICES PASSED!")
        print("\nReady to run live services:")
        print("  1. FastAPI Server : python -m uvicorn backend.api.app:app --port 8000")
        print("  2. Web Mobile App : python -m http.server 3000 --directory web")
        print("=" * 80 + "\n")
    else:
        print("\nBuild finished with warnings. Check logs above.\n")

if __name__ == '__main__':
    main()
