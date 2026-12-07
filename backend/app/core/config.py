"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SQLITE = f"sqlite:///{(REPO_ROOT / 'medibridge_local.db').as_posix()}"

MANDATORY_DISCLAIMER = (
    "MediBridge AI provides health information for educational purposes only. "
    "It is not a substitute for professional medical advice. "
    "Always consult a qualified doctor or pharmacist."
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(REPO_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_debug: bool = True
    cors_origins: str = "http://localhost:3000,http://localhost:8080,http://10.0.2.2:8000"

    database_url: str = os.getenv("DATABASE_URL", DEFAULT_SQLITE)

    jwt_secret_key: str = "dev-medibridge-jwt-secret-change-in-prod"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7 days
    encryption_key: str = ""

    firebase_project_id: str = ""
    firebase_credentials_path: str = ""

    storage_provider: str = "local"  # local | s3 | cloudinary
    local_upload_dir: str = str(REPO_ROOT / "backend" / "uploads")
    aws_s3_bucket: str = ""
    aws_region: str = "ap-south-1"
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""

    tts_audio_dir: str = str(REPO_ROOT / "backend" / "generated_audio")
    google_places_api_key: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
