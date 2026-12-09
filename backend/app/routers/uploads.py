"""Presigned media upload endpoints (S3, Cloudinary, and local fallback)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status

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
async def upload_local_blob(
    object_key: str,
    request: Request,
    current_user: User = Depends(get_current_user),
):
    # Only the owner may write, and only inside their own users/<id>/ folder
    # (previously unauthenticated: anyone could overwrite any user's files).
    if not object_key.lstrip("/").startswith(f"users/{current_user.id}/"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only upload to your own folder.")
    body = await request.body()
    if not body:
        raise HTTPException(status_code=422, detail="Empty upload.")
    if len(body) > 15 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File is larger than 15 MB.")
    file_url = storage_service.save_local_bytes(object_key, body)
    return {"status": "uploaded", "file_url": file_url}
