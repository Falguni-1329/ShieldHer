"""
ShieldHer Alert Detector Classifier — Interactive Live Demo

Demonstrates real-time safety classification on:
1. Preset Test Scenarios (Everyday Greetings, Single High-Risk Phrases, Distress Calls, Screams + Silence)
2. Live Microphone Voice Input (SpeechRecognition + Acoustic Scream + Classifier Engine)

Outputs valid JSON according to ShieldHer Alert Classifier Specification.
"""

import os
import sys
import time
import json
import numpy as np
from shieldher_alert_classifier import ShieldHerAlertClassifier

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

HAS_SOUNDDEVICE = False
try:
    import sounddevice as sd
    HAS_SOUNDDEVICE = True
except Exception:
    pass

HAS_SPEECH_REC = False
try:
    import speech_recognition as sr
    HAS_SPEECH_REC = True
except Exception:
    pass

def run_preset_scenarios(classifier):
    print("=" * 85)
    print("  🛡️ SHIELDHER ALERT DETECTOR CLASSIFIER: PRESET SCENARIO DEMO")
    print("=" * 85 + "\n")

    scenarios = [
        {
            "title": "Scenario 1: Everyday Non-Alert Conversation",
            "transcript": "hello how are you kem cho namaste",
            "metadata": {"volume_spike": False, "detected_scream": False, "prolonged_silence_after": False}
        },
        {
            "title": "Scenario 2: Single High-Risk Phrase ('Chhodo' alone - Rule 2)",
            "transcript": "chhodo",
            "metadata": {"volume_spike": False, "detected_scream": False, "prolonged_silence_after": False}
        },
        {
            "title": "Scenario 3: Single Emergency Distress Call ('Bachao!')",
            "transcript": "bachao",
            "metadata": {"volume_spike": True, "detected_scream": False, "prolonged_silence_after": False}
        },
        {
            "title": "Scenario 4: High-Risk + Distress Keyword ('Chhodo mujhe bachao!')",
            "transcript": "chhodo mujhe bachao",
            "metadata": {"volume_spike": True, "detected_scream": False, "prolonged_silence_after": False}
        },
        {
            "title": "Scenario 5: Emergency Action Police Request ('Police bulao!')",
            "transcript": "police bulao",
            "metadata": {"volume_spike": True, "detected_scream": False, "prolonged_silence_after": False}
        },
        {
            "title": "Scenario 6: Distress Keyword followed by Prolonged Silence (Rule 5 Escalation)",
            "transcript": "bachao",
            "metadata": {"volume_spike": True, "detected_scream": False, "prolonged_silence_after": True}
        }
    ]

    for sc in scenarios:
        print(f"📌 {sc['title']}")
        print(f"   Input Transcript : '{sc['transcript']}'")
        print(f"   Audio Metadata   : {sc['metadata']}")
        
        result = classifier.classify_segment(sc['transcript'], audio_metadata=sc['metadata'])
        
        print("\n   CLASSIFICATION JSON OUTPUT:")
        print(json.dumps(result, indent=4, ensure_ascii=False))
        print("─" * 85 + "\n")

def run_live_mic_demo(classifier, duration_sec=3.0, sample_rate=16000):
    print("=" * 85)
    print("  🎙️ SHIELDHER ALERT DETECTOR: LIVE MICROPHONE DEMO")
    print("=" * 85)

    if not HAS_SOUNDDEVICE:
        print("  ⚠️ Sounddevice library not available for microphone recording.")
        return

    print("\n" + "─" * 85)
    print("  GET READY TO SPEAK OR SCREAM INTO YOUR MICROPHONE FOR 3 SECONDS:")
    print("  --> Try saying: 'Hello how are you'         ==> alert: false (log_only)")
    print("  --> Try saying: 'Chhodo'                    ==> alert: false, confidence: medium (vibrate_confirm_prompt)")
    print("  --> Try saying: 'Bachao!' or 'Police bulao!' ==> alert: true, confidence: high (auto_call)")
    print("─" * 85 + "\n")

    print(">>> 🔴 [RECORDING NOW FOR 3 SECONDS... SPEAK!] <<<")
    raw_rec = sd.rec(int(duration_sec * sample_rate), samplerate=sample_rate, channels=1, dtype='float32')
    sd.wait()
    audio_data = raw_rec.flatten()
    print(">>> 🟢 [RECORDING FINISHED! TRANSCRIBING & CLASSIFYING...] <<<\n")

    audio_int16 = (audio_data * 32767).astype(np.int16)
    peak_amp = float(np.max(np.abs(audio_data)))
    rms_energy = float(np.sqrt(np.mean(audio_data ** 2)))

    fft_spec = np.abs(np.fft.rfft(audio_data))
    fft_freqs = np.fft.rfftfreq(len(audio_data), 1.0 / sample_rate)
    vocal_mask = (fft_freqs >= 100.0) & (fft_freqs <= 3000.0)
    pitch_hz = float(fft_freqs[vocal_mask][np.argmax(fft_spec[vocal_mask])]) if np.any(vocal_mask) else 0.0

    high_freq_mask = (fft_freqs >= 1000.0) & (fft_freqs <= 3000.0)
    formant_ratio = float(np.sum(fft_spec[high_freq_mask]) / (np.sum(fft_spec) + 1e-6))

    is_scream = (pitch_hz > 320.0 and formant_ratio > 0.15 and rms_energy > 0.018)
    vol_spike = (peak_amp > 0.15)

    spoken_text = ""
    if HAS_SPEECH_REC:
        try:
            r = sr.Recognizer()
            audio_bytes = audio_int16.tobytes()
            audio_data_sr = sr.AudioData(audio_bytes, sample_rate, 2)
            spoken_text = r.recognize_google(audio_data_sr, language="hi-IN").lower().strip()
        except Exception:
            try:
                r = sr.Recognizer()
                audio_bytes = audio_int16.tobytes()
                audio_data_sr = sr.AudioData(audio_bytes, sample_rate, 2)
                spoken_text = r.recognize_google(audio_data_sr, language="en-IN").lower().strip()
            except Exception:
                pass

    print(f"  * Extracted Transcribed Speech : '{spoken_text}'" if spoken_text else "  * Transcribed Speech : (No vocal speech or non-speech noise)")
    print(f"  * Audio Metrics Extracted       : Peak Amp = {peak_amp:.4f}, Pitch = {pitch_hz:.1f} Hz, Scream Detected = {is_scream}\n")

    audio_meta = {
        "volume_spike": vol_spike,
        "detected_scream": is_scream,
        "detected_crying": False,
        "prolonged_silence_after": False
    }

    result = classifier.classify_segment(spoken_text, audio_metadata=audio_meta)

    print("CLASSIFICATION JSON RESULT:")
    print(json.dumps(result, indent=4, ensure_ascii=False))
    print("=" * 85 + "\n")

def main():
    classifier = ShieldHerAlertClassifier()
    run_preset_scenarios(classifier)
    run_live_mic_demo(classifier)

if __name__ == '__main__':
    main()
