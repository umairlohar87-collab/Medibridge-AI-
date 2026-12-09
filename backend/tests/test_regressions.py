"""Regression tests for bugs found during the 2026-12 audit.

Each test pins one defect that was reproduced against the original code.
"""

from __future__ import annotations

import io
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
for p in (BACKEND_DIR, REPO_ROOT / "ai-models", REPO_ROOT / "database"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

# Same isolated DB as test_api.py when run alone (test_api.py sets these first when run together).
os.environ.setdefault("DATABASE_URL", f"sqlite:///{(BACKEND_DIR / 'tests' / 'test_medibridge.db').as_posix()}")
os.environ.setdefault("TTS_PROVIDER", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.main import app  # noqa: E402
from app.services.seed_loader import bootstrap_database  # noqa: E402
from medibridge_ai.lab_parser import parse_lab_report  # noqa: E402
from medibridge_ai.medicine_matcher import match_medicine  # noqa: E402
from medibridge_ai.prescription_parser import parse_prescription  # noqa: E402

bootstrap_database()
client = TestClient(app)


def _png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), (0, 0, 0)).save(buf, format="PNG")
    return buf.getvalue()


def _auth_headers() -> dict:
    token = client.post("/auth/guest", json={}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def real_ocr_mode(monkeypatch):
    """Production default: OCR_ENGINE=auto with no OCR engine able to read the image."""
    monkeypatch.setenv("OCR_ENGINE", "auto")


# --- Bug 1: unreadable photos produced a fabricated "Panadol" result --------------------------

def test_unreadable_photo_never_invents_a_medicine(real_ocr_mode):
    headers = _auth_headers()
    r = client.post(
        "/scan/medicine",
        headers=headers,
        files={"file": ("photo.png", _png(), "image/png")},
        data={"language": "en"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["needs_manual_input"] is True
    assert body["notice"]
    assert body["ocr"]["engine_used"] == "unavailable"
    assert body["medicine"]["matched"] is False
    assert "Panadol" not in body["medicine"]["brand_name"]
    # Nothing useful was read, so nothing is saved to the health record.
    assert body["record_id"] is None
    assert client.get("/records", headers=headers).json() == []


def test_unreadable_prescription_and_lab_photo_return_no_items(real_ocr_mode):
    rx = client.post("/scan/prescription", files={"file": ("rx.png", _png(), "image/png")}).json()
    assert rx["needs_manual_input"] is True and rx["items"] == []
    lab = client.post("/scan/lab-report", files={"file": ("lab.png", _png(), "image/png")}).json()
    assert lab["needs_manual_input"] is True and lab["biomarkers"] == []


@pytest.mark.parametrize("path", ["/scan/medicine", "/scan/prescription", "/scan/lab-report"])
def test_scan_without_any_input_is_rejected(path):
    r = client.post(path, data={"language": "en"})
    assert r.status_code == 422


def test_demo_mode_is_flagged(monkeypatch):
    monkeypatch.setenv("OCR_ENGINE", "mock")
    body = client.post("/scan/medicine", files={"file": ("p.png", _png(), "image/png")}).json()
    assert body["is_demo_sample"] is True


# --- Bug 2: unknown medicines were matched to a different drug via a shared strength ---------

def test_unknown_medicine_is_not_misidentified():
    m = match_medicine("Zorbex 20mg\nEXP 05/2031")
    assert m.matched is False  # used to return "Risek 20mg" (omeprazole)


@pytest.mark.parametrize("query,brand", [("panadl", "Panadol 500mg"), ("brufin 400", "Brufen 400mg"), ("augmentn", "Augmentin 625mg")])
def test_typos_still_match(query, brand):
    m = match_medicine(query)
    assert m.matched and m.brand_name == brand


def test_search_drops_nonsense_results():
    assert client.get("/medicines/search", params={"q": "xyzqq"}).json()["count"] == 0


# --- Bug 3: lab parser read "Glycated Hemoglobin (HbA1c): 7.2" as Hemoglobin = 1.0 -----------

def test_hba1c_is_not_parsed_as_hemoglobin():
    res = parse_lab_report("Glycated Hemoglobin (HbA1c): 7.2 %\nHemoglobin: 13.0 g/dL")
    got = {b.test_name: (b.value, b.status) for b in res.biomarkers}
    assert got["HbA1c (3-Month Sugar Average)"] == (7.2, "high")
    assert got["Hemoglobin (Hb)"] == (13.0, "normal")


# --- Bug 4: "ac" substring marked Augmentin (Clavulanic *Ac*id) / Cac-1000 as "before meal" --

def test_meal_instruction_not_triggered_by_substring():
    items = parse_prescription("1. Tab Cac-1000 Plus 1+0+0 x 10 days\n2. Cap Risek 20mg OD a.c. x 14 days").items
    assert items[0].meal_instruction == "after meal"
    assert items[1].meal_instruction == "before meal"


def test_plain_language_frequency_is_recognised():
    items = parse_prescription("Panadol twice a day for 3 days").items
    assert len(items) == 1 and items[0].frequency_per_day == 2 and items[0].duration_days == 3


# --- Bug 5: reminders accepted invalid times like "99:99" ------------------------------------

def test_reminder_rejects_invalid_times():
    r = client.post(
        "/reminders",
        headers=_auth_headers(),
        json={"medicine_name": "X", "dosage_text": "1", "schedule_times": ["99:99", "abc"]},
    )
    assert r.status_code == 422


# --- Bug 6: anyone could PUT files into any user's upload folder without logging in ----------

def test_local_upload_requires_owner():
    assert client.put("/uploads/local/users/someone/x.jpg", content=b"data").status_code == 401
    headers = _auth_headers()
    assert client.put("/uploads/local/users/someone-else/x.jpg", headers=headers, content=b"data").status_code == 403
    meta = client.post("/uploads/presigned", headers=headers, json={"filename": "a.jpg"}).json()
    ok = client.put(meta["upload_url"], headers=headers, content=b"jpegbytes")
    assert ok.status_code == 200
