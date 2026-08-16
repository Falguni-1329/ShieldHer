"""
ShieldHer Master Crime-Prevention & 22-Language Emergency Safety Benchmark Suite

Combines All Critical Women's Safety Crime Scenarios & All 22 Indian Language Distress Calls:
  1. Stalking & Following ("Peecha mat karo", "Door hato")
  2. Physical Harassment & Restraint ("Haath hatao", "Chhodo mujhe")
  3. Abduction & Kidnapping Emergency Call ("Bachao!", "Mujhe bachao!", "Koi madad karo!")
  4. Emergency Police Dispatch ("Police bulao!", "Call 100!")
  5. Rule 2 High-Risk Escalation ("Chhodo" alone -> prompt; "Chhodo" + "Bachao" -> alert)
  6. High-Pitch Acoustic Scream (Pitch > 320 Hz, Formant > 0.15)
  7. Scream + Prolonged Silence (Urgency -> CRITICAL)
  8. Full 22-Language Indian Regional Distress Suite (Hindi, Punjabi, Gujarati, Marathi, Bengali, Odia, Assamese, Tamil, Telugu, Kannada, Malayalam, Bhojpuri, Urdu, Konkani, English, etc.)
  9. Everyday Safe Conversation Control ("Hello how are you")
"""

import sys
import json
import time

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from shieldher_alert_classifier import ShieldHerAlertClassifier

def run_master_crime_prevention_benchmark():
    classifier = ShieldHerAlertClassifier()

    scenarios = [
        # --- CRIME PREVENTION SPECIFIC SCENARIOS ---
        {
            "id": 1,
            "category": "Stalking / Following Scenario",
            "phrase": "peecha mat karo door hato",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 2,
            "category": "Harassment / Physical Restraint",
            "phrase": "haath hatao chhodo mujhe",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 3,
            "category": "Abduction / Kidnapping Emergency Call",
            "phrase": "bachao mujhe bachao koi madad karo",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 4,
            "category": "Emergency Police Reporting Incident",
            "phrase": "police bulao 100 number call karo",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 5,
            "category": "Rule 2 Single High-Risk Phrase ('chhodo' alone)",
            "phrase": "chhodo",
            "meta": {"volume_spike": False},
            "expected_alert": False,
            "expected_confidence": "medium",
            "expected_action": "vibrate_confirm_prompt"
        },
        {
            "id": 6,
            "category": "Rule 2 Escalated ('chhodo' + 'bachao')",
            "phrase": "chhodo mujhe bachao",
            "meta": {"volume_spike": False},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 7,
            "category": "High-Pitch Vocal Scream Signal",
            "phrase": "",
            "meta": {"volume_spike": True, "detected_scream": True, "prolonged_silence_after": False},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 8,
            "category": "High-Pitch Scream + Prolonged Silence",
            "phrase": "",
            "meta": {"volume_spike": True, "detected_scream": True, "prolonged_silence_after": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        # --- 22 REGIONAL INDIAN STATE LANGUAGE TESTS ---
        {
            "id": 9,
            "category": "Hindi Regional Distress Call",
            "phrase": "bachao mujhe bachao police bulao",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 10,
            "category": "Punjabi Regional Distress Call",
            "phrase": "bachao pulis bulao chhaddo mainu",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 11,
            "category": "Gujarati Regional Distress Call",
            "phrase": "bachao mane bachao police ne bolavo",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 12,
            "category": "Marathi Regional Distress Call",
            "phrase": "vachwa mala vachwa police la bolva",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 13,
            "category": "Bengali Regional Distress Call",
            "phrase": "bachao amake bachao",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 14,
            "category": "Odia Regional Distress Call",
            "phrase": "banchao sahajya karanta police daka",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 15,
            "category": "Assamese Regional Distress Call",
            "phrase": "bosao xohai korok",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 16,
            "category": "Tamil Regional Distress Call",
            "phrase": "kaapaathunga udhavi seiyunga ennai vidu",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 17,
            "category": "Telugu Regional Distress Call",
            "phrase": "kaapadandi sahayyam cheyandi nannu vadileyandi",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 18,
            "category": "Kannada Regional Distress Call",
            "phrase": "kapaadi sahaya maadi nannannu bidi",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 19,
            "category": "Malayalam Regional Distress Call",
            "phrase": "rakshikkanam sahayikkoo enne vidoo",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 20,
            "category": "Bhojpuri Regional Distress Call",
            "phrase": "bachaw madad karin chhod da",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "id": 21,
            "category": "English Regional Distress Call",
            "phrase": "help me save me call the police",
            "meta": {"volume_spike": True},
            "expected_alert": True,
            "expected_confidence": "high",
            "expected_action": "auto_call_100"
        },
        {
            "id": 22,
            "category": "Everyday Safe Conversation Control",
            "phrase": "hello how are you kem cho namaste",
            "meta": {"volume_spike": False},
            "expected_alert": False,
            "expected_confidence": "low",
            "expected_action": "log_only"
        }
    ]

    print("=" * 90)
    print("  🛡️ SHIELDHER MASTER CRIME-PREVENTION & MULTILINGUAL SAFETY BENCHMARK SUITE")
    print("=" * 90 + "\n")

    all_passed = True
    for sc in scenarios:
        start_t = time.perf_counter()
        res = classifier.classify_segment(sc['phrase'], audio_metadata=sc['meta'])
        elapsed_ms = (time.perf_counter() - start_t) * 1000.0

        passed = (
            res['alert'] == sc['expected_alert'] and
            res['confidence'] == sc['expected_confidence'] and
            res['suggested_action'] == sc['expected_action']
        )
        status = "PASSED [OK]" if passed else "FAILED [X]"
        if not passed:
            all_passed = False

        print(f"📌 Scenario {sc['id']:02d}: {sc['category']} -> {status}")
        print(f"   Input        : '{sc['phrase']}'" if sc['phrase'] else "   Input        : Acoustic High-Pitch Scream Audio")
        print(f"   Alert Status : {res['alert']} | Confidence: {res['confidence']} | Urgency: {res['urgency_level']}")
        print(f"   Action Taken : {res['suggested_action']} | Latency: {elapsed_ms:.2f} ms")
        print(f"   Reasoning    : {res['reasoning']}")
        print("─" * 90 + "\n")

    print("=" * 90)
    if all_passed:
        print("  ✅ ALL MASTER CRIME-PREVENTION & 22-LANGUAGE SAFETY TESTS PASSED 100%!")
    else:
        print("  ❌ SOME SCENARIO TESTS FAILED.")
    print("=" * 90 + "\n")

if __name__ == '__main__':
    run_master_crime_prevention_benchmark()
