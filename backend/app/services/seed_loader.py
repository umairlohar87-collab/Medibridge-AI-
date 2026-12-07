"""Bootstrap schema creation and Pakistani medicine catalog seeding on startup."""

from __future__ import annotations

import sys
from pathlib import Path

from sqlalchemy.orm import Session

from app.db.models import DrugInteraction, Medicine, MedicineTranslation
from app.db.session import Base, engine

_REPO_ROOT = Path(__file__).resolve().parents[3]
_DB_DIR = _REPO_ROOT / "database"
if str(_DB_DIR) not in sys.path:
    sys.path.insert(0, str(_DB_DIR))

from seed_data import DRUG_INTERACTIONS_SEED, MEDICINES_SEED  # noqa: E402


def bootstrap_database(db: Session | None = None) -> None:
    """Create tables if missing and seed medicines/interactions if empty."""
    Base.metadata.create_all(bind=engine)

    owns_session = db is None
    if db is None:
        from app.db.session import SessionLocal

        db = SessionLocal()

    try:
        if db.query(Medicine).count() == 0:
            for item in MEDICINES_SEED:
                med = Medicine(
                    brand_name=item["brand_name"],
                    generic_name=item["generic_name"],
                    manufacturer=item["manufacturer"],
                    drap_reg_no=item["drap_reg_no"],
                    category=item["category"],
                    uses_en=item["uses_en"],
                    side_effects_en=item["side_effects_en"],
                    precautions_en=item["precautions_en"],
                    dosage_guide_en=item["dosage_guide_en"],
                )
                db.add(med)
                db.flush()
                for lang_code, tr in item["translations"].items():
                    db.add(
                        MedicineTranslation(
                            medicine_id=med.id,
                            language_code=lang_code,
                            uses_simple=tr["uses_simple"],
                            side_effects_simple=tr["side_effects_simple"],
                            precautions_simple=tr["precautions_simple"],
                            dosage_simple=tr["dosage_simple"],
                        )
                    )
        if db.query(DrugInteraction).count() == 0:
            for inter in DRUG_INTERACTIONS_SEED:
                db.add(DrugInteraction(**inter))
        db.commit()
    finally:
        if owns_session:
            db.close()
