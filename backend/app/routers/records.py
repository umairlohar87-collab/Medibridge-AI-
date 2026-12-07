"""Encrypted Personal Health Records (PHR) timeline & sync endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import decrypt_json, decrypt_text
from app.core.storage import storage_service
from app.db.models import User, UserHealthRecord
from app.db.session import get_db
from app.deps import get_current_user
from app.schemas.schemas import HealthRecordResponse, RecordSyncRequest

router = APIRouter(prefix="/records", tags=["Personal Health Records (PHR)"])


def _decrypt_record(rec: UserHealthRecord) -> HealthRecordResponse:
    return HealthRecordResponse(
        id=rec.id,
        record_type=rec.record_type,  # type: ignore[arg-type]
        raw_image_url=decrypt_text(rec.raw_image_url),
        extracted=decrypt_json(rec.extracted_json),
        simplified_output=decrypt_json(rec.simplified_output_json),
        is_offline_synced=rec.is_offline_synced,
        created_at=rec.created_at,
    )


@router.get("", response_model=List[HealthRecordResponse])
def list_health_records(
    record_type: Optional[str] = Query(default=None, pattern="^(scan|prescription|lab)$"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(UserHealthRecord).filter(UserHealthRecord.user_id == current_user.id)
    if record_type:
        query = query.filter(UserHealthRecord.record_type == record_type)
    rows = query.order_by(UserHealthRecord.created_at.desc()).offset(offset).limit(limit).all()
    return [_decrypt_record(row) for row in rows]


@router.post("/sync")
def mark_records_offline_synced(
    payload: RecordSyncRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(UserHealthRecord).filter(UserHealthRecord.user_id == current_user.id)
    if payload.record_ids:
        query = query.filter(UserHealthRecord.id.in_(payload.record_ids))
    updated = query.update({UserHealthRecord.is_offline_synced: True}, synchronize_session=False)
    db.commit()
    return {"synced_count": updated}


@router.delete("/{record_id}")
def delete_health_record(
    record_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(UserHealthRecord)
        .filter(UserHealthRecord.id == record_id, UserHealthRecord.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Health record not found.")

    raw_url = decrypt_text(rec.raw_image_url)
    if raw_url:
        storage_service.delete_object(raw_url)
    db.delete(rec)
    db.commit()
    return {"status": "deleted", "record_id": record_id}
