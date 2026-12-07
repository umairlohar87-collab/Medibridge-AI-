"""Scanning endpoints: /scan/medicine, /scan/prescription, and /scan/lab-report."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import MANDATORY_DISCLAIMER
from app.core.security import encrypt_json, encrypt_text
from app.core.storage import storage_service
from app.db.models import Medicine, User, UserHealthRecord
from app.db.session import get_db
from app.deps import get_current_user_optional
from app.services.interaction_service import check_medicine_interactions
from medibridge_ai.pipeline import MediBridgeAIPipeline

router = APIRouter(prefix="/scan", tags=["AI Scanning & Simplification"])
_pipeline = MediBridgeAIPipeline()

_VALID_LANGUAGES = {"en", "ur", "sd"}


def _validate_lang(lang: str) -> str:
    clean = (lang or "en").lower().strip()
    if clean not in _VALID_LANGUAGES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported language. Choose 'en', 'ur', or 'sd'.",
        )
    return clean


async def _maybe_save_upload(
    file: Optional[UploadFile],
    user: Optional[User],
) -> tuple[Optional[bytes], Optional[str], Optional[str]]:
    if not file:
        return None, None, None
    data = await file.read()
    filename = file.filename or "scan.jpg"
    saved_url: Optional[str] = None
    if user and data:
        upload_meta = storage_service.create_presigned_upload(
            user_id=user.id,
            filename=filename,
            content_type=file.content_type or "image/jpeg",
        )
        if upload_meta["provider"] == "local":
            saved_url = storage_service.save_local_bytes(upload_meta["object_key"], data)
        else:
            saved_url = upload_meta["file_url"]
    return data, filename, saved_url


def _persist_encrypted_record(
    db: Session,
    user: Optional[User],
    record_type: str,
    raw_image_url: Optional[str],
    extracted_payload: dict,
    simplified_payload: dict,
) -> Optional[str]:
    if not user:
        return None
    record = UserHealthRecord(
        user_id=user.id,
        record_type=record_type,
        raw_image_url=encrypt_text(raw_image_url) if raw_image_url else None,
        extracted_json=encrypt_json(extracted_payload),
        simplified_output_json=encrypt_json(simplified_payload),
        is_offline_synced=True,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record.id


@router.post("/medicine")
async def scan_medicine(
    file: Optional[UploadFile] = File(default=None),
    ocr_text: Optional[str] = Form(default=None),
    language: str = Form(default="en"),
    save_record: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    lang = _validate_lang(language)
    image_bytes, filename, saved_url = await _maybe_save_upload(file, current_user)
    catalog = db.query(Medicine).all()

    result = _pipeline.analyze_medicine(
        image_bytes=image_bytes,
        filename=filename,
        ocr_text_override=ocr_text,
        language=lang,
        catalog=catalog,
    )

    record_id = None
    if save_record:
        record_id = _persist_encrypted_record(
            db=db,
            user=current_user,
            record_type="scan",
            raw_image_url=saved_url,
            extracted_payload=result["ocr"],
            simplified_payload={
                "medicine": result["medicine"],
                "simplified_explanation": result["simplified_explanation"],
            },
        )

    return {
        "record_id": record_id,
        **result,
        "disclaimer": MANDATORY_DISCLAIMER,
    }


@router.post("/prescription")
async def scan_prescription(
    file: Optional[UploadFile] = File(default=None),
    ocr_text: Optional[str] = Form(default=None),
    corrected_text: Optional[str] = Form(default=None),
    language: str = Form(default="en"),
    save_record: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """Extract and simplify a printed prescription.

    Supports two-step manual verification:
    1) Upload image -> returns `ocr.raw_text` + initial parsed `items` for user editing.
    2) Resubmit with `corrected_text` -> final parsed schedule + interaction check + saved PHR record.
    """
    lang = _validate_lang(language)
    image_bytes, filename, saved_url = await _maybe_save_upload(file, current_user)
    catalog = db.query(Medicine).all()

    result = _pipeline.analyze_prescription(
        image_bytes=image_bytes,
        filename=filename,
        ocr_text_override=ocr_text,
        corrected_text=corrected_text,
        language=lang,
        catalog=catalog,
    )

    # Cross-check extracted prescription medicines for drug interactions
    med_names = [item["medicine_name"] for item in result["items"]]
    interactions_result = (
        check_medicine_interactions(db, med_names, language=lang)
        if len(med_names) >= 2
        else {"interactions": [], "has_conflicts": False, "summary": ""}
    )

    record_id = None
    if save_record and (corrected_text is not None or ocr_text is not None or image_bytes is not None):
        record_id = _persist_encrypted_record(
            db=db,
            user=current_user,
            record_type="prescription",
            raw_image_url=saved_url,
            extracted_payload=result["ocr"],
            simplified_payload={
                "items": result["items"],
                "interactions": interactions_result["interactions"],
                "tts_script": result["tts_script"],
            },
        )

    return {
        "record_id": record_id,
        **result,
        "interactions": interactions_result["interactions"],
        "has_interactions": interactions_result["has_conflicts"],
        "disclaimer": MANDATORY_DISCLAIMER,
    }


@router.post("/lab-report")
async def scan_lab_report(
    file: Optional[UploadFile] = File(default=None),
    ocr_text: Optional[str] = Form(default=None),
    language: str = Form(default="en"),
    save_record: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    lang = _validate_lang(language)
    image_bytes, filename, saved_url = await _maybe_save_upload(file, current_user)

    result = _pipeline.analyze_lab_report(
        image_bytes=image_bytes,
        filename=filename,
        ocr_text_override=ocr_text,
        language=lang,
    )

    record_id = None
    if save_record:
        record_id = _persist_encrypted_record(
            db=db,
            user=current_user,
            record_type="lab",
            raw_image_url=saved_url,
            extracted_payload=result["ocr"],
            simplified_payload={
                "summary": result["summary"],
                "biomarkers": result["biomarkers"],
                "tts_script": result["tts_script"],
            },
        )

    return {
        "record_id": record_id,
        **result,
        "disclaimer": MANDATORY_DISCLAIMER,
    }
