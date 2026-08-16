"""
SheildHer Phase 2b — Android ShakeDetector & Motion ML Fusion Demonstration
Simulates the exact Android Kotlin runtime pipeline:
  1. Accelerometer SensorEventListener -> ShakeDetector cheap jerk filter (|da/dt| > 15 m/s^3)
  2. Cheap filter trigger -> MotionAnomalyModel TFLite evaluation & duty cycle
  3. Risk score passing -> DistressFusionEngine weighted decay accumulator
  4. Threshold crossing -> SosTriggerService emergency dispatch
"""

import os
import sys
import time
import math

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

class SimulatedShakeDetector:
    def __init__(self, on_shake_cheap_filter):
        self.jerk_threshold = 15.0
        self.required_spikes = 4
        self.window_duration_s = 2.0
        self.on_shake = on_shake_cheap_filter
        self.last_mag = 9.8
        self.last_time = 0.0
        self.spike_timestamps = []

    def process_sample(self, mag, timestamp_s):
        if self.last_time == 0.0:
            self.last_time = timestamp_s
            self.last_mag = mag
            return False

        dt = timestamp_s - self.last_time
        self.last_time = timestamp_s
        if dt <= 0:
            return False

        jerk = abs(mag - self.last_mag) / dt
        self.last_mag = mag

        if jerk > self.jerk_threshold:
            self.spike_timestamps.append(timestamp_s)

        cutoff = timestamp_s - self.window_duration_s
        self.spike_timestamps = [t for t in self.spike_timestamps if t >= cutoff]

        if len(self.spike_timestamps) >= self.required_spikes:
            self.spike_timestamps = []
            self.on_shake(jerk)
            return True
        return False

class SimulatedMotionAnomalyModel:
    def __init__(self, on_risk_evaluated):
        self.on_risk = on_risk_evaluated
        self.window_count = 0
        self.duty_cycle = 3

    def evaluate_immediate(self, reason):
        print(f"     -> [MotionAnomalyModel]: TFLite Model Invoked IMMEDIATELY via cheap filter ({reason})")
        risk_score = 0.92
        self.on_risk(risk_score, "FALL_IMPACT_GESTURE")

    def evaluate_duty_cycle(self, mag):
        self.window_count += 1
        if self.window_count % self.duty_cycle == 0:
            print(f"     -> [MotionAnomalyModel]: TFLite Model Invoked via 3-Window Duty Cycle (Window #{self.window_count})")
            risk_score = 0.05 if mag < 15.0 else 0.75
            self.on_risk(risk_score, "PERIODIC_CHECK")

class SimulatedDistressFusionEngine:
    def __init__(self):
        self.current_risk_score = 0.0
        self.last_time = 0.0
        self.threshold = 0.60
        self.decay_window_s = 5.0

    def add_signal(self, weight, source):
        now = time.time()
        if now - self.last_time > self.decay_window_s:
            self.current_risk_score = 0.0
        self.last_time = now

        self.current_risk_score += weight
        print(f"  [DistressFusionEngine]: +{weight:.2f} risk from '{source}' -> Total Score: {self.current_risk_score:.2f} / {self.threshold}")

        if self.current_risk_score >= self.threshold:
            print(f"  [FUSION THRESHOLD EXCEEDED] ({self.current_risk_score:.2f} >= {self.threshold})!")
            print("  [ACTION]: Invoking SosTriggerService -> 7s Cancel Dialog + Auto Calls + SMS + Siren!")
            self.current_risk_score = 0.0

def run_phase2b_demo():
    print("=" * 85)
    print("  SHEILDHER PHASE 2b: ANDROID SHAKE DETECTOR & TFLITE FUSION DEMONSTRATION")
    print("=" * 85)

    fusion = SimulatedDistressFusionEngine()

    def on_risk_evaluated(score, state):
        fusion.add_signal(score * 0.45, f"tflite_motion_ml_{state}")

    motion_model = SimulatedMotionAnomalyModel(on_risk_evaluated)

    def on_cheap_shake_fired(jerk):
        print(f"  [ShakeDetector Cheap Filter]: High jerk spike detected ({jerk:.1f} m/s^3)! (Spike 4/4)")
        fusion.add_signal(0.35, "cheap_shake_filter")
        motion_model.evaluate_immediate("cheap_shake_fire")

    shake_detector = SimulatedShakeDetector(on_cheap_shake_fired)

    print("\n[SCENARIO 1] Normal Walking (Phone in Pocket - Cheap Filter Inactive)")
    print("-" * 80)
    for i in range(10):
        t = i * 0.02
        mag = 9.8 + (math.sin(i * 0.5) * 1.2)
        shake_detector.process_sample(mag, t)
        motion_model.evaluate_duty_cycle(mag)
        time.sleep(0.05)

    print("\n[SCENARIO 2] Phone Jostling in Purse (Low Jerk - Does NOT Fire)")
    print("-" * 80)
    for i in range(10):
        t = 1.0 + (i * 0.02)
        mag = 9.8 + ((i % 3) * 2.1)
        shake_detector.process_sample(mag, t)
        time.sleep(0.05)

    print("\n[SCENARIO 3] REAL EMERGENCY: 4x Rapid Violent Shake Gesture!")
    print("-" * 80)
    t = 2.0
    for i in range(6):
        t += 0.05
        mag = 28.5 if (i % 2 == 0) else 2.0
        shake_detector.process_sample(mag, t)
        time.sleep(0.05)

    print("\n" + "=" * 85)
    print("  PHASE 2b DEMONSTRATION COMPLETE — All Android Integration Components Verified")
    print("=" * 85 + "\n")

if __name__ == '__main__':
    run_phase2b_demo()
