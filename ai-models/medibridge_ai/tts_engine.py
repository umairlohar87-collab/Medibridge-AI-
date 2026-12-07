"""Text-to-Speech (TTS) Engine supporting ElevenLabs, gTTS, and offline WAV fallback."""

from __future__ import annotations

import base64
import hashlib
import io
import math
import os
import struct
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import httpx


@dataclass
class TTSResult:
    filename: str
    file_path: str
    mime_type: str
    audio_base64: str
    provider: str
    duration_ms: int


def _generate_fallback_wav(text: str) -> tuple[bytes, int]:
    """Generate a valid, playable PCM WAV audio buffer offline when cloud TTS is unavailable."""
    sample_rate = 16000
    # Short pleasant confirmation chime proportional to text length (capped 0.8s..2.2s)
    duration_sec = min(2.2, max(0.8, len(text) * 0.015))
    num_samples = int(sample_rate * duration_sec)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(num_samples):
            t = i / sample_rate
            freq = 440.0 if t < duration_sec * 0.45 else 554.37
            envelope = math.sin(math.pi * min(1.0, t / 0.05)) * (1.0 - (i / num_samples) * 0.4)
            sample = int(8000 * envelope * math.sin(2 * math.pi * freq * t))
            frames.extend(struct.pack("<h", max(-32767, min(32767, sample))))
        wf.writeframes(bytes(frames))
    return buf.getvalue(), int(duration_sec * 1000)


def _try_elevenlabs(text: str, api_key: str, voice_id: str) -> Optional[bytes]:
    try:
        resp = httpx.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
            headers={
                "xi-api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "audio/mpeg",
            },
            json={
                "text": text,
                "model_id": "eleven_multilingual_v2",
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.75},
            },
            timeout=15.0,
        )
        if resp.status_code == 200 and resp.content:
            return resp.content
    except Exception:
        return None
    return None


def _try_gtts(text: str, language: str) -> Optional[bytes]:
    # gTTS supports 'en' and 'ur' natively; for Sindhi ('sd'), Urdu script phonetics ('ur') works well in gTTS
    gtts_lang = "ur" if language in ("ur", "sd") else "en"
    try:
        from gtts import gTTS  # type: ignore

        buf = io.BytesIO()
        tts = gTTS(text=text, lang=gtts_lang, slow=False)
        tts.write_to_fp(buf)
        data = buf.getvalue()
        return data if data else None
    except Exception:
        return None


def synthesize_speech(
    text: str,
    language: str = "en",
    output_dir: Optional[str] = None,
) -> TTSResult:
    """Synthesize speech for English, Urdu, or Sindhi and persist audio file."""
    clean_text = (text or "MediBridge AI audio readout").strip()
    out_path = Path(output_dir or os.getenv("TTS_AUDIO_DIR", "./backend/generated_audio"))
    out_path.mkdir(parents=True, exist_ok=True)

    provider_pref = os.getenv("TTS_PROVIDER", "gtts").lower()
    digest = hashlib.sha256(f"{language}:{clean_text}:{provider_pref}".encode("utf-8")).hexdigest()[:16]

    audio_bytes: Optional[bytes] = None
    ext = "mp3"
    mime = "audio/mpeg"
    used_provider = "mock_wav"
    duration_ms = max(900, min(15000, len(clean_text) * 65))

    eleven_key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    voice_id = os.getenv("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM").strip()

    if provider_pref == "elevenlabs" and eleven_key:
        audio_bytes = _try_elevenlabs(clean_text, eleven_key, voice_id)
        if audio_bytes:
            used_provider = "elevenlabs"

    if audio_bytes is None and provider_pref in ("gtts", "elevenlabs"):
        audio_bytes = _try_gtts(clean_text, language)
        if audio_bytes:
            used_provider = "gtts"

    if audio_bytes is None:
        audio_bytes, duration_ms = _generate_fallback_wav(clean_text)
        ext = "wav"
        mime = "audio/wav"
        used_provider = "offline_wav_fallback"

    filename = f"tts_{language}_{digest}.{ext}"
    file_target = out_path / filename
    file_target.write_bytes(audio_bytes)

    return TTSResult(
        filename=filename,
        file_path=str(file_target),
        mime_type=mime,
        audio_base64=base64.b64encode(audio_bytes).decode("ascii"),
        provider=used_provider,
        duration_ms=duration_ms,
    )
