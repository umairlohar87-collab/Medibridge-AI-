"""Fuzzy string + token/vector matching against Pakistani DRAP & OpenFDA/RxNorm catalogs."""

from __future__ import annotations

import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from rapidfuzz import fuzz

# Ensure database/seed_data.py can be loaded as a built-in fallback catalog
_REPO_ROOT = Path(__file__).resolve().parents[2]
_DB_DIR = _REPO_ROOT / "database"
if _DB_DIR.exists() and str(_DB_DIR) not in sys.path:
    sys.path.insert(0, str(_DB_DIR))

try:
    from seed_data import MEDICINES_SEED  # type: ignore
except Exception:
    MEDICINES_SEED = []


@dataclass
class MedicineMatchResult:
    matched: bool
    score: float
    brand_name: str
    generic_name: str
    manufacturer: str = ""
    drap_reg_no: str = ""
    category: str = ""
    uses_en: str = ""
    side_effects_en: str = ""
    precautions_en: str = ""
    dosage_guide_en: str = ""
    translations: Dict[str, Dict[str, str]] = field(default_factory=dict)
    source: str = "drap_catalog"
    medicine_id: Optional[int] = None


_DOSAGE_STOPWORDS = re.compile(
    r"\b(tab|tablet|tablets|cap|capsule|capsules|syp|syrup|inj|injection|mg|mcg|ml|bp|usp|ip|forte|plus|ds|sr|xr|er|od|bd|tds|qid|hs|sos)\b",
    re.IGNORECASE,
)


def _normalize_name(text: str) -> str:
    # Split glued strengths ("500mg" -> "500 mg") so units are stripped and numbers isolated.
    cleaned = re.sub(r"(\d)([a-zA-Z])", r"\1 \2", text or "")
    cleaned = _DOSAGE_STOPWORDS.sub(" ", cleaned)
    cleaned = re.sub(r"[^a-zA-Z0-9\s]+", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip().lower()


_NUMERIC_TOKEN = re.compile(r"\b\d+(?:\.\d+)?\b")


def _name_only(text: str) -> str:
    """Normalized name with strengths/numbers removed."""
    return re.sub(r"\s+", " ", _NUMERIC_TOKEN.sub(" ", text or "")).strip()


def _contains_phrase(haystack: str, phrase: str) -> bool:
    """Whole-word containment, so a short brand like 'cac' does not match inside 'cactus'."""
    if not phrase:
        return False
    return re.search(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", haystack) is not None


def _item_to_dict(item: Any) -> Dict[str, Any]:
    if isinstance(item, dict):
        return item
    # Support SQLAlchemy ORM objects
    translations = {}
    for tr in getattr(item, "translations", []) or []:
        translations[tr.language_code] = {
            "uses_simple": tr.uses_simple,
            "side_effects_simple": tr.side_effects_simple,
            "precautions_simple": tr.precautions_simple,
            "dosage_simple": tr.dosage_simple,
        }
    return {
        "id": getattr(item, "id", None),
        "brand_name": item.brand_name,
        "generic_name": item.generic_name,
        "manufacturer": item.manufacturer,
        "drap_reg_no": item.drap_reg_no,
        "category": item.category,
        "uses_en": item.uses_en,
        "side_effects_en": item.side_effects_en,
        "precautions_en": item.precautions_en,
        "dosage_guide_en": item.dosage_guide_en,
        "translations": translations,
    }


def _score_candidate(query_text: str, candidate: Dict[str, Any]) -> float:
    q_full = (query_text or "").lower().strip()
    q_norm = _normalize_name(query_text)
    brand_full = candidate["brand_name"].lower()
    brand_norm = _normalize_name(candidate["brand_name"])
    generic_norm = _normalize_name(candidate["generic_name"])

    if not q_full:
        return 0.0

    # Exact whole-word phrase boost (critical for multi-line OCR text from a medicine strip)
    if _contains_phrase(q_norm, brand_norm):
        return 98.0
    if _contains_phrase(q_norm, generic_norm):
        return 93.0

    # Fuzzy scoring compares names only: a shared strength such as "20mg" must never create a match.
    q_name = _name_only(q_norm)
    brand_name = _name_only(brand_norm)
    generic_name = _name_only(generic_norm)
    if not q_name:
        return 0.0

    lines = [ln.strip() for ln in re.split(r"[\r\n,;]+", q_full) if ln.strip()]
    best = max(
        fuzz.token_set_ratio(q_name, brand_name),
        fuzz.token_set_ratio(q_name, generic_name) * 0.96,
    )
    for line in lines[:8]:
        ln_norm = _name_only(_normalize_name(line))
        if not ln_norm:
            continue
        line_score = max(
            fuzz.WRatio(ln_norm, brand_name),
            fuzz.WRatio(ln_norm, generic_name) * 0.95,
        )
        if line_score > best:
            best = line_score
    return float(best)


def match_medicine(
    query_text: str,
    catalog: Optional[Iterable[Any]] = None,
    min_score: float = 70.0,
) -> MedicineMatchResult:
    """Match OCR text or user query against DRAP medicine records."""
    items = [_item_to_dict(c) for c in (catalog if catalog is not None else MEDICINES_SEED)]
    best_item: Optional[Dict[str, Any]] = None
    best_score = 0.0

    for item in items:
        score = _score_candidate(query_text, item)
        if score > best_score:
            best_score = score
            best_item = item

    if best_item and best_score >= min_score:
        return MedicineMatchResult(
            matched=True,
            score=round(best_score, 2),
            medicine_id=best_item.get("id"),
            brand_name=best_item["brand_name"],
            generic_name=best_item["generic_name"],
            manufacturer=best_item.get("manufacturer", ""),
            drap_reg_no=best_item.get("drap_reg_no", ""),
            category=best_item.get("category", ""),
            uses_en=best_item.get("uses_en", ""),
            side_effects_en=best_item.get("side_effects_en", ""),
            precautions_en=best_item.get("precautions_en", ""),
            dosage_guide_en=best_item.get("dosage_guide_en", ""),
            translations=best_item.get("translations", {}),
            source="drap_catalog",
        )

    # Graceful unmatched fallback so caller can still explain unknown strips safely
    first_line = next((ln.strip() for ln in (query_text or "").splitlines() if ln.strip()), "Unknown Medicine")
    return MedicineMatchResult(
        matched=False,
        score=round(best_score, 2),
        brand_name=first_line[:120],
        generic_name="Unknown / Unverified Generic",
        category="Unlisted Medicine",
        uses_en="We could not find an exact DRAP catalog match for this label. Please verify the spelling or consult a pharmacist.",
        side_effects_en="Side effects depend on the active ingredient listed on the box.",
        precautions_en="Do not take this medicine without confirming its active ingredient with a doctor or pharmacist.",
        dosage_guide_en="Follow the exact instructions printed on your doctor's prescription.",
        source="unmatched_fallback",
    )


def search_medicines(
    query: str,
    catalog: Optional[Iterable[Any]] = None,
    limit: int = 10,
) -> List[MedicineMatchResult]:
    """Return top ranked matches for search autocomplete and interaction selector."""
    items = [_item_to_dict(c) for c in (catalog if catalog is not None else MEDICINES_SEED)]
    if not query or not query.strip():
        return [
            MedicineMatchResult(
                matched=True,
                score=100.0,
                medicine_id=it.get("id"),
                brand_name=it["brand_name"],
                generic_name=it["generic_name"],
                manufacturer=it.get("manufacturer", ""),
                drap_reg_no=it.get("drap_reg_no", ""),
                category=it.get("category", ""),
                uses_en=it.get("uses_en", ""),
                side_effects_en=it.get("side_effects_en", ""),
                precautions_en=it.get("precautions_en", ""),
                dosage_guide_en=it.get("dosage_guide_en", ""),
                translations=it.get("translations", {}),
            )
            for it in items[:limit]
        ]

    scored = []
    for it in items:
        s = _score_candidate(query, it)
        if s >= 60.0:
            scored.append((s, it))
    scored.sort(key=lambda pair: pair[0], reverse=True)

    return [
        MedicineMatchResult(
            matched=True,
            score=round(s, 2),
            medicine_id=it.get("id"),
            brand_name=it["brand_name"],
            generic_name=it["generic_name"],
            manufacturer=it.get("manufacturer", ""),
            drap_reg_no=it.get("drap_reg_no", ""),
            category=it.get("category", ""),
            uses_en=it.get("uses_en", ""),
            side_effects_en=it.get("side_effects_en", ""),
            precautions_en=it.get("precautions_en", ""),
            dosage_guide_en=it.get("dosage_guide_en", ""),
            translations=it.get("translations", {}),
        )
        for s, it in scored[:limit]
    ]
