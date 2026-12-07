# MediBridge AI — System Architecture

## 1. High-Level Overview

MediBridge AI uses a four-tier architecture tailored for low-connectivity, multilingual healthcare accessibility in Pakistan:

```text
+-----------------------------------------------------------------------+
|                       Flutter Mobile App (mobile/)                    |
|  - Riverpod State Management + Material 3 (EN LTR / UR RTL / SD RTL)  |
|  - Hive Local Offline Cache (Medicines, Scans, Audio, PHR)            |
|  - Camera / Gallery Capture + Local Reminders + Emergency Dialer      |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / REST (JWT + Firebase Auth)
                                    v
+-----------------------------------------------------------------------+
|                      FastAPI Backend (backend/)                       |
|  - Auth & User-Scoped Authorization + Fernet PHR Field Encryption     |
|  - Presigned S3 / Cloudinary / Local Media Upload & Purge             |
|  - Endpoints: /scan/*, /medicines/*, /interactions/*, /records/*,     |
|    /tts, /reminders, /ecosystem/*                                     |
+-----------------+---------------------------------+-------------------+
                  |                                 |
                  v                                 v
+-----------------------------------+   +-------------------------------+
|    AI / ML Pipeline (ai-models/)  |   |   PostgreSQL (database/)      |
|  - OCR: EasyOCR / Tesseract /     |   |  - users                      |
|    ML Kit text + Mock Fallback    |   |  - medicines (DRAP catalog)   |
|  - Fuzzy Brand-to-Generic Matcher |   |  - medicine_translations      |
|  - Prescription & Lab NLP Parser  |   |  - drug_interactions          |
|  - Simplifier + EN/UR/SD Transl.  |   |  - user_health_records (Enc.) |
|  - TTS: gTTS / ElevenLabs / WAV   |   |  - medicine_reminders         |
+-----------------------------------+   +-------------------------------+
```

## 2. Offline-First & Low-Connectivity Strategy

1. **On-Device Seed Snapshot**: The Flutter app bundles and caches the top Pakistani DRAP medicine explanations in Hive so users can search and view core medicine info even without cellular data.
2. **Saved Records & Audio Caching**: Every scan result (JSON + synthesized audio clip) is cached in Hive (`is_offline_synced` tracked against PostgreSQL).
3. **Resilient AI Fallbacks**: Every module in `ai-models/` implements a primary cloud/model engine plus a deterministic offline fallback so the platform functions reliably during API outages or local development.

## 3. Localization & Typography (LTR & RTL)

- **English (`en`)**: `TextDirection.ltr`
- **Urdu (`ur`)**: `TextDirection.rtl` with Nastaliq/Arabic script font pairing (`NotoNastaliqUrdu` / system Nastaliq) and mirrored directional layouts (`EdgeInsetsDirectional`).
- **Sindhi (`sd`)**: `TextDirection.rtl` with Arabic-Sindhi script support (`NotoNaskhArabic` / `MB Lateefi` fallback) and custom `SindhiMaterialLocalizations` delegate so Material widgets render cleanly in `sd` locale.

## 4. Security & Privacy Model

- **Authentication**: Firebase ID tokens are exchanged/verified into scoped JWT sessions.
- **Encryption at Rest**: `user_health_records.extracted_json`, `user_health_records.simplified_output_json`, and `raw_image_url` are encrypted using AES-128-CBC + HMAC-SHA256 (`cryptography.fernet`) before database insertion.
- **Right to Erasure**: `DELETE /auth/me/data` and `DELETE /records/{id}` purge database rows AND delete associated files from AWS S3, Cloudinary, or local storage.
