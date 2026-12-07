"""Translation and 5th-grade medical simplification layer for English, Urdu, and Sindhi."""

from __future__ import annotations

import os
import re
from typing import Dict

import httpx

_MEDICAL_GLOSSARY_UR: Dict[str, str] = {
    "fever": "بخار",
    "pain": "درد",
    "headache": "سر درد",
    "infection": "انفیکشن",
    "bacteria": "جراثیم",
    "bacterial": "جراثیمی",
    "stomach": "معدہ",
    "heartburn": "سینے کی جلن",
    "ulcer": "السر",
    "blood pressure": "بلڈ پریشر",
    "diabetes": "شوگر",
    "blood sugar": "خون کی شکر",
    "allergy": "الرجی",
    "nausea": "متلی",
    "vomiting": "قے",
    "diarrhea": "اسہال",
    "dizziness": "چکر آنا",
    "drowsiness": "نیند آنا",
    "morning": "صبح",
    "afternoon": "دوپہر",
    "evening": "شام",
    "night": "رات",
    "before meal": "کھانے سے پہلے",
    "after meal": "کھانے کے بعد",
    "with meal": "کھانے کے ساتھ",
    "tablet": "گولی",
    "tablets": "گولیاں",
    "capsule": "کیپسول",
    "syrup": "شربت",
    "days": "دن",
    "high": "زیادہ",
    "low": "کم",
    "normal": "نارمل",
    "consult a doctor": "ڈاکٹر سے مشورہ کریں",
}

_MEDICAL_GLOSSARY_SD: Dict[str, str] = {
    "fever": "بخار",
    "pain": "سور",
    "headache": "مٿي جو سور",
    "infection": "انفيڪشن",
    "bacteria": "جراثيم",
    "bacterial": "جراثيمي",
    "stomach": "معدو",
    "heartburn": "سيني جو ساڙو",
    "ulcer": "السر",
    "blood pressure": "بلڊ پريشر",
    "diabetes": "شگر",
    "blood sugar": "رت جي کنڊ",
    "allergy": "الرجي",
    "nausea": "متلي",
    "vomiting": "الٽي",
    "diarrhea": "دست",
    "dizziness": "چڪر اچڻ",
    "drowsiness": "ننڊ اچڻ",
    "morning": "صبح",
    "afternoon": "منجهند",
    "evening": "شام",
    "night": "رات",
    "before meal": "کاڌي کان اڳ",
    "after meal": "کاڌي کان پوءِ",
    "with meal": "کاڌي سان گڏ",
    "tablet": "گولي",
    "tablets": "گوليون",
    "capsule": "ڪيپسول",
    "syrup": "شربت",
    "days": "ڏينهن",
    "high": "وڌيڪ",
    "low": "گهٽ",
    "normal": "نارمل",
    "consult a doctor": "ڊاڪٽر سان صلاح ڪريو",
}

_PLAIN_JARGON_MAP = {
    "analgesic": "pain reliever",
    "antipyretic": "fever reducer",
    "hypertension": "high blood pressure",
    "hypotension": "low blood pressure",
    "hyperglycemia": "high blood sugar",
    "hypoglycemia": "low blood sugar",
    "dyspepsia": "upset stomach",
    "pyrexia": "fever",
    "emesis": "vomiting",
    "pruritus": "itching",
    "somnolence": "sleepiness",
    "edema": "swelling",
    "bid": "twice a day",
    "tid": "three times a day",
    "qid": "four times a day",
    "prn": "when needed",
}


def simplify_medical_english(text: str) -> str:
    """Convert dense medical terms into plain 5th-grade English."""
    if not text:
        return ""
    simplified = text
    for jargon, plain in _PLAIN_JARGON_MAP.items():
        simplified = re.sub(rf"\b{re.escape(jargon)}\b", plain, simplified, flags=re.IGNORECASE)
    return simplified.strip()


def _google_translate(text: str, target_lang: str, api_key: str) -> str | None:
    try:
        resp = httpx.post(
            "https://translation.googleapis.com/language/translate/v2",
            params={"key": api_key},
            json={"q": text, "target": target_lang, "source": "en", "format": "text"},
            timeout=6.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            return data["data"]["translations"][0]["translatedText"]
    except Exception:
        return None
    return None


def _dictionary_translate(text: str, target_lang: str) -> str:
    """Lightweight offline phrase/glossary fallback for Urdu and Sindhi."""
    glossary = _MEDICAL_GLOSSARY_UR if target_lang == "ur" else _MEDICAL_GLOSSARY_SD
    out = text
    # Replace longest phrases first
    for en_term in sorted(glossary.keys(), key=len, reverse=True):
        out = re.sub(rf"\b{re.escape(en_term)}\b", glossary[en_term], out, flags=re.IGNORECASE)
    return out


def translate_text(text: str, target_lang: str) -> str:
    """Translate text into `en`, `ur`, or `sd` using Google Translate or offline fallback."""
    clean = simplify_medical_english(text)
    if not clean or target_lang == "en":
        return clean

    provider = os.getenv("TRANSLATION_PROVIDER", "dictionary").lower()
    api_key = os.getenv("GOOGLE_TRANSLATE_API_KEY", "").strip()

    if provider == "google" and api_key:
        translated = _google_translate(clean, target_lang, api_key)
        if translated:
            return translated

    return _dictionary_translate(clean, target_lang)
