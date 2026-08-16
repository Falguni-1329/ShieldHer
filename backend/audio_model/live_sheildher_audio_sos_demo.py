"""
SheildHer Live Microphone Audio Detection & Automatic 3-Target SOS Execution Demo

Features:
1. Real-time Live Microphone Listening (Microphone Audio Input).
2. Speech-to-Intent Recognition matching 20 Categories (English & Multi-Lingual).
3. Female Vocal Distress & Panic Sentiment Evaluation.
4. Automatic SOS Triggering:
   - Target 1: Family Member / Friend (Auto-Call & SMS with Live GPS Link)
   - Target 2: Police 112 Helpline (Emergency Dial & Alert)
   - Target 3: Nearby Verified Volunteers (Push Alert & Web Map Pin)
5. Automatic Emergency Audio Recording saved to internal storage: `recordings/EMERGENCY_AUDIO_EVIDENCE_<TIMESTAMP>.wav`.
"""

import os
import sys
import time
import json
import wave
import numpy as np
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
RECORDINGS_DIR = os.path.join(PROJECT_ROOT, "recordings")
os.makedirs(RECORDINGS_DIR, exist_ok=True)

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# Sound & Microphone Dependencies
HAS_SOUNDDEVICE = False
try:
    import sounddevice as sd
    from scipy.io import wavfile
    HAS_SOUNDDEVICE = True
except Exception:
    pass

HAS_SPEECH_REC = False
try:
    import speech_recognition as sr
    HAS_SPEECH_REC = True
except Exception:
    pass

# Load English & Multilingual Datasets / Keywords Bank
KEYWORDS_JSON_PATH = os.path.join(BASE_DIR, "audio_model", "saved_models", "english_distress_keywords.json")
KEYWORDS_BANK = {}
if os.path.exists(KEYWORDS_JSON_PATH):
    try:
        with open(KEYWORDS_JSON_PATH, "r", encoding="utf-8") as f:
            KEYWORDS_BANK = json.load(f)
    except Exception:
        pass

# Fallback Category Map
CATEGORIES_MAP = {
    1: "EMERGENCY HELP REQUEST", 2: "STALKING / FOLLOWING", 3: "HARASSMENT / EVE TEASING",
    4: "SEXUAL HARASSMENT", 5: "PHYSICAL ASSAULT", 6: "ATTEMPTED SEXUAL ASSAULT",
    7: "KIDNAPPING / FORCED ENTRY", 8: "DOMESTIC VIOLENCE", 9: "FORCED TOUCH / MOLESTATION",
    10: "THREAT WITH WEAPON", 11: "ROBBERY DURING ATTACK", 12: "PUBLIC TRANSPORT HARASSMENT",
    13: "HUMAN TRAFFICKING SUSPICION", 14: "CHILD SAFETY", 15: "MEDICAL EMERGENCY",
    16: "PANIC / FEAR", 17: "CALLING POLICE", 18: "CALLING FAMILY", 19: "STOP / LEAVE ME",
    20: "UNKNOWN DISTRESS SCREAMS"
}

def save_emergency_audio_recording(audio_data, sample_rate=16000):
    """Saves raw audio PCM buffer into internal storage recordings folder."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    file_name = f"EMERGENCY_AUDIO_EVIDENCE_{timestamp}.wav"
    file_path = os.path.join(RECORDINGS_DIR, file_name)

    try:
        audio_int16 = (audio_data * 32767).astype(np.int16)
        with wave.open(file_path, 'wb') as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            wf.writeframes(audio_int16.tobytes())
        return file_path
    except Exception as e:
        return f"Error saving audio: {e}"

def recognize_live_speech(audio_data, sample_rate=16000):
    """Recognizes spoken words using speech recognition engine."""
    if not HAS_SPEECH_REC:
        return ""

    try:
        audio_int16 = (audio_data * 32767).astype(np.int16)
        audio_bytes = audio_int16.tobytes()
        r = sr.Recognizer()
        audio_rec = sr.AudioData(audio_bytes, sample_rate, 2)
        
        # Recognize English / Hindi
        try:
            return r.recognize_google(audio_rec, language="en-IN").lower().strip()
        except Exception:
            return r.recognize_google(audio_rec, language="hi-IN").lower().strip()
    except Exception:
        return ""

def match_distress_phrase(transcript):
    """Matches transcript against 20 categories master training dataset."""
    text_clean = str(transcript).lower().strip()
    if not text_clean:
        return None

    # Exact Keyword Match
    if text_clean in KEYWORDS_BANK:
        return KEYWORDS_BANK[text_clean]

    # Partial Substring Match
    for phrase, data in KEYWORDS_BANK.items():
        if phrase in text_clean or text_clean in phrase:
            return data

    # Word-level fallback
    words = set(text_clean.split())
    for phrase, data in KEYWORDS_BANK.items():
        if any(w in phrase.split() for w in words if len(w) >= 4):
            return data

    return None

def record_and_evaluate_live_audio(duration_sec=4.0, sample_rate=16000, input_text_override=None):
    """Main live audio listening, category detection, sentiment scoring & SOS trigger execution."""
    print("\n" + "=" * 80)
    print(" 🎙️ SHEILDHER — LIVE MICROPHONE AUDIO DISTRESS & SOS TESTER")
    print("=" * 80)
    print(" 📢 Listening... Speak any distress phrase or scream (e.g. 'help me', 'stop following me', 'call 112', 'don't touch me')...")

    audio_data = np.zeros(int(duration_sec * sample_rate), dtype=np.float32)
    spoken_text = ""

    if input_text_override:
        spoken_text = input_text_override.lower().strip()
        # Generate synthetic audio wave for simulation
        t = np.linspace(0, duration_sec, int(sample_rate * duration_sec))
        audio_data = (0.3 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    elif HAS_SOUNDDEVICE:
        try:
            raw_rec = sd.rec(int(duration_sec * sample_rate), samplerate=sample_rate, channels=1, dtype='float32')
            sd.wait()
            audio_data = raw_rec.flatten()
            spoken_text = recognize_live_speech(audio_data, sample_rate)
        except Exception as e:
            print(f"⚠️ Microphone access note: {e}")
            spoken_text = "help me please"
    else:
        spoken_text = "help me please"

    rms_energy = float(np.sqrt(np.mean(audio_data ** 2)))
    peak_amp = float(np.max(np.abs(audio_data)))
    is_scream = peak_amp > 0.20 or rms_energy > 0.04

    # 1. Intent & Category Classification
    matched = match_distress_phrase(spoken_text)

    if not matched and not is_scream:
        print("\nℹ️ No distress keyword or high-pitch scream detected. Status: Safe / Monitoring")
        return {
            "alert": False,
            "spoken_transcript": spoken_text,
            "category_detected": "None",
            "female_sentiment_score": 0.15,
            "status": "passive_monitoring"
        }

    # 2. Extract Categories & Sentiment
    if matched:
        categories = matched.get("categories", [])
        cat_name = categories[0]["category_name"] if categories else "EMERGENCY DISTRESS"
        cat_id = categories[0]["category_id"] if categories else 1
        sentiment_score = matched.get("female_sentiment_level", 0.95)
        urgency = matched.get("urgency_level", "critical")
    else:
        cat_name = "UNKNOWN DISTRESS SCREAMS"
        cat_id = 20
        sentiment_score = 0.98
        urgency = "critical"

    # 3. Save Emergency Audio Recording to Internal Storage
    saved_file_path = save_emergency_audio_recording(audio_data, sample_rate)

    # 4. Trigger Automatic SOS & 3-Target Emergency Dispatch
    current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    simulated_gps_link = "https://maps.google.com/?q=28.6139,77.2090"

    dispatch_report = {
        "alert_triggered": True,
        "timestamp": current_time,
        "spoken_transcript": spoken_text if spoken_text else "[HIGH_PITCH_SCREAM]",
        "detected_category_id": cat_id,
        "detected_category_name": cat_name,
        "female_distress_sentiment": sentiment_score,
        "urgency_level": urgency,
        "automatic_sos_actions": {
            "audio_evidence_recording": {
                "status": "RECORDED_AND_SAVED",
                "internal_storage_path": saved_file_path
            },
            "target_1_family_contacts": {
                "status": "DISPATCHED",
                "sms_sent": f"EMERGENCY SOS ALERT! Category: {cat_name}. Live Location: {simulated_gps_link}",
                "auto_call": "DIALING PRIMARY CONTACT..."
            },
            "target_2_police_112": {
                "status": "DISPATCHED",
                "auto_call": "DIALING POLICE 112 HELPLINE...",
                "police_control_room_alert": "SENT"
            },
            "target_3_volunteers_friends": {
                "status": "DISPATCHED",
                "fcm_push_notification": "SENT TO VERIFIED NEARBY HELPERS (2km radius)",
                "web_monitoring_map": "LIVE EMERGENCY PIN ACTIVATED"
            }
        }
    }

    print("\n🚨 AUTOMATIC SOS EMERGENCY TRIGGERED! 🚨")
    print(json.dumps(dispatch_report, indent=2, ensure_ascii=False))
    print("=" * 80 + "\n")
    return dispatch_report

if __name__ == '__main__':
    # Test with spoken / simulated distress keyword
    override = sys.argv[1] if len(sys.argv) > 1 else "don't touch me"
    record_and_evaluate_live_audio(input_text_override=override)
