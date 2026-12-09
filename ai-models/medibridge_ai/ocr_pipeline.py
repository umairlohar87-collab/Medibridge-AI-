"""OCR extraction and expiry date verification pipeline.

Supports:
- Server-side Tesseract (`pytesseract`)
- Server-side EasyOCR (`easyocr`)
- Client/ML-Kit passthrough (`ocr_text_override`)
- Clean deterministic fallback when OCR binaries/models are unavailable.
"""

from __future__ import annotations

import calendar
import io
import os
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Optional

from PIL import Image, ImageOps


@dataclass
class ExpiryCheckResult:
    raw_match: Optional[str] = None
    parsed_date: Optional[str] = None  # YYYY-MM-DD
    status: str = "unknown"  # valid | expired | expiring_soon | unknown
    days_remaining: Optional[int] = None


@dataclass
class OCRExtractionResult:
    raw_text: str
    engine_used: str
    confidence: float
    expiry: ExpiryCheckResult = field(default_factory=ExpiryCheckResult)
    batch_number: Optional[str] = None


_EXPIRY_PATTERNS = [
    # EXP 12/2027, EXP: 08/26, EXPIRY 2027-05, Exp Date: 03-2025
    re.compile(
        r"(?:EXP(?:IRY)?(?:\s*DATE)?|USE\s*BY|BEST\s*BEFORE)\s*[:.\-]?\s*(\d{1,2}[/\-.]\d{2,4}|\d{4}[/\-.]\d{1,2}(?:[/\-.]\d{1,2})?|[A-Za-z]{3,9}\s+\d{2,4})",
        re.IGNORECASE,
    ),
    # Standalone MM/YYYY or MM-YYYY
    re.compile(r"\b(0[1-9]|1[0-2])[/\-](20\d{2})\b"),
]

_BATCH_PATTERN = re.compile(
    r"(?:B\.?\s*NO\.?|BATCH(?:\s*NO)?|LOT)\s*[:.\-]?\s*([A-Z0-9\-]{4,16})",
    re.IGNORECASE,
)

_MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}


def _normalize_year(year_val: int) -> int:
    return 2000 + year_val if year_val < 100 else year_val


def parse_expiry_date(text: str, today: Optional[date] = None) -> ExpiryCheckResult:
    """Extract expiry date from OCR text and classify validity."""
    ref_today = today or date.today()
    if not text:
        return ExpiryCheckResult()

    raw_token: Optional[str] = None
    parsed: Optional[date] = None

    for pattern in _EXPIRY_PATTERNS:
        match = pattern.search(text)
        if not match:
            continue
        if len(match.groups()) == 2:
            month, year = int(match.group(1)), int(match.group(2))
            raw_token = match.group(0)
            last_day = calendar.monthrange(year, month)[1]
            parsed = date(year, month, last_day)
            break
        raw_token = match.group(1).strip()
        parsed = _parse_date_token(raw_token)
        if parsed:
            break

    if not parsed:
        return ExpiryCheckResult(raw_match=raw_token, status="unknown")

    days_left = (parsed - ref_today).days
    if days_left < 0:
        status = "expired"
    elif days_left <= 60:
        status = "expiring_soon"
    else:
        status = "valid"

    return ExpiryCheckResult(
        raw_match=raw_token,
        parsed_date=parsed.isoformat(),
        status=status,
        days_remaining=days_left,
    )


def _parse_date_token(token: str) -> Optional[date]:
    token_clean = token.strip()
    # Numeric formats: MM/YYYY, MM/YY, YYYY-MM, YYYY-MM-DD, DD/MM/YYYY
    parts = re.split(r"[/\-.]", token_clean)
    try:
        if len(parts) == 2 and all(p.isdigit() for p in parts):
            a, b = int(parts[0]), int(parts[1])
            if len(parts[0]) == 4:  # YYYY-MM
                year, month = a, b
            else:  # MM/YY or MM/YYYY
                month, year = a, _normalize_year(b)
            if 1 <= month <= 12 and 2000 <= year <= 2099:
                return date(year, month, calendar.monthrange(year, month)[1])
        elif len(parts) == 3 and all(p.isdigit() for p in parts):
            a, b, c = int(parts[0]), int(parts[1]), int(parts[2])
            if len(parts[0]) == 4:  # YYYY-MM-DD
                return date(a, b, c)
            # DD-MM-YYYY
            year = _normalize_year(c)
            return date(year, b, a)
    except ValueError:
        return None

    # Month name formats: Dec 2027, DEC 27
    m = re.match(r"([A-Za-z]+)\s+(\d{2,4})", token_clean)
    if m:
        month = _MONTH_MAP.get(m.group(1).lower())
        year = _normalize_year(int(m.group(2)))
        if month and 2000 <= year <= 2099:
            return date(year, month, calendar.monthrange(year, month)[1])

    for fmt in ("%b %Y", "%B %Y"):
        try:
            dt = datetime.strptime(token_clean, fmt)
            return date(dt.year, dt.month, calendar.monthrange(dt.year, dt.month)[1])
        except ValueError:
            continue
    return None


def extract_batch_number(text: str) -> Optional[str]:
    m = _BATCH_PATTERN.search(text or "")
    return m.group(1).upper() if m else None


def _preprocess_image(image_bytes: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(image_bytes))
    img = ImageOps.exif_transpose(img).convert("L")
    img = ImageOps.autocontrast(img)
    return img


def _run_tesseract(image_bytes: bytes) -> Optional[str]:
    try:
        import pytesseract  # type: ignore

        img = _preprocess_image(image_bytes)
        text = pytesseract.image_to_string(img, lang="eng")
        return text.strip() or None
    except Exception:
        return None


def _run_easyocr(image_bytes: bytes) -> Optional[str]:
    try:
        import easyocr  # type: ignore
        import numpy as np  # type: ignore

        img = _preprocess_image(image_bytes)
        reader = easyocr.Reader(["en"], gpu=False, verbose=False)
        results = reader.readtext(np.array(img), detail=0)
        joined = "\n".join(results).strip()
        return joined or None
    except Exception:
        return None


def _read_text_fixture(image_bytes: bytes) -> Optional[str]:
    """Return the upload as text when it is plain readable text rather than an image binary."""
    if image_bytes.startswith((b"\x89PNG", b"\xff\xd8\xff", b"%PDF", b"GIF8", b"RIFF", b"BM")):
        return None
    decoded = image_bytes.decode("utf-8", errors="ignore").strip()
    if decoded and len(decoded) >= 6 and sum(ch.isalnum() for ch in decoded) / len(decoded) > 0.55:
        return decoded
    return None


def _mock_ocr_from_context(
    image_bytes: Optional[bytes],
    filename: Optional[str],
    scan_type: str,
) -> str:
    """Deterministic offline fallback when neither Tesseract nor EasyOCR is available."""
    fname = (filename or "").lower()

    # If plain-text bytes were uploaded in a test fixture, read them directly.
    if image_bytes:
        try:
            decoded = image_bytes.decode("utf-8", errors="ignore").strip()
            if decoded and len(decoded) >= 6 and sum(ch.isalnum() for ch in decoded) / len(decoded) > 0.55:
                # Looks like readable text fixture rather than compressed PNG/JPEG binary
                if not image_bytes.startswith((b"\x89PNG", b"\xff\xd8\xff", b"%PDF")):
                    return decoded
        except Exception:
            pass

    if scan_type == "prescription" or "rx" in fname or "prescription" in fname:
        return (
            "Dr. Ayesha Khan (MBBS, FCPS)\n"
            "Rx:\n"
            "1. Tab Augmentin 625mg 1+0+1 x 5 days (after meal)\n"
            "2. Tab Panadol 500mg 1+1+1 SOS fever/pain\n"
            "3. Cap Risek 20mg 1+0+0 before breakfast x 7 days\n"
        )
    if scan_type == "lab" or "lab" in fname or "cbc" in fname or "report" in fname:
        return (
            "Chughtai Lab Report\n"
            "Hemoglobin: 9.8 g/dL (Ref: 12.0 - 16.0)\n"
            "WBC Count: 12800 /uL (Ref: 4000 - 11000)\n"
            "Platelets: 245000 /uL (Ref: 150000 - 450000)\n"
            "Fasting Blood Glucose: 156 mg/dL (Ref: 70 - 99)\n"
            "HbA1c: 7.4 % (Ref: 4.0 - 5.6)\n"
        )

    # Medicine strip hint by filename
    for keyword, sample in [
        ("augmentin", "Augmentin 625mg\nAmoxicillin + Clavulanic Acid\nGSK Pakistan\nB.No: PK9821\nEXP: 11/2028"),
        ("brufen", "Brufen 400mg\nIbuprofen Tablets\nAbbott Pakistan\nB.No: AB4420\nEXP: 09/2027"),
        ("risek", "Risek 20mg\nOmeprazole Capsules\nGetz Pharma\nB.No: GZ7102\nEXP: 06/2028"),
        ("flagyl", "Flagyl 400mg\nMetronidazole\nSanofi Pakistan\nB.No: SF2209\nEXP: 03/2028"),
        ("glucophage", "Glucophage 500mg\nMetformin HCl\nMartin Dow\nB.No: MD5510\nEXP: 12/2028"),
    ]:
        if keyword in fname:
            return sample

    return (
        "Panadol 500mg Tablets\n"
        "Paracetamol BP 500mg\n"
        "GSK Pakistan\n"
        "B.No: PN8821\n"
        "EXP: 10/2028"
    )


def extract_text_from_image(
    image_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
    ocr_text_override: Optional[str] = None,
    scan_type: str = "medicine",
) -> OCRExtractionResult:
    """Run OCR on uploaded image bytes or accept on-device ML Kit text override."""
    if ocr_text_override and ocr_text_override.strip():
        clean_text = ocr_text_override.strip()
        return OCRExtractionResult(
            raw_text=clean_text,
            engine_used="mlkit_or_manual",
            confidence=0.98,
            expiry=parse_expiry_date(clean_text),
            batch_number=extract_batch_number(clean_text),
        )

    engine = os.getenv("OCR_ENGINE", "auto").lower()
    extracted: Optional[str] = None
    engine_used = "mock_fallback"
    confidence = 0.78

    if image_bytes and engine in ("auto", "tesseract"):
        extracted = _run_tesseract(image_bytes)
        if extracted:
            engine_used = "tesseract"
            confidence = 0.89

    if not extracted and image_bytes and engine in ("auto", "easyocr"):
        extracted = _run_easyocr(image_bytes)
        if extracted:
            engine_used = "easyocr"
            confidence = 0.91

    if not extracted and image_bytes:
        # A plain-text fixture uploaded as a file is real content, not a guess: read it directly.
        fixture_text = _read_text_fixture(image_bytes)
        if fixture_text:
            extracted = fixture_text
            engine_used = "text_upload"
            confidence = 0.95

    if not extracted and engine == "mock":
        # Explicit demo mode only (OCR_ENGINE=mock): return canned sample text so the UI can be demoed.
        extracted = _mock_ocr_from_context(image_bytes, filename, scan_type)
        engine_used = "mock_fallback"
        confidence = 0.75

    if not extracted:
        # No OCR engine could read the image. Never invent a result: ask the user to type the text.
        return OCRExtractionResult(
            raw_text="",
            engine_used="unavailable",
            confidence=0.0,
        )

    return OCRExtractionResult(
        raw_text=extracted,
        engine_used=engine_used,
        confidence=confidence,
        expiry=parse_expiry_date(extracted),
        batch_number=extract_batch_number(extracted),
    )
