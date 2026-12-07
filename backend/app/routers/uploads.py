"""Presigned media upload endpoints (S3, Cloudinary, and local fallback)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.storage import storage_service
from app.db.models import User
from app.deps import get_current_user
from app.schemas.schemas import PresignedUploadRequest

router = APIRouter(prefix="/uploads", tags=["Media Uploads"])


@router.post("/presigned")
def generate_presigned_upload(
    payload: PresignedUploadRequest,
    current_user: User = Depends(get_current_user),
):
    return storage_service.create_presigned_upload(
        user_id=current_user.id,
        filename=payload.filename,
        content_type=payload.content_type,
    )


@router.put("/local/{object_key:path}")
async def upload_local_blob(object_key: str, request: Request):
    body = await request.body()
    file_url = storage_service.save_local_bytes(object_key, body)
    return {"status": "uploaded", "file_url": file_url}
