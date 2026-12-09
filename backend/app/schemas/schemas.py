"""Pydantic request and response schemas for MediBridge AI."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

import re

from pydantic import BaseModel, Field, field_validator

LanguageCode = Literal["en", "ur", "sd"]

_HHMM = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")


def _validate_schedule_times(times: Optional[List[str]]) -> Optional[List[str]]:
    if times is None:
        return None
    cleaned = [t.strip() for t in times]
    if not cleaned or len(cleaned) > 8:
        raise ValueError("Provide between 1 and 8 reminder times.")
    bad = [t for t in cleaned if not _HHMM.match(t)]
    if bad:
        raise ValueError(f"Reminder times must use 24-hour HH:MM format (invalid: {', '.join(bad)}).")
    return sorted(set(cleaned))
RecordType = Literal["scan", "prescription", "lab"]


class FirebaseAuthRequest(BaseModel):
    id_token: str = Field(..., min_length=3, description="Firebase ID token or demo:<uid>")
    preferred_language: LanguageCode = "en"


class GuestAuthRequest(BaseModel):
    device_id: Optional[str] = None
    preferred_language: LanguageCode = "en"


class UserProfileResponse(BaseModel):
    id: str
    firebase_uid: str
    preferred_language: LanguageCode
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileResponse


class UpdateUserRequest(BaseModel):
    preferred_language: LanguageCode


class InteractionCheckRequest(BaseModel):
    medicines: List[str] = Field(..., min_length=2, description="List of 2 or more brand/generic names")
    language: LanguageCode = "en"


class InteractionFinding(BaseModel):
    medicine_a: str
    medicine_b: str
    generic_a: str
    generic_b: str
    severity: Literal["mild", "moderate", "severe"]
    description: str


class InteractionCheckResponse(BaseModel):
    checked_medicines: List[Dict[str, str]]
    interactions: List[InteractionFinding]
    has_conflicts: bool
    summary: str
    disclaimer: str


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000)
    language: LanguageCode = "en"


class TTSResponse(BaseModel):
    filename: str
    audio_url: str
    mime_type: str
    audio_base64: str
    provider: str
    duration_ms: int


class HealthRecordResponse(BaseModel):
    id: str
    record_type: RecordType
    raw_image_url: Optional[str] = None
    extracted: Dict[str, Any]
    simplified_output: Dict[str, Any]
    is_offline_synced: bool
    created_at: datetime


class RecordSyncRequest(BaseModel):
    record_ids: List[str] = Field(default_factory=list)


class ReminderCreateRequest(BaseModel):
    medicine_name: str = Field(..., min_length=1, max_length=150)
    dosage_text: str = Field(..., min_length=1, max_length=150)
    schedule_times: List[str] = Field(default_factory=lambda: ["08:00", "20:00"])
    duration_days: int = Field(default=5, ge=1, le=365)

    @field_validator("schedule_times")
    @classmethod
    def _check_times(cls, v):
        return _validate_schedule_times(v)


class ReminderUpdateRequest(BaseModel):
    is_active: Optional[bool] = None
    schedule_times: Optional[List[str]] = None
    duration_days: Optional[int] = Field(default=None, ge=1, le=365)

    @field_validator("schedule_times")
    @classmethod
    def _check_times(cls, v):
        return _validate_schedule_times(v)


class ReminderResponse(BaseModel):
    id: str
    medicine_name: str
    dosage_text: str
    schedule_times: List[str]
    duration_days: int
    is_active: bool
    created_at: datetime


class PresignedUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    content_type: str = "image/jpeg"


class EmergencyContactCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    relation: str = Field(..., min_length=1, max_length=60)
    phone_number: str = Field(..., min_length=3, max_length=30)


class EmergencyContactResponse(BaseModel):
    id: str
    name: str
    relation: str
    phone_number: str
    created_at: datetime
