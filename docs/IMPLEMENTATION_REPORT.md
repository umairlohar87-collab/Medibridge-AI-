# MediBridge AI — Redesign & Implementation Report

The project was **not recreated**. The FastAPI backend, the AI pipeline and the Flutter app keep their architecture. Bugs were fixed in place, and a new web client (`web/`) was added as the premium 3D front end. It talks only to the existing API, through the same endpoints the Flutter app uses.

Testing details: [TESTING_REPORT.md](TESTING_REPORT.md).

## 1. What was built

### Web client — `web/`

| Layer | Technology |
|---|---|
| App | React 19, TypeScript 5.9, Vite 8, React Router 7 (lazy-loaded routes) |
| 3D | three.js 0.187, @react-three/fiber 9, @react-three/drei 10 |
| Motion | Framer Motion 12 (page transitions, staggered cards, tilt, skeletons) |
| Icons / fonts | lucide-react; self-hosted Plus Jakarta Sans, Noto Nastaliq Urdu, Noto Naskh Arabic |
| Tests | Vitest + jsdom |

Design: dark glassmorphism "command centre" with an aurora background, gradient accents and frosted panels.
- **Motion:** 3D tilt and glare on cards, animated counters, skeleton loaders, and a scan beam over the capture frame.
- **Navigation:** a sidebar on desktop, a drawer plus bottom tab bar on mobile.

| Screen | Real logic behind it |
|---|---|
| **Dashboard** | Interactive 3D hero (AI core, clickable capsules, DNA helix, particles; pauses when offscreen). Live stats from the API: active reminders, today's doses, saved records, catalog size. Shows the next dose and recent activity. |
| **Medicine scanner** | Upload, drag-and-drop or live camera (`getUserMedia`), or typed label text, sent to `/scan/medicine`. Shows the DRAP match with confidence, an expiry ring, and the explanation in EN/UR/SD with Listen (TTS). Has Set reminder, and an honest notice when OCR can't read the photo. |
| **Prescription reader** | 3 steps: capture → **editable OCR text** → plain guide. Shows morning/afternoon/night slots, meal timing, duration and an interaction warning. "Add all as reminders" skips duplicates. |
| **Lab analyzer** | Calls `/scan/lab-report`. Results show as a donut summary plus a card per biomarker, with a range bar and low/normal/high flag. Labelled "not a diagnosis". |
| **Interaction checker** | Catalog autocomplete leads to `/interactions/check`. A data-driven **3D molecule graph** shows severity bonds; each finding has a severity badge and meter. Unknown medicines are flagged "Not found in catalog". |
| **Reminders** | A 7-day strip with dose counts and a timeline for the selected day. Supports create, pause and delete. Browser notifications fire while the tab is open, which the screen states. |
| **Health records** | Encrypted PHR list with type filters and delete. **Delete My Data** requires typing DELETE and reports exactly what was removed. |
| **Nearby care** | Uses the device location or a Karachi default. A radar plot uses real bearings and distances, alongside a list with call and directions buttons. A **source badge** distinguishes live OSM from the curated directory, so it never claims live data it doesn't have. |
| **Emergency hub** | Rescue 1122, Edhi 115, Chhipa 1020 and Sehat Tahaffuz 1166 as `tel:` links. Works offline from a built-in fallback, and supports personal emergency contacts. |
| **Settings** | Language, API status, Delete My Data. |

Across the app:
- **Languages:** English, Urdu and Sindhi. Urdu and Sindhi switch the whole layout to RTL, and the choice is remembered.
- **Accessibility:** semantic landmarks, visible focus, keyboard-reachable controls, and focus moved to the page heading on navigation.
- **Motion and contrast:** `prefers-reduced-motion` stills the 3D scenes and animations, and `forced-colors` is supported.
- **Responsive breakpoints:** 1280, 1100, 1024, 720 and 380 px.
- **Fallbacks:** if WebGL is missing or fails, a static illustration is shown.
- **Performance:** three.js loads in a separate lazy chunk. The first load is about 140 KB gzipped without it.
- **Safety:** a medical disclaimer appears on every AI screen, and results are never called a diagnosis.

### Backend / AI / Flutter fixes

See [TESTING_REPORT.md §3](TESTING_REPORT.md#3-bugs-found-and-fixed). The biggest ones:
- No more invented "Panadol" result for unreadable photos.
- No more wrong-brand matches.
- HbA1c is no longer read as hemoglobin.
- The unauthenticated, path-traversable upload endpoint is closed.
- Flutter installs no longer share one account.

## 2. Files changed

### Modified (existing files)

| File | Change |
|---|---|
| `ai-models/medibridge_ai/ocr_pipeline.py` | Mock text only in `OCR_ENGINE=mock`; `unavailable` result instead of fake text; text uploads labelled `text_upload`. |
| `ai-models/medibridge_ai/pipeline.py` | `needs_manual_input`, localized `notice`, `is_demo_sample` on medicine, prescription and lab results. |
| `ai-models/medibridge_ai/medicine_matcher.py` | Name-only scoring, whole-word matching, thresholds 70/60, split glued strengths ("500mg"). |
| `ai-models/medibridge_ai/lab_parser.py` | Longest-alias matching; safe value extraction. |
| `ai-models/medibridge_ai/prescription_parser.py` | Word-bounded `a.c.`; "once/twice/three times a day". |
| `backend/app/routers/scan.py` | 422 without input; unreadable uploads discarded; only real results persisted; preview scans keep no photo. |
| `backend/app/routers/uploads.py` | Auth + owner prefix + size and empty checks on `PUT /uploads/local/{key}`. |
| `backend/app/core/storage.py` | `_safe_local_path()` prevents path traversal. |
| `backend/app/core/config.py` | `overpass_api_url` setting. |
| `backend/app/routers/ecosystem.py` | Configurable Overpass URL, User-Agent, `live_requested` / `live_succeeded`. |
| `backend/app/schemas/schemas.py` | Reminder `schedule_times` validation. |
| `backend/app/services/interaction_service.py` | Matching threshold 70. |
| `mobile/lib/core/services/api_client.dart` | Per-install guest identity; `deleteMyData()` returns success. |
| `mobile/lib/core/storage/offline_cache_service.dart` | `getOrCreateDeviceId()`. |
| `mobile/lib/features/records/phr_timeline_screen.dart` | Honest message when server deletion fails. |
| `mobile/lib/features/scanner/medicine_scanner_screen.dart` | Shows the notice instead of a fake result. |
| `.env.example` | Web dev origin `http://localhost:5173` in CORS; `OVERPASS_API_URL`. |

### Added

| Path | Purpose |
|---|---|
| `backend/tests/test_regressions.py` | 16 regression tests for the bugs above. |
| `web/` (config: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/favicon.svg`, `.gitignore`) | New web client. |
| `web/src/api/client.ts`, `web/src/api/types.ts` | Typed API client: guest session, all endpoints, TTS audio URLs. |
| `web/src/i18n/strings.ts` | EN/UR/SD dictionaries, reusing the Flutter ARB translations; new strings marked `// NEW`. |
| `web/src/lib/app-context.tsx`, `format.ts`, `useAsync.ts`, `format.test.ts` | Language/RTL/toast context, date/time/schedule helpers (with Sindhi fallbacks), async hook, unit tests. |
| `web/src/components/ui.tsx`, `Layout.tsx`, `Capture.tsx`, `ReminderForm.tsx` | Design-system components, shell and navigation, camera/upload capture, reminder form. |
| `web/src/three/Hero3D.tsx`, `HeroScene.tsx`, `InteractionGraph3D.tsx` | 3D hero and interaction graph with WebGL fallback. |
| `web/src/pages/*.tsx` (11 pages) | Dashboard, Scanner, Prescription, Lab, Interactions, Medicines, Reminders, Records, Nearby, Emergency, Settings. |
| `web/src/styles/global.css` | Design tokens, glass system, layouts, responsive and reduced-motion rules. |
| `docs/TESTING_REPORT.md`, `docs/IMPLEMENTATION_REPORT.md`, `web/README.md` | Reports and run instructions. |
| `docs/screenshots/*.png` | 17 screenshots captured from the running app. |

## 3. Before / after

**Before:** the only client was the Flutter app in `mobile/`, built from standard Material widgets with one screen per feature. It could not be built or screenshotted here: there is no Flutter SDK and no `android/` or `ios/` folders. So there is no honest "before" image, only this description. Functionally, "before" also included the data-integrity problems listed in the testing report:
- invented scan results
- wrong-brand matches
- HbA1c misread
- a shared account for all mobile installs

**After:** the redesigned web client. All screenshots are real captures of the running app, taken against the live local API with headless Edge:

| | |
|---|---|
| Dashboard (3D hero, live stats) | [01-dashboard-en.png](screenshots/01-dashboard-en.png) |
| Scanner result | [02-scanner-result-en.png](screenshots/02-scanner-result-en.png) |
| Prescription guide + severe interaction | [03-prescription-result-en.png](screenshots/03-prescription-result-en.png) |
| Lab analyzer | [04-lab-analyzer-en.png](screenshots/04-lab-analyzer-en.png) |
| Interaction checker (3D graph) | [05-interactions-en.png](screenshots/05-interactions-en.png) |
| Reminders timeline | [06-reminders-en.png](screenshots/06-reminders-en.png) |
| Health records | [07-records-en.png](screenshots/07-records-en.png) |
| Nearby care (curated source badge) | [08-nearby-en.png](screenshots/08-nearby-en.png) |
| Emergency hub | [09-emergency-en.png](screenshots/09-emergency-en.png) |
| Medicine catalog | [10-medicines-en.png](screenshots/10-medicines-en.png) |
| Settings | [11-settings-en.png](screenshots/11-settings-en.png) |
| Dashboard, Urdu RTL | [12-dashboard-ur.png](screenshots/12-dashboard-ur.png) |
| Prescription, Urdu RTL | [13-prescription-ur.png](screenshots/13-prescription-ur.png) |
| Reminders, Sindhi RTL | [14-reminders-sd.png](screenshots/14-reminders-sd.png) |
| Mobile dashboard | [15-mobile-dashboard-en.png](screenshots/15-mobile-dashboard-en.png) |
| Mobile lab report | [16-mobile-lab-en.png](screenshots/16-mobile-lab-en.png) |
| Mobile emergency, Urdu | [17-mobile-emergency-ur.png](screenshots/17-mobile-emergency-ur.png) |

## 4. How to run

**1. Backend**

From `repo/`, in PowerShell:
```powershell
python -m venv .venv; .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt -r ai-models/requirements.txt
copy .env.example .env
```

**2. Configure `.env`**
- Set `DATABASE_URL=sqlite:///./medibridge_local.db` for a quick local run.
- Set `JWT_SECRET_KEY` and `ENCRYPTION_KEY`; the command to generate `ENCRYPTION_KEY` is in the file.
- Keep `http://localhost:5173` in `CORS_ORIGINS`.

**3. Seed the database and start the API**
```powershell
python database/seed.py
uvicorn app.main:app --app-dir backend --port 8000 --reload
```

**4. Web client**

From `repo/web/`:
```powershell
npm install
npm run dev          # http://localhost:5173 (proxies /api to http://127.0.0.1:8000)
```
To use another API address, set the `MEDIBRIDGE_API` environment variable before `npm run dev`.

**5. Tests**
```powershell
.venv\Scripts\python -m pytest -q backend/tests
npm --prefix web test
npm --prefix web run build
```

**Production:** `npm run build` writes static files to `web/dist/`. Serve them behind the same origin as the API, or put a reverse proxy in front that maps `/api` to the FastAPI server.

## 5. Incomplete integrations

| Integration | Status | To enable |
|---|---|---|
| Photo OCR | Engine not installed; the UI asks for typed text | Install Tesseract (+ `urd`) or EasyOCR; keep `OCR_ENGINE=auto` |
| Live maps | Public Overpass blocked from this network; curated directory used and labelled | `OVERPASS_API_URL` (own instance) or `GOOGLE_PLACES_API_KEY` |
| Flutter build | Not compiled (no SDK, no platform folders) | `flutter create .` in `mobile/`, then `flutter analyze`, `flutter test` |
| PostgreSQL/Docker | Untested (no Docker) | `docker compose up` |
| Firebase, S3/Cloudinary, Google Translate, LLMs, ElevenLabs | No keys; local defaults used | Fill the matching `.env` keys |
| Sindhi TTS voice | gTTS has none; the Urdu voice is used | A Sindhi-capable TTS provider |
| Device alarms from web | Browser notifications only while the tab is open | Use the mobile app, or add a service worker with push |
