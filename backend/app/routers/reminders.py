"""Medicine Reminders CRUD endpoints (Phase 2)."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.models import MedicineReminder, User
from app.db.session import get_db
from app.deps import get_current_user
from app.schemas.schemas import ReminderCreateRequest, ReminderResponse, ReminderUpdateRequest

router = APIRouter(prefix="/reminders", tags=["Medicine Reminders"])


@router.get("", response_model=List[ReminderResponse])
def list_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.user_id == current_user.id)
        .order_by(MedicineReminder.created_at.desc())
        .all()
    )
    return rows


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder = MedicineReminder(
        user_id=current_user.id,
        medicine_name=payload.medicine_name,
        dosage_text=payload.dosage_text,
        schedule_times=payload.schedule_times,
        duration_days=payload.duration_days,
        is_active=True,
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder


@router.patch("/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: str,
    payload: ReminderUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.id == reminder_id, MedicineReminder.user_id == current_user.id)
        .first()
    )
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    if payload.is_active is not None:
        reminder.is_active = payload.is_active
    if payload.schedule_times is not None:
        reminder.schedule_times = payload.schedule_times
    if payload.duration_days is not None:
        reminder.duration_days = payload.duration_days

    db.commit()
    db.refresh(reminder)
    return reminder


@router.delete("/{reminder_id}")
def delete_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.id == reminder_id, MedicineReminder.user_id == current_user.id)
        .first()
    )
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")
    db.delete(reminder)
    db.commit()
    return {"status": "deleted", "reminder_id": reminder_id}
