"""Shared drug interaction checker service used by /interactions/check and /scan/prescription."""

from __future__ import annotations

from typing import Dict, List, Sequence

from sqlalchemy.orm import Session

from app.db.models import DrugInteraction, Medicine
from medibridge_ai.medicine_matcher import match_medicine


def _split_generic_components(generic_name: str) -> List[str]:
    return [part.strip().lower() for part in generic_name.split("+") if part.strip()]


def check_medicine_interactions(
    db: Session,
    medicine_inputs: Sequence[str],
    language: str = "en",
) -> Dict:
    catalog = db.query(Medicine).all()
    resolved: List[Dict[str, str]] = []

    for raw_name in medicine_inputs:
        clean = (raw_name or "").strip()
        if not clean:
            continue
        match = match_medicine(clean, catalog=catalog, min_score=70.0)
        resolved.append(
            {
                "input": clean,
                "brand_name": match.brand_name if match.matched else clean,
                "generic_name": match.generic_name if match.matched else clean,
            }
        )

    all_interactions = db.query(DrugInteraction).all()
    findings: List[Dict[str, str]] = []
    seen_pairs = set()

    for i in range(len(resolved)):
        for j in range(i + 1, len(resolved)):
            med_a = resolved[i]
            med_b = resolved[j]
            gen_a_full = med_a["generic_name"].lower()
            gen_b_full = med_b["generic_name"].lower()
            parts_a = set(_split_generic_components(gen_a_full)) | {gen_a_full}
            parts_b = set(_split_generic_components(gen_b_full)) | {gen_b_full}

            for row in all_interactions:
                ra = row.generic_a.lower()
                rb = row.generic_b.lower()
                ra_parts = set(_split_generic_components(ra)) | {ra}
                rb_parts = set(_split_generic_components(rb)) | {rb}

                forward = bool(parts_a & ra_parts) and bool(parts_b & rb_parts)
                reverse = bool(parts_a & rb_parts) and bool(parts_b & ra_parts)
                # Also match full compound generic names cleanly
                if (gen_a_full == ra and gen_b_full == rb) or (gen_a_full == rb and gen_b_full == ra):
                    forward = True

                if forward or reverse:
                    pair_key = tuple(sorted([med_a["brand_name"].lower(), med_b["brand_name"].lower(), row.severity]))
                    if pair_key in seen_pairs:
                        continue
                    seen_pairs.add(pair_key)
                    desc = {
                        "ur": row.description_ur,
                        "sd": row.description_sd,
                    }.get(language, row.description_en)
                    findings.append(
                        {
                            "medicine_a": med_a["brand_name"],
                            "medicine_b": med_b["brand_name"],
                            "generic_a": med_a["generic_name"],
                            "generic_b": med_b["generic_name"],
                            "severity": row.severity,
                            "description": desc,
                        }
                    )

    if not findings:
        summary = {
            "en": "No known major interactions found among the checked medicines. Always confirm with your doctor or pharmacist.",
            "ur": "چیک کی گئی دواؤں میں کوئی بڑا خطرناک تعامل نہیں ملا۔ تاہم ہمیشہ ڈاکٹر یا فارماسسٹ سے تصدیق کریں۔",
            "sd": "چيڪ ڪيل دوائن ۾ ڪو وڏو خطرناڪ ردعمل نه مليو. هميشه ڊاڪٽر يا فارماسسٽ کان پڪ ڪريو.",
        }.get(language, "No known interactions found.")
    else:
        summary = {
            "en": f"Found {len(findings)} potential interaction(s). Review severity details before taking together.",
            "ur": f"{len(findings)} ممکنہ دواؤں کا تعامل ملا ہے۔ ساتھ لینے سے پہلے ڈاکٹر سے مشورہ کریں۔",
            "sd": f"{len(findings)} ممڪن دوائن جو ردعمل مليو آهي. گڏ کائڻ کان اڳ ڊاڪٽر سان صلاح ڪريو.",
        }.get(language, f"Found {len(findings)} potential interaction(s).")

    return {
        "checked_medicines": resolved,
        "interactions": findings,
        "has_conflicts": len(findings) > 0,
        "summary": summary,
    }
