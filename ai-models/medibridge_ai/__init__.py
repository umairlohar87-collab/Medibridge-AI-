"""MediBridge AI — Modular OCR, NLP, Medicine Matching, Translation & TTS pipelines."""

from medibridge_ai.lab_parser import LabReportResult, parse_lab_report
from medibridge_ai.medicine_matcher import MedicineMatchResult, match_medicine
from medibridge_ai.ocr_pipeline import OCRExtractionResult, extract_text_from_image, parse_expiry_date
from medibridge_ai.pipeline import MediBridgeAIPipeline
from medibridge_ai.prescription_parser import PrescriptionItem, PrescriptionParseResult, parse_prescription
from medibridge_ai.translator import translate_text
from medibridge_ai.tts_engine import TTSResult, synthesize_speech

__all__ = [
    "LabReportResult",
    "MediBridgeAIPipeline",
    "MedicineMatchResult",
    "OCRExtractionResult",
    "PrescriptionItem",
    "PrescriptionParseResult",
    "TTSResult",
    "extract_text_from_image",
    "match_medicine",
    "parse_expiry_date",
    "parse_lab_report",
    "parse_prescription",
    "synthesize_speech",
    "translate_text",
]
