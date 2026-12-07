"""MediBridge AI — FastAPI Application Entrypoint."""

from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Ensure ai-models/ and database/ are importable in local non-editable setups
_REPO_ROOT = Path(__file__).resolve().parents[2]
for extra in (_REPO_ROOT / "ai-models", _REPO_ROOT / "database"):
    if str(extra) not in sys.path:
        sys.path.insert(0, str(extra))

from app.core.config import MANDATORY_DISCLAIMER, get_settings  # noqa: E402
from app.routers import (  # noqa: E402
    auth,
    ecosystem,
    interactions,
    medicines,
    records,
    reminders,
    scan,
    tts,
    uploads,
)
from app.services.seed_loader import bootstrap_database  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    bootstrap_database()
    yield


settings = get_settings()

app = FastAPI(
    title="MediBridge AI API",
    description="Localized healthcare accessibility API for Pakistan (English, Urdu, Sindhi).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(scan.router)
app.include_router(medicines.router)
app.include_router(interactions.router)
app.include_router(records.router)
app.include_router(tts.router)
app.include_router(reminders.router)
app.include_router(ecosystem.router)
app.include_router(uploads.router)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "medibridge-ai-backend",
        "disclaimer": MANDATORY_DISCLAIMER,
    }
