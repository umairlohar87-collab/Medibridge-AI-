"""Pakistani DRAP Medicine search and detail endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import MANDATORY_DISCLAIMER
from app.db.models import Medicine
from app.db.session import get_db
from medibridge_ai.medicine_matcher import search_medicines
from medibridge_ai.pipeline import MediBridgeAIPipeline

router = APIRouter(prefix="/medicines", tags=["Medicines Catalog"])


def _serialize_medicine(med: Medicine, lang: str, score: float = 100.0) -> dict:
    tr_map = {t.language_code: t for t in med.translations}
    if lang in ("ur", "sd") and lang in tr_map:
        tr = tr_map[lang]
        explanation = {
            "language": lang,
            "uses": tr.uses_simple,
            "side_effects": tr.side_effects_simple,
            "precautions": tr.precautions_simple,
            "dosage": tr.dosage_simple,
        }
    else:
        explanation = {
            "language": "en",
            "uses": med.uses_en,
            "side_effects": med.side_effects_en,
            "precautions": med.precautions_en,
            "dosage": med.dosage_guide_en,
        }

    return {
        "id": med.id,
        "brand_name": med.brand_name,
        "generic_name": med.generic_name,
        "manufacturer": med.manufacturer,
        "drap_reg_no": med.drap_reg_no,
        "category": med.category,
        "match_score": score,
        "simplified_explanation": explanation,
    }


@router.get("/search")
def search_medicine_catalog(
    q: str = Query(default="", description="Brand or generic name query"),
    lang: str = Query(default="en", pattern="^(en|ur|sd)$"),
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    catalog = db.query(Medicine).all()
    if not q.strip():
        results = [_serialize_medicine(med, lang) for med in catalog[:limit]]
        return {"query": q, "count": len(results), "results": results, "disclaimer": MANDATORY_DISCLAIMER}

    matches = search_medicines(q, catalog=catalog, limit=limit)
    med_by_id = {m.id: m for m in catalog}
    results = []
    for m in matches:
        if m.medicine_id and m.medicine_id in med_by_id:
            results.append(_serialize_medicine(med_by_id[m.medicine_id], lang, score=m.score))
        else:
            localized = MediBridgeAIPipeline._localize_medicine_match(m, lang)
            results.append(
                {
                    "id": m.medicine_id,
                    "brand_name": m.brand_name,
                    "generic_name": m.generic_name,
                    "manufacturer": m.manufacturer,
                    "drap_reg_no": m.drap_reg_no,
                    "category": m.category,
                    "match_score": m.score,
                    "simplified_explanation": {"language": lang, **localized},
                }
            )

    return {
        "query": q,
        "count": len(results),
        "results": results,
        "disclaimer": MANDATORY_DISCLAIMER,
    }


@router.get("/{medicine_id}")
def get_medicine_detail(
    medicine_id: int,
    lang: str = Query(default="en", pattern="^(en|ur|sd)$"),
    db: Session = Depends(get_db),
):
    med = db.get(Medicine, medicine_id)
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found.")
    return {
        **_serialize_medicine(med, lang),
        "disclaimer": MANDATORY_DISCLAIMER,
    }
