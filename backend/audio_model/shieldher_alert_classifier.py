"""
ShieldHer Alert Detector — High-Performance & Accurate Safety Classifier
Operating across 13+ Major Indian Languages & Master Dataset

Features:
1. Ingests Dataset/sheildher_master_multilingual_distress_dataset.csv + 4 Regional Datasets.
2. Devanagari & Native Script Phonetic Equivalence Mapping.
3. Rule 1-6 Classifier Logic with Strict Action Mapping & JSON Schema Output.
"""

import os
import json
import re
import time
import pandas as pd

DEVANAGARI_PHONETIC_MAP = {
    # English
    "हेल्प मी": ("help me", "English", "distress_call"),
    "हेल्प": ("help", "English", "distress_call"),
    "सेव मी": ("save me", "English", "distress_call"),
    "लीव मी अलोन": ("leave me alone", "English", "resistance_phrase"),
    "डोंट टच मी": ("dont touch me", "English", "resistance_phrase"),
    "लेट मी गो": ("let me go", "English", "resistance_phrase"),
    "स्टॉप फॉलोइंग मी": ("stop following me", "English", "stalking_warning"),
    "कॉल द पुलिस": ("call the police", "English", "emergency_action"),

    # Hindi & Hinglish
    "बचाओ": ("bachao", "Hindi", "distress_call"),
    "बचाओ बचाओ": ("bachao bachao", "Hindi", "distress_call"),
    "बच्चा हो": ("bachao", "Hindi", "distress_call"),
    "बच्चाओ": ("bachao", "Hindi", "distress_call"),
    "बच्चो बच्चों": ("bachao bachao", "Hindi", "distress_call"),
    "छोड़ो": ("chhodo", "Hindi", "resistance_phrase"),
    "छोडो": ("chhodo", "Hindi", "resistance_phrase"),
    "छोड़ो मुझे": ("chhodo mujhe", "Hindi", "resistance_phrase"),
    "छोडो मुझे": ("chodo muje", "Hindi", "resistance_phrase"),
    "मेरा हाथ छोड़ो": ("mera hath chodo", "Hindi", "resistance_phrase"),
    "हाथ छोड़ो": ("hath chodo", "Hindi", "resistance_phrase"),
    "छोड़ो छोड़ो जाने दो": ("chodo chodo jane do", "Hindi", "resistance_phrase"),
    "जाने दो": ("jane do", "Hindi", "resistance_phrase"),
    "मुझे जाने दो": ("mujhe jaane do", "Hindi", "resistance_phrase"),
    "मुझे जाने दो वरना अच्छा नहीं होगा": ("muje jaane do varna acha nhi hoga", "Hindi", "resistance_phrase"),
    "मेरा पीछा क्यों कर रहे हो": ("mera picha kyu kar rahe ho", "Hindi", "stalking_warning"),
    "मेरा पीछा मत करो": ("mera picha mat kro", "Hindi", "stalking_warning"),
    "पीछा मत करो": ("picha mat karo", "Hindi", "stalking_warning"),
    "दूर हटो": ("dur hato", "Hindi", "resistance_phrase"),
    "दूर हतो": ("door hato", "Hindi", "resistance_phrase"),
    "दूर जाओ": ("door jao", "Hindi", "resistance_phrase"),
    "डर जाओ": ("daar jao", "Hindi", "resistance_phrase"),
    "रुक जाओ": ("ruk jao", "Hindi", "resistance_phrase"),
    "रुको": ("ruko", "Hindi", "resistance_phrase"),
    "मदद करो": ("madad karo", "Hindi", "distress_call"),
    "मदद": ("madad", "Hindi", "distress_call"),
    "कोई है मदद करो मेरी": ("koi hai madad karo meri", "Hindi", "distress_call"),
    "मदद करो मेरी": ("madad karo meri", "Hindi", "distress_call"),
    "पुलिस बुलाओ": ("police bulao", "Hindi", "emergency_action"),
    "police ko bulaguni": ("police ko bulaguni", "Hindi", "emergency_action"),
    "पुलिस को बुलाओ": ("police ko bulao", "Hindi", "emergency_action"),
    "कोई पुलिस को बुलाओ": ("koi police ko bulavo", "Hindi", "emergency_action"),

    # Marathi
    "मला सोडा": ("mala soda", "Marathi", "resistance_phrase"),
    "सोडा मला": ("soda mala", "Marathi", "resistance_phrase"),
    "माझा हात सोडा": ("majha hat soda", "Marathi", "resistance_phrase"),
    "माझा पाठलाग करू नका": ("majha pathlag karu naka", "Marathi", "stalking_warning"),
    "पाठलाग करू नका": ("pathlag karu naka", "Marathi", "stalking_warning"),
    "वाचवा": ("vachva", "Marathi", "distress_call"),
    "मदत करा": ("madat kara", "Marathi", "distress_call"),
    "पोलीस बोलवा": ("police bulaa", "Marathi", "emergency_action"),
    "दूर व्हा": ("dur vha", "Marathi", "resistance_phrase"),

    # Gujarati
    "બચાવો": ("bachavo", "Gujarati", "distress_call"),
    "બચાવો બચાવો": ("bachavo bachavo", "Gujarati", "distress_call"),
    "મદદ કરો": ("madad karo", "Gujarati", "distress_call"),
    "કોઈ મદદ કરો": ("koi madad karo", "Gujarati", "distress_call"),
    "મને છોડી દો": ("mane chhodi do", "Gujarati", "resistance_phrase"),
    "મારો હાથ છોડો": ("maro hat chhodi do", "Gujarati", "resistance_phrase"),
    "હાથ છોડો": ("hat chhodo", "Gujarati", "resistance_phrase"),
    "મારો પીછો ન કરો": ("maro picho na karo", "Gujarati", "stalking_warning"),
    "પીછો ન કરો": ("picho na karo", "Gujarati", "stalking_warning"),
    "દૂર રહો": ("dur raho", "Gujarati", "resistance_phrase"),
    "પોલીસને બોલાવો": ("police ne bolavo", "Gujarati", "emergency_action"),
    "મને જવા દો": ("mane java do", "Gujarati", "resistance_phrase")
}

HIGH_RISK_KEYWORDS = [
    # Latin / Hinglish / Gujlish / Marathish
    "chhodo", "chodo", "chodo muje", "chhodo mujhe", "hath chodo", "mera hath chodo",
    "chodo chodo jane do", "jane do", "mujhe jaane do", "varna acha nhi hoga",
    "picha kyu kar rahe ho", "mera picha mat kro", "picha mat karo", "dur hato", "door hato",
    "door jao", "daar jao", "ruko", "ruk jao", "madad karo", "koi hai madad karo meri",
    "bacho bacho", "bachao", "police ko bulao", "police ko bulaguni", "koi police ko bulavo",
    "sodun dya", "mala soda", "majha hat soda", "pathlag karu naka", "vachva", "madat kara",
    "chhodi do", "mane chhodi do", "maro hat", "maro picho na karo", "dur raho", "police ne bolavo",
    "help me", "save me", "leave me alone", "dont touch me", "let me go", "stop following me",
    # Script / Native Formats
    "छोड़ो", "छोडो", "छोड़ो मुझे", "मेरा हाथ छोड़ो", "हाथ छोड़ो", "मेरा पीछा मत करो",
    "दूर हटो", "दूर जाओ", "रुक जाओ", "मदद करो", "बचाओ", "पुलिस बुलाओ", "પોલીસને બોલાવો", "મદદ કરો", "બચાવો"
]

class ShieldHerAlertClassifier:
    def __init__(self, project_root_dir=None):
        if project_root_dir is None:
            project_root_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        
        self.project_root_dir = project_root_dir
        self.keyword_bank = []
        self._load_and_index_keyword_bank()

    def _load_and_index_keyword_bank(self):
        csv_files = [
            os.path.join(self.project_root_dir, "Dataset", "sheildher_master_multilingual_distress_dataset.csv"),
            os.path.join(self.project_root_dir, "women_safety_north_india_dataset.csv"),
            os.path.join(self.project_root_dir, "women_safety_north_india_dataset (1).csv"),
            os.path.join(self.project_root_dir, "women_safety_east_northeast_india_dataset.csv"),
            os.path.join(self.project_root_dir, "women_safety_south_india_dataset.csv"),
            os.path.join(self.project_root_dir, "women_safety_west_central_india_dataset.csv")
        ]

        entries = []
        for csv_path in csv_files:
            if not os.path.exists(csv_path):
                continue
            try:
                df = pd.read_csv(csv_path, on_bad_lines='skip', engine='python')
                for _, row in df.iterrows():
                    lang = str(row.get('language', '')).strip()
                    script_text = str(row.get('script_text', '')).strip()
                    translit = str(row.get('transliteration', '')).strip()
                    eng = str(row.get('english_meaning', '')).strip()
                    cat = str(row.get('category', '')).strip().lower()
                    risk = str(row.get('false_positive_risk', 'medium')).strip().lower()
                    hinglish = str(row.get('common_hinglish_spelling', '')).strip()

                    if any(hk in translit.lower() or hk in script_text.lower() or hk in hinglish.lower() for hk in HIGH_RISK_KEYWORDS):
                        risk = 'high'

                    entries.append({
                        'language': lang,
                        'script_text': script_text,
                        'transliteration': translit,
                        'english_meaning': eng,
                        'category': cat,
                        'false_positive_risk': risk,
                        'hinglish': hinglish,
                        'notes': 'dataset'
                    })
            except Exception:
                pass

        for dev_phrase, (rom_phrase, lang, cat) in DEVANAGARI_PHONETIC_MAP.items():
            risk = "high" if any(hk in rom_phrase for hk in HIGH_RISK_KEYWORDS) else ("low" if "police" in rom_phrase else "medium")
            entries.append({
                'language': lang,
                'script_text': dev_phrase,
                'transliteration': rom_phrase,
                'english_meaning': rom_phrase,
                'category': cat,
                'false_positive_risk': risk,
                'hinglish': dev_phrase,
                'notes': 'devanagari_stt_phonetic_map'
            })

        self.keyword_bank = entries

    def _levenshtein_distance(self, s1, s2):
        if len(s1) < len(s2):
            return self._levenshtein_distance(s2, s1)
        if len(s2) == 0:
            return len(s1)

        previous_row = range(len(s2) + 1)
        for i, c1 in enumerate(s1):
            current_row = [i + 1]
            for j, c2 in enumerate(s2):
                insertions = previous_row[j + 1] + 1
                deletions = current_row[j] + 1
                substitutions = previous_row[j] + (c1 != c2)
                current_row.append(min(insertions, deletions, substitutions))
            previous_row = current_row
        return previous_row[-1]

    def classify_segment(self, transcript_text, lang_code=None, audio_metadata=None):
        start_time = time.perf_counter()

        if audio_metadata is None:
            audio_metadata = {}

        vol_spike = bool(audio_metadata.get('volume_spike', False))
        detected_scream = bool(audio_metadata.get('detected_scream', False))
        detected_crying = bool(audio_metadata.get('detected_crying', False))
        prolonged_silence = bool(audio_metadata.get('prolonged_silence_after', False))

        text_clean = str(transcript_text).lower().strip()
        if not text_clean and not detected_scream:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return {
                "alert": False,
                "confidence": "insufficient_data",
                "matched_keywords": [],
                "urgency_level": "low",
                "suggested_action": "log_only",
                "reasoning": "No spoken transcript or scream audio detected.",
                "processing_time_ms": round(elapsed_ms, 2)
            }

        matched_entries = []
        matched_keywords_output = []
        words = set(re.findall(r'\w+', text_clean))

        # Check Devanagari Direct Map
        for dev_key, (rom_val, dev_lang, dev_cat) in DEVANAGARI_PHONETIC_MAP.items():
            if dev_key in text_clean:
                risk = "high" if any(hk in rom_val for hk in HIGH_RISK_KEYWORDS) else ("low" if "police" in rom_val else "medium")
                dev_entry = {
                    'language': dev_lang,
                    'script_text': dev_key,
                    'transliteration': rom_val,
                    'english_meaning': rom_val,
                    'category': dev_cat,
                    'false_positive_risk': risk,
                    'hinglish': dev_key,
                    'notes': 'devanagari_stt'
                }
                matched_entries.append(dev_entry)
                matched_keywords_output.append({
                    "text": dev_key,
                    "language": dev_lang,
                    "category": dev_cat
                })

        # Standard Keyword Bank Match
        for entry in self.keyword_bank:
            trans = entry['transliteration'].lower()
            script = entry['script_text'].lower()
            hinglish = entry['hinglish'].lower()

            match_found = False
            matched_str = ""

            if trans and (trans in text_clean or any(w in trans.split() for w in words if len(w) > 3)):
                match_found = True
                matched_str = entry['transliteration']
            elif script and script in text_clean:
                match_found = True
                matched_str = entry['script_text']
            elif hinglish and (hinglish in text_clean or any(w in hinglish.split() for w in words if len(w) > 3)):
                match_found = True
                matched_str = entry['hinglish']
            elif len(words) > 0 and (trans or hinglish):
                target = trans if trans else hinglish
                for word in words:
                    if len(word) >= 4 and abs(len(word) - len(target)) <= 2:
                        dist = self._levenshtein_distance(word, target)
                        if dist <= 1:
                            match_found = True
                            matched_str = entry['transliteration']
                            break

            if match_found:
                matched_entries.append(entry)
                matched_keywords_output.append({
                    "text": matched_str,
                    "language": entry['language'],
                    "category": entry['category']
                })

        # Screaming alone without speech match rule
        if detected_scream and not matched_entries:
            urgency = "critical" if prolonged_silence else "high"
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return {
                "alert": True,
                "confidence": "high",
                "matched_keywords": [{"text": "[HIGH_PITCH_SCREAM]", "language": "acoustic_vocal", "category": "distress_call"}],
                "urgency_level": urgency,
                "suggested_action": "auto_call_emergency_contact",
                "reasoning": "High-pitch acoustic scream detected.",
                "processing_time_ms": round(elapsed_ms, 2)
            }

        if not matched_entries:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return {
                "alert": False,
                "confidence": "low",
                "matched_keywords": [],
                "urgency_level": "low",
                "suggested_action": "log_only",
                "reasoning": "No matching distress or resistance keywords found in transcript.",
                "processing_time_ms": round(elapsed_ms, 2)
            }

        # Deduplicate matched output
        unique_matches = []
        seen = set()
        for m in matched_keywords_output:
            key = (m['text'], m['language'], m['category'])
            if key not in seen:
                seen.add(key)
                unique_matches.append(m)

        unique_meanings = set(e['english_meaning'].lower() for e in matched_entries if e['english_meaning'])
        has_emergency_action = any(e['category'] in ['emergency_action', 'alert'] for e in matched_entries)
        has_high_risk_phrase = any(hk in text_clean for hk in HIGH_RISK_KEYWORDS) or any(e['false_positive_risk'] == 'high' for e in matched_entries)
        has_genuine_distress_call = any(
            e['category'] == 'distress_call' and e['false_positive_risk'] != 'high' and not any(hk in e['transliteration'].lower() for hk in HIGH_RISK_KEYWORDS)
            for e in matched_entries
        )

        audio_trigger = vol_spike or detected_scream or detected_crying
        multiple_distinct_keywords = len(unique_meanings) >= 2

        confidence = "low"
        alert = False
        urgency = "low"

        # RULE 2 EVALUATION
        if has_high_risk_phrase and not (has_genuine_distress_call or has_emergency_action or (multiple_distinct_keywords and len(words) >= 2) or audio_trigger):
            confidence = "medium"
            alert = False
            urgency = "medium"
        elif has_emergency_action:
            confidence = "high"
            alert = True
            urgency = "critical"
        elif has_genuine_distress_call or (has_high_risk_phrase and (multiple_distinct_keywords or audio_trigger)):
            confidence = "high"
            alert = True
            urgency = "high"

        if prolonged_silence and alert:
            urgency_map = {"low": "medium", "medium": "high", "high": "critical", "critical": "critical"}
            urgency = urgency_map.get(urgency, "critical")

        # ACTION MAPPING RULE:
        if confidence == "high" and has_emergency_action:
            suggested_action = "auto_call_100"
        elif confidence == "high" and alert:
            suggested_action = "auto_call_emergency_contact"
        elif confidence == "medium":
            suggested_action = "vibrate_confirm_prompt"
        else:
            suggested_action = "log_only"

        first_match = unique_matches[0]['text'] if unique_matches else "transcript"
        reasoning = f"Matched '{first_match}' keyword under {confidence} confidence rules."
        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        return {
            "alert": alert,
            "confidence": confidence,
            "matched_keywords": unique_matches,
            "urgency_level": urgency,
            "suggested_action": suggested_action,
            "reasoning": reasoning,
            "processing_time_ms": round(elapsed_ms, 2)
        }

if __name__ == "__main__":
    classifier = ShieldHerAlertClassifier()
    sample_segment = "bachao police bulao"
    result = classifier.classify_segment(sample_segment, lang_code="hi", audio_metadata={"volume_spike": True})
    print(json.dumps(result, indent=2, ensure_ascii=False))
