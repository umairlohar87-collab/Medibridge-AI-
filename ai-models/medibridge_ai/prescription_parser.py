"""NLP Prescription Parser & Dosage Schedule Simplifier."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional

from medibridge_ai.medicine_matcher import match_medicine


@dataclass
class PrescriptionItem:
    raw_line: str
    medicine_name: str
    generic_name: str
    strength: Optional[str] = None
    dosage_pattern: str = "1-0-1"
    frequency_per_day: int = 2
    schedule_times: List[str] = field(default_factory=lambda: ["08:00", "20:00"])
    duration_days: int = 5
    meal_instruction: str = "after meal"
    simple_instruction: str = ""
    matched_medicine_id: Optional[int] = None


@dataclass
class PrescriptionParseResult:
    raw_text: str
    items: List[PrescriptionItem]
    warnings: List[str] = field(default_factory=list)


_STRENGTH_RE = re.compile(r"\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\b", re.IGNORECASE)
_DURATION_RE = re.compile(r"(?:x|for)?\s*(\d{1,2})\s*(?:days?|d)\b", re.IGNORECASE)
_PLUS_PATTERN_RE = re.compile(r"\b([0-9])\s*[+\-]\s*([0-9])\s*[+\-]\s*([0-9])\b")

_FREQ_MAP = {
    "od": ("1+0+0", 1, ["08:00"]),
    "once daily": ("1+0+0", 1, ["08:00"]),
    "bd": ("1+0+1", 2, ["08:00", "20:00"]),
    "bid": ("1+0+1", 2, ["08:00", "20:00"]),
    "twice daily": ("1+0+1", 2, ["08:00", "20:00"]),
    "tds": ("1+1+1", 3, ["08:00", "14:00", "20:00"]),
    "tid": ("1+1+1", 3, ["08:00", "14:00", "20:00"]),
    "thrice daily": ("1+1+1", 3, ["08:00", "14:00", "20:00"]),
    "once a day": ("1+0+0", 1, ["08:00"]),
    "twice a day": ("1+0+1", 2, ["08:00", "20:00"]),
    "three times a day": ("1+1+1", 3, ["08:00", "14:00", "20:00"]),
    "thrice a day": ("1+1+1", 3, ["08:00", "14:00", "20:00"]),
    "qid": ("1+1+1+1", 4, ["08:00", "12:00", "16:00", "20:00"]),
    "hs": ("0+0+1", 1, ["22:00"]),
    "bedtime": ("0+0+1", 1, ["22:00"]),
    "sos": ("As needed", 1, ["09:00"]),
    "stat": ("Right now (once)", 1, ["09:00"]),
}


def _extract_schedule(line: str) -> tuple[str, int, List[str]]:
    plus_match = _PLUS_PATTERN_RE.search(line)
    if plus_match:
        m, a, n = int(plus_match.group(1)), int(plus_match.group(2)), int(plus_match.group(3))
        times: List[str] = []
        if m > 0:
            times.append("08:00")
        if a > 0:
            times.append("14:00")
        if n > 0:
            times.append("20:00")
        freq = max(1, len(times))
        return f"{m}+{a}+{n}", freq, times or ["08:00"]

    lower = line.lower()
    for code, spec in _FREQ_MAP.items():
        if re.search(rf"\b{re.escape(code)}\b", lower):
            return spec

    return "1+0+1", 2, ["08:00", "20:00"]


def _extract_meal_instruction(line: str) -> str:
    lower = line.lower()
    # "ac" (ante cibum) must be a whole word: as a substring it matched "Clavulanic Acid", "Cac-1000"...
    if any(k in lower for k in ("before meal", "before food", "before breakfast", "empty stomach")) or re.search(
        r"\ba\.?c\.?(?![a-z])", lower
    ):
        return "before meal"
    if any(k in lower for k in ("with meal", "with food")):
        return "with meal"
    if "sos" in lower or "needed" in lower:
        return "only when symptoms occur"
    return "after meal"


def _localize_schedule_sentence(
    med_name: str,
    pattern: str,
    times: List[str],
    days: int,
    meal: str,
    lang: str,
) -> str:
    slot_names_en = {"08:00": "morning", "12:00": "noon", "14:00": "afternoon", "16:00": "evening", "20:00": "night", "22:00": "bedtime", "09:00": "when needed"}
    slot_names_ur = {"08:00": "صبح", "12:00": "دوپہر", "14:00": "دوپہر", "16:00": "شام", "20:00": "رات", "22:00": "سونے سے پہلے", "09:00": "ضرورت کے وقت"}
    slot_names_sd = {"08:00": "صبح", "12:00": "منجهند", "14:00": "منجهند", "16:00": "شام", "20:00": "رات", "22:00": "سمهڻ کان اڳ", "09:00": "ضرورت وقت"}

    meal_ur = {
        "before meal": "کھانے سے پہلے",
        "with meal": "کھانے کے ساتھ",
        "after meal": "کھانے کے بعد",
        "only when symptoms occur": "صرف تکلیف ہونے پر",
    }
    meal_sd = {
        "before meal": "کاڌي کان اڳ",
        "with meal": "کاڌي سان گڏ",
        "after meal": "کاڌي کان پوءِ",
        "only when symptoms occur": "رڳو تڪليف وقت",
    }

    if lang == "ur":
        slots = "، ".join(slot_names_ur.get(t, t) for t in times)
        return f"{med_name}: {slots} ({pattern}) {meal_ur.get(meal, 'کھانے کے بعد')}، {days} دن تک لیں۔"
    if lang == "sd":
        slots = "، ".join(slot_names_sd.get(t, t) for t in times)
        return f"{med_name}: {slots} ({pattern}) {meal_sd.get(meal, 'کاڌي کان پوءِ')}، {days} ڏينهن تائين وٺو."

    slots = ", ".join(slot_names_en.get(t, t) for t in times)
    return f"Take {med_name} ({pattern}) at {slots}, {meal}, for {days} days."


def _is_medicine_line(line: str) -> bool:
    lower = line.lower().strip()
    if not lower or len(lower) < 4:
        return False
    if lower.startswith(("dr.", "dr ", "patient", "name:", "age:", "date:", "rx", "diagnosis", "clinic", "hospital")):
        return False
    has_med_marker = bool(
        re.search(
            r"^\d+[.)]|tab|cap|syp|inj|mg|mcg|ml|[0-9]\+[0-9]\+[0-9]|\b(od|bd|tds|qid|sos|hs)\b"
            r"|\b(once|twice|thrice|three times)\s+(a\s+day|daily)\b",
            lower,
        )
    )
    return has_med_marker


def parse_prescription(
    raw_text: str,
    language: str = "en",
    catalog: Optional[Iterable[Any]] = None,
) -> PrescriptionParseResult:
    """Extract medicines and plain-language schedules from printed prescription text."""
    lines = [ln.strip() for ln in (raw_text or "").splitlines() if ln.strip()]
    items: List[PrescriptionItem] = []

    for line in lines:
        if not _is_medicine_line(line):
            continue

        cleaned_for_match = re.sub(r"^\d+[.)]\s*", "", line)
        strength_m = _STRENGTH_RE.search(cleaned_for_match)
        strength = strength_m.group(1) if strength_m else None

        dur_m = _DURATION_RE.search(cleaned_for_match)
        duration_days = int(dur_m.group(1)) if dur_m else 5

        pattern, freq, times = _extract_schedule(cleaned_for_match)
        meal = _extract_meal_instruction(cleaned_for_match)

        # Remove trailing schedule/duration tokens to sharpen medicine name lookup
        name_probe = _PLUS_PATTERN_RE.sub("", cleaned_for_match)
        name_probe = _DURATION_RE.sub("", name_probe)
        match = match_medicine(name_probe, catalog=catalog, min_score=70.0)

        med_display = match.brand_name if match.matched else re.sub(r"^(tab|tablet|cap|capsule|syp|syrup|inj)\.?\s+", "", name_probe, flags=re.IGNORECASE).split("  ")[0][:60].strip()
        generic_display = match.generic_name if match.matched else "Verify generic name"

        simple_instr = _localize_schedule_sentence(
            med_display, pattern, times, duration_days, meal, language
        )
        items.append(
            PrescriptionItem(
                raw_line=line,
                medicine_name=med_display,
                generic_name=generic_display,
                strength=strength,
                dosage_pattern=pattern,
                frequency_per_day=freq,
                schedule_times=times,
                duration_days=duration_days,
                meal_instruction=meal,
                simple_instruction=simple_instr,
                matched_medicine_id=match.medicine_id,
            )
        )

    warnings: List[str] = []
    if not items:
        warnings.append("No medicine dosage lines were automatically recognized. Please edit the text and try again.")

    return PrescriptionParseResult(raw_text=raw_text, items=items, warnings=warnings)
