# MediBridge AI

**"Bridging the gap between you and your health"**

MediBridge AI is a localized healthcare accessibility platform built for Pakistan. It translates complex English medicine labels, printed prescriptions, and lab reports into plain, 5th-grade reading level **English, Urdu (اردو), and Sindhi (سنڌي)** with audio readouts (TTS) and offline-first caching for low-connectivity areas.

> **Mandatory Medical Disclaimer:**  
> *MediBridge AI provides health information for educational purposes only. It is not a substitute for professional medical advice. Always consult a qualified doctor or pharmacist.*

---

## Monorepo Structure

```text
medibridge-ai/
├── mobile/          # Flutter app (Android + iOS with full LTR/RTL support)
├── web/             # React + three.js 3D web client (EN/UR/SD, RTL) — see web/README.md
├── backend/         # FastAPI (Python) REST API + business logic
├── ai-models/       # OCR, NLP prescription/lab parsing, translation, & TTS pipelines
├── database/        # PostgreSQL schemas, migrations, and Pakistani/DRAP medicine seed data
├── docs/            # API specs, architecture notes, and compliance disclaimers
├── .env.example     # Environment variable template
├── docker-compose.yml
└── README.md
```

---

## Prerequisites

- **Docker & Docker Compose** (recommended for PostgreSQL + FastAPI backend)
- **Python 3.11+** (for local backend/AI pipeline execution & seeding)
- **Flutter 3.24+ / Dart 3.5+** (for building and running the Android/iOS mobile app)
- Optional native/API tools:
  - `tesseract-ocr` (with `eng` traineddata) for local OCR
  - Firebase service account JSON (optional; demo/JWT auth works out of the box)
  - Google Translate / Gemini / ElevenLabs / AWS S3 / Cloudinary keys (optional; every pipeline includes clean deterministic offline fallbacks)

---

## Environment Variables

Copy `.env.example` to `.env` and fill in any optional provider credentials:

```bash
cp .env.example .env
```

Key variables:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql+psycopg://medibridge:medibridge@db:5432/medibridge` | SQLAlchemy connection string |
| `JWT_SECRET_KEY` | `change-me-in-production` | HS256 secret for API session tokens |
| `ENCRYPTION_KEY` | *(auto-derived dev key if empty)* | 32-byte URL-safe base64 Fernet key for encrypting PHR fields at rest |
| `FIREBASE_CREDENTIALS_PATH` | *(empty)* | Path to Firebase Admin SDK JSON; if unset, demo/token verification falls back cleanly |
| `STORAGE_PROVIDER` | `local` | `local`, `s3`, or `cloudinary` |
| `OCR_ENGINE` | `auto` | `auto`, `tesseract`, `easyocr`, or `mock` |
| `TRANSLATION_PROVIDER` | `dictionary` | `dictionary`, `google`, or `marian` |
| `LLM_PROVIDER` | `rule_based` | `rule_based`, `gemini`, or `openai` |
| `TTS_PROVIDER` | `gtts` | `gtts`, `elevenlabs`, `pyttsx3`, or `mock` |

---

## Quick Start (Docker Compose)

1. Start PostgreSQL and the FastAPI backend:
   ```bash
   docker compose up --build -d
   ```
2. Seed the PostgreSQL database with 24 common Pakistani DRAP medicines, Urdu/Sindhi translations, and drug interactions:
   ```bash
   docker compose exec backend python /app/database/seed.py
   ```
3. Verify the API is running:
   - Health check: `http://localhost:8000/health`
   - Interactive OpenAPI docs: `http://localhost:8000/docs`

---

## Local Development (Without Docker)

### 1. Python Backend & AI Pipeline

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate

pip install -r backend/requirements.txt
pip install -r ai-models/requirements.txt

# Optional: run against local SQLite for quick evaluation if PostgreSQL isn't running
# set DATABASE_URL=sqlite:///./medibridge_local.db
python database/seed.py

uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```

### 1b. 3D Web Client

```bash
cd web
npm install
npm run dev   # http://localhost:5173 (API must allow this origin in CORS_ORIGINS)
```

Reports: [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) · [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md)

### 2. Run Automated Tests

```bash
pytest backend/tests -v
```

### 3. Flutter Mobile App

```bash
cd mobile
flutter pub get
flutter gen-l10n
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000
```
*(Use `http://127.0.0.1:8000` on iOS Simulator or your LAN IP on a physical device.)*
