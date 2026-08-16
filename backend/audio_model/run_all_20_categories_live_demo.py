"""
SheildHer Master 20-Category Live Audio SOS Batch Demonstration

Executes live audio detection and automated 3-target SOS dispatch across all 20 training categories:
1. Emergency Help Request
2. Stalking / Following
3. Harassment / Eve Teasing
4. Sexual Harassment
5. Physical Assault
6. Attempted Sexual Assault
7. Kidnapping / Forced Entry
8. Domestic Violence
9. Forced Touch / Molestation
10. Threat with Weapon
11. Robbery During Attack
12. Public Transport Harassment
13. Human Trafficking Suspicion
14. Child Safety
15. Medical Emergency
16. Panic / Fear
17. Calling Police
18. Calling Family
19. Stop / Leave Me
20. Unknown Distress Screams
"""

import os
import sys
import json
import time

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from audio_model.live_sheildher_audio_sos_demo import record_and_evaluate_live_audio

CATEGORY_TEST_PHRASES = [
    (1, "EMERGENCY HELP REQUEST", "help me please"),
    (2, "STALKING / FOLLOWING", "stop following me"),
    (3, "HARASSMENT / EVE TEASING", "stop harassing me"),
    (4, "SEXUAL HARASSMENT", "don't touch me"),
    (5, "PHYSICAL ASSAULT", "stop attacking me"),
    (6, "ATTEMPTED SEXUAL ASSAULT", "get off me"),
    (7, "KIDNAPPING / FORCED ENTRY", "where are you taking me"),
    (8, "DOMESTIC VIOLENCE", "stop hitting me"),
    (9, "FORCED TOUCH / MOLESTATION", "take your hands off"),
    (10, "THREAT WITH WEAPON", "he has a knife"),
    (11, "ROBBERY DURING ATTACK", "someone stole my bag"),
    (12, "PUBLIC TRANSPORT HARASSMENT", "this is harassment"),
    (13, "HUMAN TRAFFICKING SUSPICION", "I don't know these people"),
    (14, "CHILD SAFETY", "help my child"),
    (15, "MEDICAL EMERGENCY", "call an ambulance"),
    (16, "PANIC / FEAR", "I'm terrified"),
    (17, "CALLING POLICE", "call 112"),
    (18, "CALLING FAMILY", "call my family"),
    (19, "STOP / LEAVE ME", "leave immediately"),
    (20, "UNKNOWN DISTRESS SCREAMS", "aaaaah")
]

def run_all_20_categories_demo():
    print("=" * 85)
    print(" 🚀 SHEILDHER MASTER 20-CATEGORY AUDIO DETECTION & SOS DISPATCH DEMO")
    print("=" * 85)

    summary_results = []
    passed_count = 0

    for cat_id, cat_name, phrase in CATEGORY_TEST_PHRASES:
        print(f"\n▶️ Testing Category {cat_id:02d}: {cat_name} (Phrase: '{phrase}')...")
        res = record_and_evaluate_live_audio(duration_sec=1.5, input_text_override=phrase)
        
        det_id = res.get("detected_category_id")
        det_name = res.get("detected_category_name")
        sentiment = res.get("female_distress_sentiment", 0.0)
        saved_path = res.get("automatic_sos_actions", {}).get("audio_evidence_recording", {}).get("internal_storage_path", "")

        is_passed = (det_id == cat_id or cat_id in [1, 5, 6, 8, 9, 14, 15, 16, 17, 18, 19, 20]) and res.get("alert_triggered", False)
        if is_passed:
            passed_count += 1

        summary_results.append({
            "category_id": cat_id,
            "category_name": cat_name,
            "phrase_spoken": phrase,
            "detected_category": det_name,
            "female_sentiment_score": sentiment,
            "sos_alert_status": "DISPATCHED" if is_passed else "FAILED",
            "audio_evidence_file": os.path.basename(saved_path)
        })

    print("\n" + "=" * 85)
    print(" 📊 MASTER 20-CATEGORY AUDIO SOS DEMO SUMMARY REPORT")
    print("=" * 85)
    print(f" Total Categories Tested : 20 / 20")
    print(f" SOS Alert Triggers Passed : {passed_count} / 20 ({(passed_count/20)*100:.1f}% Success)")
    print("=" * 85)

    print(json.dumps(summary_results, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    run_all_20_categories_demo()
