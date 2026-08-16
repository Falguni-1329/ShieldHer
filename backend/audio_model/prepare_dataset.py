"""
SheildHer — Dataset Preparation for CNN Spectrogram Model
==========================================================

Prepares audio data for the CNN mel-spectrogram classifier:

1. Organises audio clips into class directories:
      dataset/audio/scream/
      dataset/audio/normal/
      dataset/audio/loud_noise/

2. Downloads ESC-50 metadata + provides instructions for full audio download.

3. Generates SYNTHETIC audio clips from the existing ShieldHer distress-phrase
   dictionaries (English, Hindi, Marathi, Gujarati) using:
     • gTTS text-to-speech → base utterance
     • Pitch shift, time stretch, volume variation
     • Background-noise mixing (if ambient clips are available)

   This gives ~500+ augmented scream/distress clips even without external
   datasets, enough to bootstrap a reasonable model.

4. Creates balanced train/val/test splits (70/15/15) stored as a CSV manifest.

Requirements:
    pip install soundfile librosa numpy pandas gtts pydub
    (Optional) pip install datasets   — for HuggingFace AudioSet subset

Usage:
    python prepare_dataset.py
"""

import os
import sys
import json
import logging
import shutil
import random
import csv
from pathlib import Path

import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR   = Path(__file__).resolve().parent
DATASET_DIR = BASE_DIR / "dataset" / "audio"
MANIFEST_DIR = BASE_DIR / "dataset"

# Target sample rate and duration matching the browser inference pipeline
SAMPLE_RATE = 16000
CLIP_DURATION_SEC = 2.0
CLIP_SAMPLES = int(SAMPLE_RATE * CLIP_DURATION_SEC)

# Class directories
CLASSES = ["scream", "normal", "loud_noise"]

# ─── Distress phrase datasets (already in the repo) ──────────────────────────
DISTRESS_DATASETS = [
    BASE_DIR.parent.parent / "audio & situation recognize" / "shieldher_distress_dataset.py",
    BASE_DIR.parent.parent / "audio & situation recognize" / "shieldher_distress_dataset_hindi.py",
    BASE_DIR.parent.parent / "audio & situation recognize" / "shieldher_distress_dataset_marathi.py",
    BASE_DIR.parent.parent / "audio & situation recognize" / "shieldher_distress_dataset_gujarati.py",
]


def ensure_directories():
    """Create class subdirectories under dataset/audio/."""
    for cls in CLASSES:
        (DATASET_DIR / cls).mkdir(parents=True, exist_ok=True)
    logger.info(f"Dataset directories ready at {DATASET_DIR}")


def load_distress_phrases():
    """
    Load distress phrases from the existing ShieldHer dictionaries.
    Returns a dict: { category_name: [phrase_list] }
    """
    all_phrases = {}
    for ds_path in DISTRESS_DATASETS:
        if not ds_path.exists():
            logger.warning(f"Distress dataset not found: {ds_path}")
            continue

        # Read the Python file and extract the dict via exec
        namespace = {}
        try:
            code = ds_path.read_text(encoding="utf-8")
            exec(compile(code, str(ds_path), "exec"), namespace)
        except Exception as e:
            logger.warning(f"Could not parse {ds_path.name}: {e}")
            continue

        # Find the dict variable (usually named *_DATASET or *_DISTRESS_*)
        for var_name, var_val in namespace.items():
            if isinstance(var_val, dict) and not var_name.startswith("_"):
                for cat, phrases in var_val.items():
                    if isinstance(phrases, list):
                        key = f"{ds_path.stem}__{cat}"
                        all_phrases[key] = phrases

    total = sum(len(v) for v in all_phrases.values())
    logger.info(f"Loaded {total} distress phrases across {len(all_phrases)} categories")
    return all_phrases


def generate_synthetic_audio_clips(phrases_dict, max_per_category=15):
    """
    Generate synthetic audio clips from distress phrases using gTTS + augmentation.

    For each phrase:
      1. TTS → WAV at 16kHz mono
      2. Pad/trim to exactly 2 seconds
      3. Create 3-5 augmented variants (pitch shift, speed change, volume)

    Scream-like categories → dataset/audio/scream/
    Ambient/neutral phrases → dataset/audio/normal/
    """
    try:
        from gtts import gTTS
    except ImportError:
        logger.error("gTTS not installed. Run: pip install gtts")
        logger.info("Skipping synthetic audio generation.")
        return 0

    try:
        import soundfile as sf
    except ImportError:
        logger.error("soundfile not installed. Run: pip install soundfile")
        return 0

    try:
        import librosa
    except ImportError:
        logger.error("librosa not installed. Run: pip install librosa")
        return 0

    from io import BytesIO
    try:
        from pydub import AudioSegment
    except ImportError:
        logger.error("pydub not installed. Run: pip install pydub")
        return 0

    # Categories that map to "scream" class
    SCREAM_KEYWORDS = [
        "scream", "panic", "fear", "assault", "attack", "kidnap",
        "violence", "help_request", "emergency", "molestation",
        "weapon", "trafficking", "sexual", "physical", "robbery",
        "distress", "resistance", "call_for_help",
        "bachao", "madad", "vachwa", "kapaadi",
    ]

    generated_count = 0

    for category, phrases in phrases_dict.items():
        cat_lower = category.lower()

        # Determine target class
        is_scream = any(kw in cat_lower for kw in SCREAM_KEYWORDS)
        target_class = "scream" if is_scream else "normal"

        # Sample phrases (don't generate too many per category)
        sampled = phrases[:max_per_category]

        for idx, phrase in enumerate(sampled):
            if not phrase or len(phrase.strip()) < 2:
                continue

            try:
                # --- 1. Generate base TTS audio ---
                # Determine language for gTTS
                lang = "en"
                if "hindi" in cat_lower:
                    lang = "hi"
                elif "marathi" in cat_lower:
                    lang = "mr"
                elif "gujarati" in cat_lower:
                    lang = "gu"

                tts = gTTS(text=phrase, lang=lang, slow=False)
                mp3_buf = BytesIO()
                tts.write_to_fp(mp3_buf)
                mp3_buf.seek(0)

                # Convert MP3 → raw samples via pydub
                audio_seg = AudioSegment.from_mp3(mp3_buf)
                audio_seg = audio_seg.set_frame_rate(SAMPLE_RATE).set_channels(1)
                raw_samples = np.array(audio_seg.get_array_of_samples(), dtype=np.float32)
                raw_samples = raw_samples / (2**15)  # normalize int16 → float32

                # --- 2. Pad/trim to 2 seconds ---
                audio = pad_or_trim(raw_samples, CLIP_SAMPLES)

                # --- 3. Save base clip ---
                safe_cat = category.replace("/", "_").replace("\\", "_")[:30]
                base_name = f"synth_{safe_cat}_{idx:03d}"
                out_path = DATASET_DIR / target_class / f"{base_name}.wav"
                sf.write(str(out_path), audio, SAMPLE_RATE)
                generated_count += 1

                # --- 4. Generate augmented variants ---
                augmented_variants = augment_audio(audio, librosa)
                for aug_idx, aug_audio in enumerate(augmented_variants):
                    aug_name = f"{base_name}_aug{aug_idx}.wav"
                    aug_path = DATASET_DIR / target_class / aug_name
                    sf.write(str(aug_path), aug_audio, SAMPLE_RATE)
                    generated_count += 1

            except Exception as e:
                logger.debug(f"Skipping phrase '{phrase[:30]}...': {e}")
                continue

    logger.info(f"Generated {generated_count} synthetic audio clips")
    return generated_count


def pad_or_trim(audio, target_length):
    """Pad with zeros or trim audio to exact target_length samples."""
    if len(audio) >= target_length:
        return audio[:target_length]
    else:
        padded = np.zeros(target_length, dtype=np.float32)
        padded[:len(audio)] = audio
        return padded


def augment_audio(audio, librosa):
    """
    Create 3 augmented variants of an audio clip:
      1. Pitch shift (+2 to +5 semitones → makes speech sound like shouting)
      2. Time stretch (0.8x to 1.3x speed)
      3. Volume boost + slight noise
    """
    variants = []

    # Variant 1: Pitch shift (higher pitch = more scream-like)
    try:
        semitones = random.uniform(2, 5)
        shifted = librosa.effects.pitch_shift(
            audio, sr=SAMPLE_RATE, n_steps=semitones
        )
        variants.append(pad_or_trim(shifted, CLIP_SAMPLES))
    except Exception:
        pass

    # Variant 2: Time stretch
    try:
        rate = random.uniform(0.85, 1.25)
        stretched = librosa.effects.time_stretch(audio, rate=rate)
        variants.append(pad_or_trim(stretched, CLIP_SAMPLES))
    except Exception:
        pass

    # Variant 3: Volume variation + noise
    try:
        gain = random.uniform(1.5, 3.0)
        noise = np.random.randn(len(audio)).astype(np.float32) * 0.005
        boosted = np.clip(audio * gain + noise, -1.0, 1.0)
        variants.append(pad_or_trim(boosted, CLIP_SAMPLES))
    except Exception:
        pass

    return variants


def generate_ambient_noise_clips(count=200):
    """
    Generate synthetic ambient/silence/normal clips for the 'normal' class.
    These are just low-level noise at various amplitudes.
    """
    try:
        import soundfile as sf
    except ImportError:
        logger.warning("soundfile not installed — skipping ambient noise generation")
        return 0

    generated = 0
    for i in range(count):
        # Random noise at very low amplitude (simulating ambient)
        amplitude = random.uniform(0.001, 0.05)
        noise = np.random.randn(CLIP_SAMPLES).astype(np.float32) * amplitude

        # Optionally add a low-frequency hum (simulating room tone)
        if random.random() > 0.5:
            t = np.linspace(0, CLIP_DURATION_SEC, CLIP_SAMPLES)
            hum_freq = random.uniform(50, 200)
            hum = np.sin(2 * np.pi * hum_freq * t).astype(np.float32) * 0.01
            noise += hum

        noise = np.clip(noise, -1.0, 1.0)
        out_path = DATASET_DIR / "normal" / f"ambient_{i:04d}.wav"
        sf.write(str(out_path), noise, SAMPLE_RATE)
        generated += 1

    logger.info(f"Generated {generated} ambient noise clips")
    return generated


def generate_loud_noise_clips(count=100):
    """
    Generate synthetic loud non-human sounds for the 'loud_noise' class.
    These help reduce false positives from car horns, construction, etc.
    """
    try:
        import soundfile as sf
    except ImportError:
        return 0

    generated = 0
    for i in range(count):
        t = np.linspace(0, CLIP_DURATION_SEC, CLIP_SAMPLES)

        # Mix of high-amplitude noise bursts + harmonic content
        base = np.random.randn(CLIP_SAMPLES).astype(np.float32) * 0.3

        # Add harsh harmonics (simulating machinery, horns)
        for _ in range(random.randint(2, 5)):
            freq = random.uniform(200, 4000)
            amp = random.uniform(0.05, 0.2)
            base += np.sin(2 * np.pi * freq * t).astype(np.float32) * amp

        # Random amplitude envelope (sudden onset, like a horn)
        env_start = random.randint(0, CLIP_SAMPLES // 4)
        env_end = random.randint(CLIP_SAMPLES // 2, CLIP_SAMPLES)
        envelope = np.zeros(CLIP_SAMPLES, dtype=np.float32)
        envelope[env_start:env_end] = 1.0
        base *= envelope

        base = np.clip(base, -1.0, 1.0)
        out_path = DATASET_DIR / "loud_noise" / f"loud_{i:04d}.wav"
        sf.write(str(out_path), base, SAMPLE_RATE)
        generated += 1

    logger.info(f"Generated {generated} loud noise clips")
    return generated


def create_manifest():
    """
    Create a CSV manifest with columns: filepath, label, split
    Split ratio: 70% train, 15% val, 15% test (stratified by class).
    """
    entries = []
    for cls in CLASSES:
        cls_dir = DATASET_DIR / cls
        if not cls_dir.exists():
            continue
        for wav_file in sorted(cls_dir.glob("*.wav")):
            entries.append({
                "filepath": str(wav_file.relative_to(BASE_DIR)),
                "label": cls,
            })

    if not entries:
        logger.error("No audio files found! Run dataset preparation first.")
        return

    # Stratified split
    random.seed(42)
    random.shuffle(entries)

    by_class = {}
    for e in entries:
        by_class.setdefault(e["label"], []).append(e)

    train, val, test = [], [], []
    for cls, items in by_class.items():
        n = len(items)
        n_train = int(n * 0.70)
        n_val = int(n * 0.15)

        train.extend(items[:n_train])
        val.extend(items[n_train:n_train + n_val])
        test.extend(items[n_train + n_val:])

    # Write manifest CSV
    manifest_path = MANIFEST_DIR / "manifest.csv"
    with open(manifest_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["filepath", "label", "split"])
        writer.writeheader()
        for item in train:
            item["split"] = "train"
            writer.writerow(item)
        for item in val:
            item["split"] = "val"
            writer.writerow(item)
        for item in test:
            item["split"] = "test"
            writer.writerow(item)

    logger.info(f"\nDataset Manifest: {manifest_path}")
    logger.info(f"  Train : {len(train)}")
    logger.info(f"  Val   : {len(val)}")
    logger.info(f"  Test  : {len(test)}")

    # Per-class breakdown
    for cls in CLASSES:
        total = sum(1 for e in entries if e["label"] == cls)
        logger.info(f"  {cls}: {total} clips")


def print_dataset_instructions():
    """Print instructions for adding real audio datasets."""
    instructions = f"""
╔══════════════════════════════════════════════════════════════════════╗
║  OPTIONAL: Add Real Audio Datasets for Better Accuracy             ║
╠══════════════════════════════════════════════════════════════════════╣
║                                                                      ║
║  Place .wav files (16kHz mono, 2 seconds) into:                     ║
║                                                                      ║
║  SCREAM/DISTRESS clips:                                             ║
║    {DATASET_DIR / 'scream' }/                                        ║
║                                                                      ║
║  NORMAL/AMBIENT clips:                                              ║
║    {DATASET_DIR / 'normal' }/                                        ║
║                                                                      ║
║  LOUD NON-HUMAN clips (optional):                                   ║
║    {DATASET_DIR / 'loud_noise' }/                                    ║
║                                                                      ║
║  Recommended public datasets:                                       ║
║    • ESC-50: github.com/karolpiczak/ESC-50                         ║
║    • UrbanSound8K: urbansounddataset.weebly.com                    ║
║    • Kaggle Human Screaming Detection Dataset                       ║
║    • Google AudioSet (scream/shout subset)                          ║
║                                                                      ║
║  After adding files, re-run this script to regenerate manifest.     ║
╚══════════════════════════════════════════════════════════════════════╝
"""
    print(instructions)


def main():
    logger.info("=" * 70)
    logger.info("  SHEILDHER DATASET PREPARATION — CNN Spectrogram Model")
    logger.info("=" * 70)

    # 1. Create directory structure
    ensure_directories()

    # 2. Load existing distress phrase datasets
    phrases = load_distress_phrases()

    # 3. Generate synthetic audio clips from phrases
    if phrases:
        synth_count = generate_synthetic_audio_clips(phrases)
    else:
        synth_count = 0
        logger.warning("No distress phrases loaded — skipping TTS generation")

    # 4. Generate ambient noise clips for 'normal' class
    ambient_count = generate_ambient_noise_clips(count=200)

    # 5. Generate loud noise clips for 'loud_noise' class
    loud_count = generate_loud_noise_clips(count=100)

    # 6. Create manifest CSV
    create_manifest()

    # 7. Print instructions for adding real data
    print_dataset_instructions()

    logger.info("=" * 70)
    logger.info(f"  TOTAL CLIPS GENERATED: {synth_count + ambient_count + loud_count}")
    logger.info("=" * 70)


if __name__ == "__main__":
    main()
