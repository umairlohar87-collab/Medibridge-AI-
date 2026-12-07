# MediBridge AI — REST API Specification

Base URL: `http://localhost:8000` (interactive OpenAPI at `/docs`).

All medical analysis responses include the mandatory `disclaimer` field.

## Authentication

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/firebase` | Public | Verify Firebase ID token (or demo UID) and return JWT + user profile |
| `POST` | `/auth/guest` | Public | Create/resume an anonymous local session for onboarding |
| `GET` | `/auth/me` | Bearer | Get current user profile & preferred language (`en`, `ur`, `sd`) |
| `PATCH` | `/auth/me` | Bearer | Update `preferred_language` |
| `DELETE` | `/auth/me/data` | Bearer | **Delete My Data**: purge all user records, reminders, contacts, and uploaded images |

## Scanning & AI Analysis

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/scan/medicine` | Optional | Multipart image (`file`) and/or `ocr_text`, `language`. Runs OCR -> expiry check -> fuzzy DRAP match -> simplified explanation. |
| `POST` | `/scan/prescription` | Optional | Multipart image and/or `ocr_text` / `corrected_text`, `language`, `confirm`. Returns extracted raw text for correction UI or final structured schedule + drug interaction warnings. |
| `POST` | `/scan/lab-report` | Optional | Multipart image/PDF and/or `ocr_text`, `language`. Extracts lab biomarkers, compares normal ranges, explains high/low flags simply. |

## Medicines & Drug Interactions

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/medicines/search?q=&lang=` | Public | Fuzzy + keyword search across Pakistani DRAP brands and generic names |
| `GET` | `/medicines/{id}?lang=` | Public | Detailed localized explanation for a specific medicine |
| `POST` | `/interactions/check` | Public | Check list of medicine names/generics (`{"medicines": [...], "language": "ur"}`) for mild/moderate/severe interactions |

## Personal Health Records (Encrypted PHR)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/records?record_type=&limit=&offset=` | Bearer | List user-scoped decrypted health records |
| `POST` | `/records/sync` | Bearer | Mark records as offline-synced or upload offline-created records |
| `DELETE` | `/records/{record_id}` | Bearer | Delete a single record and its stored media |

## Text-to-Speech (TTS)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/tts` | Public | Synthesize audio (`text`, `language`: `en`\|`ur`\|`sd`). Returns `audio_url`, `audio_base64`, `mime_type`. |
| `GET` | `/tts/audio/{filename}` | Public | Stream generated audio file |

## Reminders, Media Uploads & Ecosystem

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/reminders` | Bearer | List user medicine reminders |
| `POST` | `/reminders` | Bearer | Create a medicine reminder schedule |
| `PATCH` | `/reminders/{id}` | Bearer | Toggle active state or update schedule |
| `DELETE` | `/reminders/{id}` | Bearer | Delete a reminder |
| `POST` | `/uploads/presigned` | Bearer | Generate S3/Cloudinary/local presigned upload URL |
| `GET` | `/ecosystem/nearby?lat=&lng=&type=&radius_m=` | Public | Nearby hospitals, doctors, and pharmacies |
| `GET` | `/ecosystem/emergency?lang=` | Optional | Pakistani emergency hotlines (Rescue 1122, Edhi 115, Chhipa 1020) + personal contacts |
| `POST` | `/ecosystem/emergency/contacts` | Bearer | Save a personal emergency contact |
| `DELETE` | `/ecosystem/emergency/contacts/{id}` | Bearer | Remove a personal emergency contact |
