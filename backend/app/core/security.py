"""JWT auth, Firebase token verification, and Fernet encryption for PHR at rest."""

from __future__ import annotations

import base64
import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from cryptography.fernet import Fernet, InvalidToken
from jose import JWTError, jwt

from app.core.config import get_settings

_firebase_initialized = False


def _get_fernet() -> Fernet:
    settings = get_settings()
    raw_key = settings.encryption_key.strip()
    if raw_key:
        return Fernet(raw_key.encode("utf-8"))
    # Derive a deterministic 32-byte Fernet key from jwt_secret_key in dev mode
    digest = hashlib.sha256(settings.jwt_secret_key.encode("utf-8")).digest()
    derived = base64.urlsafe_b64encode(digest)
    return Fernet(derived)


def encrypt_text(plaintext: Optional[str]) -> Optional[str]:
    if plaintext is None:
        return None
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_text(ciphertext: Optional[str]) -> Optional[str]:
    if ciphertext is None:
        return None
    try:
        return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        # Fallback if legacy unencrypted test record exists
        return ciphertext


def encrypt_json(payload: Dict[str, Any]) -> str:
    return encrypt_text(json.dumps(payload, ensure_ascii=False)) or ""


def decrypt_json(ciphertext: str) -> Dict[str, Any]:
    raw = decrypt_text(ciphertext) or "{}"
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"raw": raw}


def create_access_token(user_id: str, firebase_uid: str) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": user_id,
        "firebase_uid": firebase_uid,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError:
        return None


def verify_firebase_id_token(id_token: str) -> str:
    """Verify Firebase ID token via Admin SDK if configured; otherwise deterministic dev fallback."""
    global _firebase_initialized
    settings = get_settings()

    if settings.firebase_credentials_path:
        try:
            import firebase_admin  # type: ignore
            from firebase_admin import auth, credentials  # type: ignore

            if not _firebase_initialized:
                cred = credentials.Certificate(settings.firebase_credentials_path)
                firebase_admin.initialize_app(cred)
                _firebase_initialized = True
            decoded = auth.verify_id_token(id_token)
            return decoded["uid"]
        except Exception as exc:
            raise ValueError(f"Invalid Firebase ID token: {exc}") from exc

    # Clean development / offline fallback: derive stable UID from provided token
    token_clean = (id_token or "").strip()
    if token_clean.startswith("demo:"):
        return token_clean
    digest = hashlib.sha256(token_clean.encode("utf-8")).hexdigest()[:24]
    return f"fb_dev_{digest}"
