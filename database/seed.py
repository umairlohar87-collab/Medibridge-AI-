"""Idempotent database seed script for MediBridge AI.

Populates PostgreSQL (or SQLite for local/testing) with 24 common Pakistani DRAP
medicines, Urdu/Sindhi simplified translations, and 12 drug interactions.

Usage:
    python database/seed.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

# Allow running from repository root or database/ directory
THIS_DIR = Path(__file__).resolve().parent
REPO_ROOT = THIS_DIR.parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from seed_data import DRUG_INTERACTIONS_SEED, MEDICINES_SEED  # noqa: E402


def get_database_url() -> str:
    return os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(REPO_ROOT / 'medibridge_local.db').as_posix()}",
    )


def ensure_tables_exist(engine) -> None:
    """Create tables if running against SQLite or an uninitialized database."""
    dialect = engine.dialect.name
    if dialect == "sqlite":
        ddl_statements = [
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                firebase_uid TEXT NOT NULL UNIQUE,
                preferred_language TEXT NOT NULL DEFAULT 'en',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS medicines (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                brand_name TEXT NOT NULL UNIQUE,
                generic_name TEXT NOT NULL,
                manufacturer TEXT NOT NULL,
                drap_reg_no TEXT NOT NULL,
                category TEXT NOT NULL,
                uses_en TEXT NOT NULL,
                side_effects_en TEXT NOT NULL,
                precautions_en TEXT NOT NULL,
                dosage_guide_en TEXT NOT NULL
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS medicine_translations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
                language_code TEXT NOT NULL,
                uses_simple TEXT NOT NULL,
                side_effects_simple TEXT NOT NULL,
                precautions_simple TEXT NOT NULL,
                dosage_simple TEXT NOT NULL,
                UNIQUE (medicine_id, language_code)
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS drug_interactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                generic_a TEXT NOT NULL,
                generic_b TEXT NOT NULL,
                severity TEXT NOT NULL,
                description_en TEXT NOT NULL,
                description_ur TEXT NOT NULL,
                description_sd TEXT NOT NULL,
                UNIQUE (generic_a, generic_b)
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS user_health_records (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                record_type TEXT NOT NULL,
                raw_image_url TEXT,
                extracted_json TEXT NOT NULL,
                simplified_output_json TEXT NOT NULL,
                is_offline_synced INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS medicine_reminders (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                medicine_name TEXT NOT NULL,
                dosage_text TEXT NOT NULL,
                schedule_times TEXT NOT NULL DEFAULT '["08:00", "20:00"]',
                duration_days INTEGER NOT NULL DEFAULT 5,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS emergency_contacts (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                relation TEXT NOT NULL,
                phone_number TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
        ]
        with engine.begin() as conn:
            for stmt in ddl_statements:
                conn.execute(text(stmt))
    else:
        schema_path = THIS_DIR / "schema.sql"
        if schema_path.exists():
            sql_text = schema_path.read_text(encoding="utf-8")
            with engine.begin() as conn:
                conn.execute(text(sql_text))


def seed_database(database_url: str | None = None) -> tuple[int, int]:
    """Seed medicines, translations, and drug interactions idempotently.

    Returns:
        Tuple of (medicines_count, interactions_count).
    """
    url = database_url or get_database_url()
    engine = create_engine(url, future=True)
    ensure_tables_exist(engine)

    med_count = 0
    interaction_count = 0

    with Session(engine) as session:
        for item in MEDICINES_SEED:
            existing = session.execute(
                text("SELECT id FROM medicines WHERE brand_name = :brand_name"),
                {"brand_name": item["brand_name"]},
            ).fetchone()

            if existing:
                med_id = existing[0]
                session.execute(
                    text(
                        """
                        UPDATE medicines
                        SET generic_name = :generic_name,
                            manufacturer = :manufacturer,
                            drap_reg_no = :drap_reg_no,
                            category = :category,
                            uses_en = :uses_en,
                            side_effects_en = :side_effects_en,
                            precautions_en = :precautions_en,
                            dosage_guide_en = :dosage_guide_en
                        WHERE id = :id
                        """
                    ),
                    {
                        "id": med_id,
                        "generic_name": item["generic_name"],
                        "manufacturer": item["manufacturer"],
                        "drap_reg_no": item["drap_reg_no"],
                        "category": item["category"],
                        "uses_en": item["uses_en"],
                        "side_effects_en": item["side_effects_en"],
                        "precautions_en": item["precautions_en"],
                        "dosage_guide_en": item["dosage_guide_en"],
                    },
                )
            else:
                session.execute(
                    text(
                        """
                        INSERT INTO medicines (
                            brand_name, generic_name, manufacturer, drap_reg_no,
                            category, uses_en, side_effects_en, precautions_en, dosage_guide_en
                        )
                        VALUES (
                            :brand_name, :generic_name, :manufacturer, :drap_reg_no,
                            :category, :uses_en, :side_effects_en, :precautions_en, :dosage_guide_en
                        )
                        """
                    ),
                    {
                        "brand_name": item["brand_name"],
                        "generic_name": item["generic_name"],
                        "manufacturer": item["manufacturer"],
                        "drap_reg_no": item["drap_reg_no"],
                        "category": item["category"],
                        "uses_en": item["uses_en"],
                        "side_effects_en": item["side_effects_en"],
                        "precautions_en": item["precautions_en"],
                        "dosage_guide_en": item["dosage_guide_en"],
                    },
                )
                med_id = session.execute(
                    text("SELECT id FROM medicines WHERE brand_name = :brand_name"),
                    {"brand_name": item["brand_name"]},
                ).scalar_one()

            for lang_code, trans in item["translations"].items():
                existing_trans = session.execute(
                    text(
                        """
                        SELECT id FROM medicine_translations
                        WHERE medicine_id = :medicine_id AND language_code = :language_code
                        """
                    ),
                    {"medicine_id": med_id, "language_code": lang_code},
                ).fetchone()
                if existing_trans:
                    session.execute(
                        text(
                            """
                            UPDATE medicine_translations
                            SET uses_simple = :uses_simple,
                                side_effects_simple = :side_effects_simple,
                                precautions_simple = :precautions_simple,
                                dosage_simple = :dosage_simple
                            WHERE id = :id
                            """
                        ),
                        {"id": existing_trans[0], **trans},
                    )
                else:
                    session.execute(
                        text(
                            """
                            INSERT INTO medicine_translations (
                                medicine_id, language_code, uses_simple,
                                side_effects_simple, precautions_simple, dosage_simple
                            )
                            VALUES (
                                :medicine_id, :language_code, :uses_simple,
                                :side_effects_simple, :precautions_simple, :dosage_simple
                            )
                            """
                        ),
                        {
                            "medicine_id": med_id,
                            "language_code": lang_code,
                            **trans,
                        },
                    )
            med_count += 1

        for inter in DRUG_INTERACTIONS_SEED:
            existing_inter = session.execute(
                text(
                    """
                    SELECT id FROM drug_interactions
                    WHERE generic_a = :generic_a AND generic_b = :generic_b
                    """
                ),
                {"generic_a": inter["generic_a"], "generic_b": inter["generic_b"]},
            ).fetchone()
            if existing_inter:
                session.execute(
                    text(
                        """
                        UPDATE drug_interactions
                        SET severity = :severity,
                            description_en = :description_en,
                            description_ur = :description_ur,
                            description_sd = :description_sd
                        WHERE id = :id
                        """
                    ),
                    {"id": existing_inter[0], **inter},
                )
            else:
                session.execute(
                    text(
                        """
                        INSERT INTO drug_interactions (
                            generic_a, generic_b, severity,
                            description_en, description_ur, description_sd
                        )
                        VALUES (
                            :generic_a, :generic_b, :severity,
                            :description_en, :description_ur, :description_sd
                        )
                        """
                    ),
                    inter,
                )
            interaction_count += 1

        session.commit()

    return med_count, interaction_count


if __name__ == "__main__":
    meds, interactions = seed_database()
    print(f"Seeded {meds} Pakistani DRAP medicines and {interactions} drug interactions successfully.")
