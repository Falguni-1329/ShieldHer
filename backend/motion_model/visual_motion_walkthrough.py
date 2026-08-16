"""
SheildHer Real-Time Interactive Visual Motion Pipeline Demonstration
Renders animated ASCII status meters for Acceleration, Jerk Rate, TFLite Risk,
and Distress Fusion Accumulator bar as simulated movement occurs.
"""

import sys
import time
import math

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def render_bar(val, max_val, length=25, color_symbol="█"):
    ratio = min(max(val / max_val, 0.0), 1.0)
    filled = int(ratio * length)
    bar = color_symbol * filled + "░" * (length - filled)
    return f"[{bar}] {val:5.1f} / {max_val:.1f}"

def run_visual_walkthrough():
    print("=" * 80)
    print("  🛡️ SHEILDHER STEP-BY-STEP LIVE MOTION PIPELINE VISUAL WALKTHROUGH")
    print("=" * 80)

    print("\nSystem Architecture Status:")
    print("  [1] Hardware Accelerometer : ACTIVE (50 Hz Sampling)")
    print("  [2] Cheap Jerk Filter      : ARMED (Threshold: > 15.0 m/s³)")
    print("  [3] TFLite On-Device ML    : READY (app/src/main/assets/motion_model.tflite)")
    print("  [4] Distress Fusion Engine  : LISTENING (Risk Threshold: 0.60)")
    print("  [5] Core SOS Service       : STANDBY (Full-Screen Lock-Screen Intent)")

    input("\n👉 Press ENTER to start real-time movement simulation...")

    scenarios = [
        ("1. Walking Normal Cadence", 9.8, 1.2, 2.1, 0.05, "NORMAL"),
        ("2. Phone Bouncing in Pocket", 11.2, 2.4, 6.5, 0.08, "NORMAL"),
        ("3. Sudden Impact / Drop (Freefall)", 24.5, 6.8, 18.2, 0.88, "FALL_IMPACT"),
        ("4. FORCEFUL VIOLENT PHONE SHAKE SOS", 28.9, 8.5, 34.5, 0.96, "EMERGENCY_SHAKE")
    ]

    fusion_score = 0.0

    for name, accel, gyro, jerk, tflite_risk, state in scenarios:
        print("\n" + "═" * 80)
        print(f"  SCENARIO: {name}")
        print("═" * 80)

        for frame in range(1, 6):
            # Vary values slightly per frame
            c_accel = accel + (math.sin(frame) * 0.8)
            c_jerk = jerk + (math.cos(frame) * 1.5)
            
            print(f"\r  Frame {frame}/5 | Accel: {render_bar(c_accel, 30.0)} | Jerk: {render_bar(c_jerk, 40.0)}", end="")
            time.sleep(0.3)
        print()

        cheap_fired = jerk > 15.0
        print(f"  • Cheap Jerk Filter Check : {'⚡ FIRED (>15.0 m/s³)' if cheap_fired else '🟢 PASSIVE (Low Jerk)'}")

        if cheap_fired or tflite_risk > 0.5:
            print(f"  • TFLite Inference Output : {render_bar(tflite_risk * 100, 100.0, 20)}% Risk ({state})")
            added_risk = 0.35 if cheap_fired else 0.0
            added_risk += tflite_risk * 0.45
            fusion_score += added_risk
        else:
            print(f"  • TFLite Inference Output : 🟢 Bypassed (3-Window Duty Cycle Active)")

        print(f"  • Fusion Risk Accumulator : {render_bar(fusion_score, 1.0, 20, '🔴' if fusion_score >= 0.6 else '🟢')}")

        if fusion_score >= 0.60:
            print("\n  🚨 [CRITICAL ALERT]: FUSION RISK THRESHOLD EXCEEDED (>= 0.60)!")
            print("  🆘 [SOS SERVICE TRIGGERED]:")
            print("     1. Display 7-Second Lock-Screen Cancel Countdown Dialog")
            print("     2. Start Loud Siren & Strobe Flashlight")
            print("     3. Auto-Call Contact 1 -> Contact 2 -> 112")
            print("     4. Dispatch Auto-SMS with Google Maps Live Link")
            print("     5. Stream 5s GPS Updates to Firestore & PWA Web Dashboard")
            fusion_score = 0.0

        time.sleep(1.0)

    print("\n" + "=" * 80)
    print("  ✅ VISUAL WALKTHROUGH COMPLETE — All 5 Pipeline Steps Operating Successfully")
    print("=" * 80 + "\n")

if __name__ == '__main__':
    run_visual_walkthrough()
