"""Drug interaction checking endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import MANDATORY_DISCLAIMER
from app.db.session import get_db
from app.schemas.schemas import InteractionCheckRequest, InteractionCheckResponse
from app.services.interaction_service import check_medicine_interactions

router = APIRouter(prefix="/interactions", tags=["Drug Interactions"])


@router.post("/check", response_model=InteractionCheckResponse)
def check_interactions(payload: InteractionCheckRequest, db: Session = Depends(get_db)):
    result = check_medicine_interactions(
        db=db,
        medicine_inputs=payload.medicines,
        language=payload.language,
    )
    return InteractionCheckResponse(**result, disclaimer=MANDATORY_DISCLAIMER)
