"""
SheildHer Phase 3a & 3b — Live Microphone Scream & ShieldHer Alert Detector Classifier

Outputs ONLY valid JSON according to the ShieldHer Alert Detector specification.
"""

import os
import sys
import time
import json
import joblib
import numpy as np

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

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

# Import the ShieldHer Alert Classifier
try:
    from shieldher_alert_classifier import ShieldHerAlertClassifier
except ImportError:
    from backend.audio_model.shieldher_alert_classifier import ShieldHerAlertClassifier

def transcribe_audio_speech(audio_int16, sample_rate=16000):
    if not HAS_SPEECH_REC:
        return ""

    try:
        r = sr.Recognizer()
        audio_bytes = audio_int16.tobytes()
        audio_data = sr.AudioData(audio_bytes, sample_rate, 2)
        text = r.recognize_google(audio_data, language="hi-IN")
        return text.lower().strip()
    except Exception:
        try:
            r = sr.Recognizer()
            audio_bytes = audio_int16.tobytes()
            audio_data = sr.AudioData(audio_bytes, sample_rate, 2)
            text = r.recognize_google(audio_data, language="en-IN")
            return text.lower().strip()
        except Exception:
            return ""

def extract_live_acoustic_features(audio_data, sample_rate=16000):
    if len(audio_data) == 0:
        return np.zeros(40, dtype=np.float32), 0.0, 0.0, 0.0, 0.0

    rms_energy = float(np.sqrt(np.mean(audio_data ** 2)))
    peak_amp = float(np.max(np.abs(audio_data)))

    fft_spec = np.abs(np.fft.rfft(audio_data))
    fft_freqs = np.fft.rfftfreq(len(audio_data), 1.0 / sample_rate)
    
    vocal_mask = (fft_freqs >= 100.0) & (fft_freqs <= 3000.0)
    if np.any(vocal_mask):
        peak_freq_idx = np.argmax(fft_spec[vocal_mask])
        pitch_hz = float(fft_freqs[vocal_mask][peak_freq_idx])
    else:
        pitch_hz = 0.0

    high_freq_mask = (fft_freqs >= 1000.0) & (fft_freqs <= 3000.0)
    total_energy = np.sum(fft_spec) + 1e-6
    scream_formant_ratio = float(np.sum(fft_spec[high_freq_mask]) / total_energy)

    mfcc_feats = []
    chunk_size = len(fft_spec) // 40 if len(fft_spec) >= 40 else 1
    for i in range(40):
        start_idx = i * chunk_size
        end_idx = start_idx + chunk_size
        val = np.mean(fft_spec[start_idx:end_idx]) if start_idx < len(fft_spec) else 0.0
        mfcc_feats.append(float(np.log1p(val * 100.0)))

    return np.array(mfcc_feats, dtype=np.float32), rms_energy, peak_amp, pitch_hz, scream_formant_ratio

def record_and_detect_live_scream(duration_sec=3.0, sample_rate=16000):
    classifier = ShieldHerAlertClassifier()

    recorded = False
    audio_data = np.zeros(int(duration_sec * sample_rate), dtype=np.float32)

    if HAS_SOUNDDEVICE:
        try:
            raw_rec = sd.rec(int(duration_sec * sample_rate), samplerate=sample_rate, channels=1, dtype='float32')
            sd.wait()
            audio_data = raw_rec.flatten()
            recorded = True
        except Exception:
            pass

    if not recorded:
        time.sleep(duration_sec)

    mfcc_feats, energy, peak_amp, pitch_hz, formant_ratio = extract_live_acoustic_features(audio_data, sample_rate)
    audio_int16 = (audio_data * 32767).astype(np.int16)
    
    spoken_text = transcribe_audio_speech(audio_int16, sample_rate)

    is_scream = (pitch_hz > 320.0 and formant_ratio > 0.15 and energy > 0.018)
    vol_spike = (peak_amp > 0.15)

    audio_meta = {
        "volume_spike": vol_spike,
        "detected_scream": is_scream,
        "detected_crying": False,
        "prolonged_silence_after": False
    }

    classification_result = classifier.classify_segment(
        transcript_text=spoken_text,
        lang_code="hi",
        audio_metadata=audio_meta
    )

    print(json.dumps(classification_result, indent=2, ensure_ascii=False))

if __name__ == '__main__':
    record_and_detect_live_scream()
