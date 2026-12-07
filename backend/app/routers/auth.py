"""Authentication, user profile, language preferences, and 'Delete My Data' erasure."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    decrypt_text,
    verify_firebase_id_token,
)
from app.core.storage import storage_service
from app.db.models import EmergencyContact, MedicineReminder, User, UserHealthRecord
from app.db.session import get_db
from app.deps import get_current_user
from app.schemas.schemas import (
    AuthTokenResponse,
    FirebaseAuthRequest,
    GuestAuthRequest,
    UpdateUserRequest,
    UserProfileResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication & Privacy"])


@router.post("/firebase", response_model=AuthTokenResponse)
def login_with_firebase(payload: FirebaseAuthRequest, db: Session = Depends(get_db)):
    try:
        firebase_uid = verify_firebase_id_token(payload.id_token)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc

    user = db.query(User).filter(User.firebase_uid == firebase_uid).first()
    if not user:
        user = User(
            firebase_uid=firebase_uid,
            preferred_language=payload.preferred_language,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(user_id=user.id, firebase_uid=user.firebase_uid)
    return AuthTokenResponse(
        access_token=token,
        user=UserProfileResponse(
            id=user.id,
            firebase_uid=user.firebase_uid,
            preferred_language=user.preferred_language,  # type: ignore[arg-type]
            created_at=user.created_at,
        ),
    )


@router.post("/guest", response_model=AuthTokenResponse)
def create_guest_session(payload: GuestAuthRequest, db: Session = Depends(get_db)):
    guest_uid = f"guest_{payload.device_id}" if payload.device_id else f"guest_{uuid.uuid4().hex[:16]}"
    user = db.query(User).filter(User.firebase_uid == guest_uid).first()
    if not user:
        user = User(firebase_uid=guest_uid, preferred_language=payload.preferred_language)
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        user.preferred_language = payload.preferred_language
        db.commit()
        db.refresh(user)

    token = create_access_token(user_id=user.id, firebase_uid=user.firebase_uid)
    return AuthTokenResponse(
        access_token=token,
        user=UserProfileResponse(
            id=user.id,
            firebase_uid=user.firebase_uid,
            preferred_language=user.preferred_language,  # type: ignore[arg-type]
            created_at=user.created_at,
        ),
    )


@router.get("/me", response_model=UserProfileResponse)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return UserProfileResponse(
        id=current_user.id,
        firebase_uid=current_user.firebase_uid,
        preferred_language=current_user.preferred_language,  # type: ignore[arg-type]
        created_at=current_user.created_at,
    )


@router.patch("/me", response_model=UserProfileResponse)
def update_my_profile(
    payload: UpdateUserRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.preferred_language = payload.preferred_language
    db.commit()
    db.refresh(current_user)
    return UserProfileResponse(
        id=current_user.id,
        firebase_uid=current_user.firebase_uid,
        preferred_language=current_user.preferred_language,  # type: ignore[arg-type]
        created_at=current_user.created_at,
    )


@router.delete("/me/data")
def delete_my_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently purge all health records, uploaded images, reminders, and contacts."""
    records = (
        db.query(UserHealthRecord)
        .filter(UserHealthRecord.user_id == current_user.id)
        .all()
    )
    deleted_images = 0
    for rec in records:
        raw_url = decrypt_text(rec.raw_image_url)
        if raw_url and storage_service.delete_object(raw_url):
            deleted_images += 1
        db.delete(rec)

    deleted_reminders = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    deleted_contacts = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()

    return {
        "status": "purged",
        "deleted_records": len(records),
        "deleted_images": deleted_images,
        "deleted_reminders": deleted_reminders,
        "deleted_contacts": deleted_contacts,
    }
