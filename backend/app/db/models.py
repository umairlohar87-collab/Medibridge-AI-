"""SQLAlchemy 2.0 ORM models aligned with database/schema.sql."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def _uuid_str() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    firebase_uid: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    preferred_language: Mapped[str] = mapped_column(String(5), nullable=False, default="en")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    records: Mapped[list["UserHealthRecord"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    reminders: Mapped[list["MedicineReminder"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    emergency_contacts: Mapped[list["EmergencyContact"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brand_name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    generic_name: Mapped[str] = mapped_column(String(200), nullable=False)
    manufacturer: Mapped[str] = mapped_column(String(150), nullable=False)
    drap_reg_no: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    uses_en: Mapped[str] = mapped_column(Text, nullable=False)
    side_effects_en: Mapped[str] = mapped_column(Text, nullable=False)
    precautions_en: Mapped[str] = mapped_column(Text, nullable=False)
    dosage_guide_en: Mapped[str] = mapped_column(Text, nullable=False)

    translations: Mapped[list["MedicineTranslation"]] = relationship(
        back_populates="medicine", cascade="all, delete-orphan", lazy="selectin"
    )


class MedicineTranslation(Base):
    __tablename__ = "medicine_translations"
    __table_args__ = (UniqueConstraint("medicine_id", "language_code", name="uq_med_lang"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False)
    language_code: Mapped[str] = mapped_column(String(5), nullable=False)
    uses_simple: Mapped[str] = mapped_column(Text, nullable=False)
    side_effects_simple: Mapped[str] = mapped_column(Text, nullable=False)
    precautions_simple: Mapped[str] = mapped_column(Text, nullable=False)
    dosage_simple: Mapped[str] = mapped_column(Text, nullable=False)

    medicine: Mapped["Medicine"] = relationship(back_populates="translations")


class DrugInteraction(Base):
    __tablename__ = "drug_interactions"
    __table_args__ = (UniqueConstraint("generic_a", "generic_b", name="uq_interaction_pair"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    generic_a: Mapped[str] = mapped_column(String(150), nullable=False)
    generic_b: Mapped[str] = mapped_column(String(150), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    description_en: Mapped[str] = mapped_column(Text, nullable=False)
    description_ur: Mapped[str] = mapped_column(Text, nullable=False)
    description_sd: Mapped[str] = mapped_column(Text, nullable=False)


class UserHealthRecord(Base):
    __tablename__ = "user_health_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    record_type: Mapped[str] = mapped_column(String(20), nullable=False)
    raw_image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_json: Mapped[str] = mapped_column(Text, nullable=False)
    simplified_output_json: Mapped[str] = mapped_column(Text, nullable=False)
    is_offline_synced: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped["User"] = relationship(back_populates="records")


class MedicineReminder(Base):
    __tablename__ = "medicine_reminders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_name: Mapped[str] = mapped_column(String(150), nullable=False)
    dosage_text: Mapped[str] = mapped_column(String(150), nullable=False)
    schedule_times: Mapped[list] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"),
        nullable=False,
        default=lambda: ["08:00", "20:00"],
    )
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped["User"] = relationship(back_populates="reminders")


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    relation: Mapped[str] = mapped_column(String(60), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(30), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped["User"] = relationship(back_populates="emergency_contacts")
