"""End-to-end API tests for MediBridge AI backend & AI pipelines."""

from __future__ import annotations

import io
import os
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

# Configure isolated test SQLite DB and offline TTS before importing app
TEST_DB_PATH = Path(__file__).resolve().parent / "test_medibridge.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["TTS_PROVIDER"] = "mock"
os.environ["OCR_ENGINE"] = "mock"

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
for p in (BACKEND_DIR, REPO_ROOT / "ai-models", REPO_ROOT / "database"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from app.core.config import MANDATORY_DISCLAIMER  # noqa: E402
from app.db.models import UserHealthRecord  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_loader import bootstrap_database  # noqa: E402


bootstrap_database()
client = TestClient(app)


def _make_dummy_png_bytes() -> bytes:
    img = Image.new("RGB", (120, 60), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_seeded_medicines():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["disclaimer"] == MANDATORY_DISCLAIMER

    search = client.get("/medicines/search", params={"q": "Panadol", "lang": "ur"})
    assert search.status_code == 200
    data = search.json()
    assert data["count"] >= 1
    top = data["results"][0]
    assert top["brand_name"] == "Panadol 500mg"
    assert top["generic_name"] == "Paracetamol"
    assert "بخار" in top["simplified_explanation"]["uses"]


def test_sindhi_medicine_lookup_and_expiry_scan():
    r = client.post(
        "/scan/medicine",
        data={
            "ocr_text": "Augmentin 625mg\nGSK Pakistan\nEXP: 01/2020",
            "language": "sd",
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["medicine"]["brand_name"] == "Augmentin 625mg"
    assert body["ocr"]["expiry"]["status"] == "expired"
    assert body["simplified_explanation"]["language"] == "sd"
    assert body["disclaimer"] == MANDATORY_DISCLAIMER


def test_prescription_manual_correction_and_interactions():
    r = client.post(
        "/scan/prescription",
        data={
            "corrected_text": (
                "1. Tab Brufen 400mg 1+0+1 x 5 days after meal\n"
                "2. Tab Ponstan Forte 500mg 1+1+1 x 3 days\n"
            ),
            "language": "ur",
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 2
    assert body["has_interactions"] is True
    assert body["interactions"][0]["severity"] == "severe"


def test_lab_report_explainer():
    r = client.post(
        "/scan/lab-report",
        data={
            "ocr_text": (
                "Hemoglobin: 9.5 g/dL\n"
                "Fasting Blood Glucose: 170 mg/dL\n"
                "Platelets: 240000 /uL\n"
            ),
            "language": "en",
        },
    )
    assert r.status_code == 200
    body = r.json()
    statuses = {b["test_name"]: b["status"] for b in body["biomarkers"]}
    assert statuses["Hemoglobin (Hb)"] == "low"
    assert statuses["Fasting Blood Sugar"] == "high"
    assert statuses["Platelets"] == "normal"


def test_interaction_checker_endpoint():
    r = client.post(
        "/interactions/check",
        json={"medicines": ["Ciproxin 500mg", "Cac-1000 Plus"], "language": "en"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["has_conflicts"] is True
    assert body["interactions"][0]["severity"] == "moderate"


def test_tts_generation_and_streaming():
    r = client.post(
        "/tts",
        json={"text": "بخار اور درد کے لیے پیناڈول لیں۔", "language": "ur"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["audio_base64"]
    audio_resp = client.get(body["audio_url"])
    assert audio_resp.status_code == 200
    assert len(audio_resp.content) > 100


def test_auth_encrypted_phr_reminders_and_delete_my_data():
    auth_resp = client.post("/auth/firebase", json={"id_token": "demo:karachi_user_1", "preferred_language": "ur"})
    assert auth_resp.status_code == 200
    token = auth_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload an image scan while authenticated
    png_bytes = _make_dummy_png_bytes()
    scan_resp = client.post(
        "/scan/medicine",
        headers=headers,
        files={"file": ("panadol.png", png_bytes, "image/png")},
        data={"language": "ur"},
    )
    assert scan_resp.status_code == 200
    record_id = scan_resp.json()["record_id"]
    assert record_id is not None

    # Verify DB row is encrypted at rest
    with SessionLocal() as db:
        raw_row = db.get(UserHealthRecord, record_id)
        assert raw_row is not None
        assert "Panadol" not in raw_row.simplified_output_json

    # Verify API decrypts for owning user
    rec_resp = client.get("/records", headers=headers)
    assert rec_resp.status_code == 200
    assert len(rec_resp.json()) == 1
    assert rec_resp.json()[0]["simplified_output"]["medicine"]["brand_name"] == "Panadol 500mg"

    # Reminders CRUD
    rem_resp = client.post(
        "/reminders",
        headers=headers,
        json={"medicine_name": "Panadol 500mg", "dosage_text": "1 tablet", "schedule_times": ["08:00", "20:00"], "duration_days": 3},
    )
    assert rem_resp.status_code == 201
    assert len(client.get("/reminders", headers=headers).json()) == 1

    # Emergency contact CRUD
    ec_resp = client.post(
        "/ecosystem/emergency/contacts",
        headers=headers,
        json={"name": "Dr. Tariq", "relation": "Family Doctor", "phone_number": "+923001234567"},
    )
    assert ec_resp.status_code == 201

    # Delete My Data purges everything
    purge = client.delete("/auth/me/data", headers=headers)
    assert purge.status_code == 200
    assert purge.json()["deleted_records"] == 1
    assert purge.json()["deleted_reminders"] == 1
    assert purge.json()["deleted_contacts"] == 1
    assert client.get("/records", headers=headers).json() == []


def test_ecosystem_nearby_and_emergency():
    nearby = client.get("/ecosystem/nearby", params={"lat": 24.8607, "lng": 67.0011, "type": "hospital"})
    assert nearby.status_code == 200
    assert len(nearby.json()["results"]) >= 1

    em = client.get("/ecosystem/emergency", params={"lang": "ur"})
    assert em.status_code == 200
    phones = {h["phone"] for h in em.json()["hotlines"]}
    assert {"1122", "115", "1020"}.issubset(phones)
