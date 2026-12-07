"""Unified MediBridge AI orchestration facade for FastAPI and standalone testing."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any, Dict, Iterable, Optional

from medibridge_ai.lab_parser import parse_lab_report
from medibridge_ai.medicine_matcher import MedicineMatchResult, match_medicine
from medibridge_ai.ocr_pipeline import extract_text_from_image
from medibridge_ai.prescription_parser import parse_prescription
from medibridge_ai.translator import translate_text
from medibridge_ai.tts_engine import synthesize_speech


class MediBridgeAIPipeline:
    """High-level coordinator combining OCR, DRAP matching, simplification, translation, and TTS."""

    @staticmethod
    def _localize_medicine_match(match: MedicineMatchResult, language: str) -> Dict[str, str]:
        if language in ("ur", "sd") and language in match.translations:
            tr = match.translations[language]
            return {
                "uses": tr["uses_simple"],
                "side_effects": tr["side_effects_simple"],
                "precautions": tr["precautions_simple"],
                "dosage": tr["dosage_simple"],
            }
        return {
            "uses": translate_text(match.uses_en, language),
            "side_effects": translate_text(match.side_effects_en, language),
            "precautions": translate_text(match.precautions_en, language),
            "dosage": translate_text(match.dosage_guide_en, language),
        }

    def analyze_medicine(
        self,
        image_bytes: Optional[bytes] = None,
        filename: Optional[str] = None,
        ocr_text_override: Optional[str] = None,
        language: str = "en",
        catalog: Optional[Iterable[Any]] = None,
    ) -> Dict[str, Any]:
        ocr = extract_text_from_image(
            image_bytes=image_bytes,
            filename=filename,
            ocr_text_override=ocr_text_override,
            scan_type="medicine",
        )
        match = match_medicine(ocr.raw_text, catalog=catalog)
        localized = self._localize_medicine_match(match, language)

        tts_summary = (
            f"{match.brand_name} ({match.generic_name}). "
            f"{localized['uses']} {localized['dosage']} {localized['precautions']}"
        )

        return {
            "ocr": {
                "raw_text": ocr.raw_text,
                "engine_used": ocr.engine_used,
                "confidence": ocr.confidence,
                "batch_number": ocr.batch_number,
                "expiry": asdict(ocr.expiry),
            },
            "medicine": {
                "medicine_id": match.medicine_id,
                "matched": match.matched,
                "match_score": match.score,
                "brand_name": match.brand_name,
                "generic_name": match.generic_name,
                "manufacturer": match.manufacturer,
                "drap_reg_no": match.drap_reg_no,
                "category": match.category,
                "source": match.source,
            },
            "simplified_explanation": {
                "language": language,
                **localized,
                "tts_script": tts_summary,
            },
        }

    def analyze_prescription(
        self,
        image_bytes: Optional[bytes] = None,
        filename: Optional[str] = None,
        ocr_text_override: Optional[str] = None,
        corrected_text: Optional[str] = None,
        language: str = "en",
        catalog: Optional[Iterable[Any]] = None,
    ) -> Dict[str, Any]:
        effective_text = corrected_text.strip() if corrected_text and corrected_text.strip() else None
        ocr = extract_text_from_image(
            image_bytes=image_bytes,
            filename=filename,
            ocr_text_override=effective_text or ocr_text_override,
            scan_type="prescription",
        )
        parsed = parse_prescription(ocr.raw_text, language=language, catalog=catalog)
        return {
            "ocr": {
                "raw_text": ocr.raw_text,
                "engine_used": ocr.engine_used,
                "confidence": ocr.confidence,
            },
            "items": [asdict(item) for item in parsed.items],
            "warnings": parsed.warnings,
            "tts_script": " ".join(item.simple_instruction for item in parsed.items),
        }

    def analyze_lab_report(
        self,
        image_bytes: Optional[bytes] = None,
        filename: Optional[str] = None,
        ocr_text_override: Optional[str] = None,
        language: str = "en",
    ) -> Dict[str, Any]:
        ocr = extract_text_from_image(
            image_bytes=image_bytes,
            filename=filename,
            ocr_text_override=ocr_text_override,
            scan_type="lab",
        )
        parsed = parse_lab_report(ocr.raw_text, language=language)
        tts_script = parsed.summary + " " + " ".join(
            f"{b.test_name}: {b.value} {b.unit}, {b.status}. {b.explanation}"
            for b in parsed.biomarkers
        )
        return {
            "ocr": {
                "raw_text": ocr.raw_text,
                "engine_used": ocr.engine_used,
                "confidence": ocr.confidence,
            },
            "summary": parsed.summary,
            "biomarkers": [asdict(b) for b in parsed.biomarkers],
            "tts_script": tts_script.strip(),
        }

    def generate_tts(self, text: str, language: str = "en", output_dir: Optional[str] = None) -> Dict[str, Any]:
        res = synthesize_speech(text=text, language=language, output_dir=output_dir)
        return asdict(res)
