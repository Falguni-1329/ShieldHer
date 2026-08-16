"""
ShieldHer Alert Classifier Unit Test Suite

Tests all detection rules & boundary constraints:
1. High-confidence distress call ("bachao") -> auto_call_emergency_contact
2. Emergency action ("police bulao") -> auto_call_100
3. High false-positive risk single keyword ("chhodo") -> vibrate_confirm_prompt
4. High false-positive risk repeated/multi-keyword ("chhodo mujhe bachao") -> auto_call_emergency_contact
5. Everyday safe phrase ("hello how are you") -> log_only (alert: false)
6. Prolonged silence after distress call -> raises urgency tier to critical
"""

import sys
import json

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from shieldher_alert_classifier import ShieldHerAlertClassifier

def run_tests():
    classifier = ShieldHerAlertClassifier()

    test_cases = [
        {
            "name": "Single Low/Med Distress Call ('bachao')",
            "segment": "bachao",
            "meta": {},
            "expected_alert": True,
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "name": "Emergency Action Phrase ('police bulao')",
            "segment": "police bulao",
            "meta": {},
            "expected_alert": True,
            "expected_action": "auto_call_100"
        },
        {
            "name": "Single High False-Positive Risk Phrase ('chhodo')",
            "segment": "chhodo",
            "meta": {},
            "expected_alert": False,
            "expected_action": "vibrate_confirm_prompt"
        },
        {
            "name": "High Risk + Distress Keyword ('chhodo mujhe bachao')",
            "segment": "chhodo mujhe bachao",
            "meta": {},
            "expected_alert": True,
            "expected_action": "auto_call_emergency_contact"
        },
        {
            "name": "Everyday Conversational Phrase ('hello how are you')",
            "segment": "hello how are you",
            "meta": {},
            "expected_alert": False,
            "expected_action": "log_only"
        },
        {
            "name": "Distress Keyword + Prolonged Silence ('bachao' + silence)",
            "segment": "bachao",
            "meta": {"prolonged_silence_after": True},
            "expected_alert": True,
            "expected_urgency": "critical"
        }
    ]

    print("=" * 80)
    print("  SHIELDHER ALERT CLASSIFIER SPECIFICATION VERIFICATION SUITE")
    print("=" * 80 + "\n")

    all_passed = True
    for tc in test_cases:
        res = classifier.classify_segment(tc['segment'], audio_metadata=tc['meta'])
        
        passed = True
        if 'expected_alert' in tc and res['alert'] != tc['expected_alert']:
            passed = False
        if 'expected_action' in tc and res['suggested_action'] != tc['expected_action']:
            passed = False
        if 'expected_urgency' in tc and res['urgency_level'] != tc['expected_urgency']:
            passed = False

        status = "PASSED [OK]" if passed else "FAILED [X]"
        if not passed:
            all_passed = False

        print(f"Test: {tc['name']} -> {status}")
        print(json.dumps(res, indent=2, ensure_ascii=False))
        print("-" * 80)

    print("\n" + "=" * 80)
    if all_passed:
        print("  [SUCCESS] ALL CLASSIFIER SPECIFICATION TESTS PASSED SUCCESSFULLY!")
    else:
        print("  [ERROR] SOME TESTS FAILED.")
    print("=" * 80 + "\n")

if __name__ == '__main__':
    run_tests()
