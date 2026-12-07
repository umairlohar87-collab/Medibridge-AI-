"""Text-to-Speech (TTS) audio generation and streaming endpoints."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.core.config import get_settings
from app.schemas.schemas import TTSRequest, TTSResponse
from medibridge_ai.pipeline import MediBridgeAIPipeline

router = APIRouter(prefix="/tts", tags=["Voice Assistant (TTS)"])
_pipeline = MediBridgeAIPipeline()


@router.post("", response_model=TTSResponse)
def generate_tts_audio(payload: TTSRequest):
    settings = get_settings()
    result = _pipeline.generate_tts(
        text=payload.text,
        language=payload.language,
        output_dir=settings.tts_audio_dir,
    )
    return TTSResponse(
        filename=result["filename"],
        audio_url=f"/tts/audio/{result['filename']}",
        mime_type=result["mime_type"],
        audio_base64=result["audio_base64"],
        provider=result["provider"],
        duration_ms=result["duration_ms"],
    )


@router.get("/audio/{filename}")
def stream_tts_audio(filename: str):
    settings = get_settings()
    safe_name = Path(filename).name
    target = Path(settings.tts_audio_dir) / safe_name
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audio file not found.")
    media_type = "audio/wav" if safe_name.endswith(".wav") else "audio/mpeg"
    return FileResponse(path=target, media_type=media_type, filename=safe_name)
