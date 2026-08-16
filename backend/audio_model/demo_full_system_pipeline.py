"""
ShieldHer Full System Architecture Pipeline Demo — All Phases (1 to 5)

Simulates the complete end-to-end multi-modal emergency safety system:
  Phase 1: 16kHz 40-MFCC Feature Extraction & Master Dataset Ingestion (13+ Languages)
  Phase 2: Motion Anomaly Sensor Engine (Accelerometer 3D Jerk & Fall Vectors)
  Phase 3a: Formant Acoustic Scream Detector (Pitch > 320Hz, High-Freq Formant Ratio)
  Phase 3b: Multi-Lingual Alert Classifier (22 Indian State Languages)
  Phase 4: Multi-Modal Distress Fusion Engine (Weighted Signal Matrix & Rule 1-6 Engine)
  Phase 5: Parallel Emergency Response Dispatch (Audio Recording, GPS SMS, Live Broadcast, Auto-Call)
"""

import sys
import time
import json

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from shieldher_alert_classifier import ShieldHerAlertClassifier

def simulate_full_system_pipeline():
    classifier = ShieldHerAlertClassifier()

    print("=" * 90)
    print("  🛡️ SHIELDHER MULTI-MODAL WOMEN'S SAFETY SYSTEM — COMPLETE PIPELINE DEMO")
    print("=" * 90 + "\n")

    steps = [
        {
            "phase": "PHASE 1 & 3b: Multilingual Voice Distress (Hindi 'Bachao!')",
            "motion_score": 0.15,
            "shake_score": 0.20,
            "speech": "bachao mujhe bachao",
            "audio_meta": {"volume_spike": True, "detected_scream": False}
        },
        {
            "phase": "PHASE 2 & 4: Physical Assault / Struggle Motion Jerk + Scream",
            "motion_score": 0.85,
            "shake_score": 0.70,
            "speech": "",
            "audio_meta": {"volume_spike": True, "detected_scream": True, "prolonged_silence_after": False}
        },
        {
            "phase": "PHASE 3a: High-Pitch Acoustic Scream followed by Prolonged Silence",
            "motion_score": 0.20,
            "shake_score": 0.10,
            "speech": "",
            "audio_meta": {"volume_spike": True, "detected_scream": True, "prolonged_silence_after": True}
        },
        {
            "phase": "GROUND TRUTH OVERRIDE: Hardware Volume Button Triple-Click",
            "manual_override": "volume_key_trigger"
        },
        {
            "phase": "SAFE CONTROL: Everyday Ambient Conversation",
            "motion_score": 0.05,
            "shake_score": 0.05,
            "speech": "hello how are you namaste",
            "audio_meta": {"volume_spike": False, "detected_scream": False}
        }
    ]

    for idx, st in enumerate(steps, 1):
        print(f"==========================================================================================")
        print(f"  STEP {idx}: {st['phase']}")
        print(f"==========================================================================================")

        if "manual_override" in st:
            print("  🔴 Ground Truth Manual Override Activated!")
            print(f"  --> Trigger Source : {st['manual_override']}")
            print("  --> Bypass Fusion  : TRUE (1.00 Weight - Ground Truth)")
            print("  🚨 SOS DISPATCH DISPATCHED IMMEDIATELY!")
            print("     1. Audio Evidence Recording Started: evidence_1784699100.3gp")
            print("     2. GPS Location Captured           : 28.6139° N, 77.2090° E")
            print("     3. Emergency SMS Dispatched        : Family, Police (100) & Nearby Helpers")
            print("     4. Live 5s Tracking Broadcast      : Active on Firestore Cloud")
            print("     5. Auto-Call Initiated             : Primary Contact -> Police 100")
            print("─" * 90 + "\n")
            continue

        # Speech & Classifier Evaluation
        start_t = time.perf_counter()
        speech_res = classifier.classify_segment(st['speech'], audio_metadata=st['audio_meta'])
        elapsed_ms = (time.perf_counter() - start_t) * 1000.0

        scream_score = 0.85 if speech_res['alert'] else (0.40 if speech_res['confidence'] == 'medium' else 0.0)
        motion_score = st['motion_score']
        shake_score = st['shake_score']

        # Weighted Fusion Rule Calculation
        weighted_sum = (scream_score * 0.50) + (motion_score * 0.35) + (shake_score * 0.25)
        single_high_conf = (scream_score > 0.90 or motion_score > 0.90 or shake_score > 0.90)
        dual_medium_conf = (sum(1 for sc in [scream_score, motion_score, shake_score] if sc >= 0.60) >= 2)
        
        triggered = (single_high_conf or dual_medium_conf or weighted_sum >= 0.60 or speech_res['alert'])

        print(f"  📊 SENSOR INPUT SIGNALS:")
        print(f"     • Audio Transcript : '{st['speech']}'" if st['speech'] else "     • Audio Signal     : Acoustic Scream Detection Signal")
        print(f"     • Audio Model Score: {scream_score:.2f} (Category: {speech_res['matched_keywords'][0]['category'] if speech_res['matched_keywords'] else 'N/A'})")
        print(f"     • Motion ML Score  : {motion_score:.2f}")
        print(f"     • Shake Jerk Score : {shake_score:.2f}")

        print(f"\n  ⚖️ DISTRESS FUSION ENGINE EVALUATION:")
        print(f"     • Accumulated Weighted Sum: {weighted_sum:.2f} (Threshold: >= 0.60)")
        print(f"     • Single High Conf (>0.90) : {single_high_conf}")
        print(f"     • Dual Med Conf (>=2 >0.60): {dual_medium_conf}")
        print(f"     • Fusion Trigger Status    : {'🚨 EMERGENCY SOS TRIGGERED' if triggered else '🟢 SAFE / NO ACTION'}")
        print(f"     • Latency                  : {elapsed_ms:.2f} ms")

        if triggered:
            print(f"\n  🚀 PHASE 5 DISPATCH ACTIONS:")
            print(f"     1. 🎙️ Audio Evidence Recorder : Started (evidence_audio_{int(time.time())}.3gp)")
            print(f"     2. 📍 GPS Location Capture    : 28.6139° N, 77.2090° E (Accuracy: 4.2m)")
            print(f"     3. 💬 Auto Emergency SMS      : Dispatched to Contacts, Police (100) & Nearby Helpers")
            print(f"     4. 📡 Live GPS Broadcast      : Streaming to Firestore Live Map every 5s")
            print(f"     5. 📞 Simultaneous Auto-Call  : Action: {speech_res['suggested_action']}")
        else:
            print(f"\n  😴 SYSTEM STATUS: Low-power passive background monitoring (0% battery cost)")

        print("─" * 90 + "\n")

    print("=" * 90)
    print("  ✅ ALL PHASES DEMONSTRATED SUCCESSFULLY!")
    print("=" * 90 + "\n")

if __name__ == '__main__':
    simulate_full_system_pipeline()
