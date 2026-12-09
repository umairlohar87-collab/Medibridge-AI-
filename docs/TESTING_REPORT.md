# MediBridge AI — Testing Report

Date: 9 December 2026 · Environment: Windows 11, Python 3.14 (venv `repo/.venv`), Node 24, SQLite, Microsoft Edge (headless) and the Claude desktop browser pane.

Every result below was produced by actually running the code. Anything that could not be run is listed under **Not tested** rather than reported as passing.

## 1. Summary

| Area | How it was tested | Result |
|---|---|---|
| Backend unit/API tests | `pytest backend/tests` | **24 / 24 passed** (8 original + 16 new regression tests) |
| Backend live API | uvicorn on :8000, every one of the 27 routes called with real requests | All respond correctly; live OSM lookup fails upstream (see §4) |
| AI pipeline (matching, Rx/lab parsing, interactions, translation, TTS) | Covered by the tests above plus live calls | Pass, after 6 bugs fixed (§3) |
| OCR on photos | Live upload of an image | **Needs setup**: neither Tesseract nor EasyOCR is installed. The app now says so instead of inventing a result |
| Web client unit tests | `npm test` (vitest) | **12 / 12 passed** |
| Web client type check + production build | `npm run build` (`tsc -b && vite build`) | Pass, no errors |
| Web client end-to-end | Real flows in the browser against the live API, in EN / UR / SD, at 1440×900, 768×1024 and 375/390 px | Pass, after 9 UI bugs fixed (§3.3) |
| Flutter mobile app | — | **Not tested**: no Flutter SDK on this machine (§5) |

## 2. Commands

```powershell
# Backend + AI tests (from repo/)
.venv\Scripts\python -m pytest -q backend/tests      # 24 passed

# Web client (from repo/web/)
npm test            # 12 passed
npm run build       # tsc + vite build, OK
```

## 3. Bugs found and fixed

### 3.1 Backend / AI (each has a regression test in `backend/tests/test_regressions.py`)

| # | Bug | Impact | Fix |
|---|---|---|---|
| 1 | When OCR could not read a photo, the pipeline silently used canned "Panadol" demo text and returned a confident medicine match. | **Fabricated medical result** for any unreadable photo. | Demo text is only used when `OCR_ENGINE=mock`. Otherwise the result is `needs_manual_input: true` with a localized notice, nothing is saved, and the stored photo is deleted. Demo results carry `is_demo_sample: true`. |
| 2 | `/scan/*` accepted a request with neither file nor text. | Empty records saved. | 422 when there is no input. |
| 3 | Fuzzy matcher used `partial_ratio` across name + strength, so unknown brands matched catalog items ("Zorbex 20mg" → Risek 20mg). | **Wrong medicine identified.** | Score names only (strength tokens removed), whole-word phrase matching, minimum score 70 (60 for search suggestions). Typos still match (`panadl`, `brufin 400`, `augmentn`). |
| 4 | Lab parser matched the first alias it found: "Glycated Hemoglobin (HbA1c): 7.2" became Hemoglobin = 1.0. | **Wrong lab value and flag.** | Longest alias wins, and the value is taken after the alias with a numeric pattern that cannot start inside a word. |
| 5 | Prescription parser read "ac" (before meal) inside words such as "Tab**ac**". "Twice a day" / "three times a day" were not understood. | Wrong meal instruction; missed doses. | Word-bounded `a.c.` pattern; added plain-language frequencies. |
| 6 | Reminder API accepted any `schedule_times` strings. | Broken schedules. | 1–8 `HH:MM` times, validated, sorted and de-duplicated. |
| 7 | `PUT /uploads/local/{key}` had no auth and allowed path traversal. | **Anyone could write files to the server.** | Requires auth; key must start with `users/{your id}/`; path resolved inside the upload dir; 413 above 15 MB; 422 for an empty body. |
| 8 | Nearby search hid whether live OpenStreetMap data was used. | Curated entries could look like live results. | Response includes `live_requested` / `live_succeeded`; the Overpass URL is configurable and sends a User-Agent. |

### 3.2 Flutter (static fixes; could not be compiled here)

| Bug | Fix |
|---|---|
| Every install signed in as the same guest (`'mobile_local_device'`), so **all users shared one account and one set of health records**. | Per-install random device ID (`Random.secure`, stored in Hive). |
| Scanner navigated to a result page even when nothing was read. | Shows the backend notice instead. |
| "Delete my data" reported success even when the server call failed. | `deleteMyData()` returns `bool`; the screen shows an honest message on failure. |

### 3.3 Web client bugs found during QA (all fixed and re-verified)

| Bug | Fix |
|---|---|
| Whole layout overflowed sideways on phones (457 px content in a 375 px screen). | Responsive grids use `minmax(0, 1fr)`. Re-checked: no horizontal overflow on any of the 11 pages at 375 px, in EN and UR. |
| The selected day in the Reminders week strip had no highlight (a CSS specificity issue collapsed the gradient pill). | Selector fixed. |
| Times displayed as "AM 8:00" inside Urdu/Sindhi text. | Times are wrapped in Unicode LTR isolates. |
| Sindhi dates showed as "M12 9, Wed": browsers ship only stub Sindhi locale data. | Sindhi month and weekday names are spelled out in `format.ts` (unit-tested). |
| Interaction graph lost the first medicine's name label (drei `<Html>` roots racing under React 19 StrictMode). | Labels are plain DOM, positioned by projecting each 3D node every frame. |
| Pressing "Add all as reminders" twice created duplicate reminders. | Existing identical, still-running schedules are skipped, and the toast says how many. |
| Latin text inside Urdu/Sindhi pages fell back to a serif font. | The Latin UI font comes first in the RTL font stacks. |
| The Nearby radar was scaled to the farthest clinic (1,144 km), so every Karachi result sat in the centre. | The scale uses results within 50 km. Farther ones are pinned to the rim on their true bearing and counted ("+5 farther away"). |
| Listen button and meal/engine labels used the wrong language; logo gradient duplicated an SVG id; desktop showed the mobile menu button; sticky header overlapped content. | Fixed earlier in QA (see implementation report). |

## 4. Live integration checks

| Integration | Result |
|---|---|
| Medicine catalog / DRAP seed | 24 medicines and 12 interactions seeded and served. |
| Text scan → match | "Augmentin 625mg … EXP 01/2027" → Augmentin 625mg, 98 % match, "expiring soon, 53 days", saved as an encrypted record. |
| Prescription | 3 items parsed with schedules, plus a **severe** Brufen + Ponstan interaction warning. Reminders were created from it. |
| Lab report | 6 tests: Hb 10.2 low, WBC 11,500 high, HbA1c 7.2 high, glucose normal, etc. |
| Interaction checker | Disprin + Brufen moderate, Brufen + Ponstan severe; "Warfarin" honestly reported as *not in catalog*. |
| Translation EN/UR/SD | Works for catalog content; Sindhi medicine pages render RTL. |
| Text-to-speech (gTTS) | Audio generated and played for EN, UR and SD (Sindhi uses the Urdu voice, because gTTS has no Sindhi voice). |
| Delete My Data | Confirm stays disabled until "DELETE" is typed; deleted 5 records + 4 reminders; API then returned 0 reminders. |
| Live OpenStreetMap (Overpass) | **Fails from this network** (public server rate-limit/ban). The API falls back to the curated directory, and the UI labels it "Curated directory — not live map data". |
| Photo OCR | **Not available**: Tesseract/EasyOCR are not installed. The UI shows the setup notice and asks for typed text; nothing is invented. |

## 5. Not tested / needs external setup

- **Flutter app**: no Flutter SDK here, and `mobile/` has no `android/` or `ios/` platform folders (`flutter create .` is needed first). The Dart changes are reviewed but not compiled; `flutter analyze` and `flutter test` must be run.
- **Photo OCR**: install Tesseract (with `urd` language data) or `pip install easyocr`, then keep `OCR_ENGINE=auto`.
- **PostgreSQL / Docker**: Docker is not installed. All testing used SQLite. The Compose setup is unchanged but unverified.
- **Live maps**: point `OVERPASS_API_URL` at your own Overpass instance, or set `GOOGLE_PLACES_API_KEY`.
- **Firebase auth, S3/Cloudinary storage, Google Translate, Gemini/OpenAI, ElevenLabs**: no keys were available. The defaults (guest JWT, local storage, dictionary translation, rule-based text, gTTS) were tested.
- **Browser notifications**: they fire only while a tab is open (stated in the UI). Real device alarms are the mobile app's job.

## 6. Known limitations (not fixed)

- The dictionary translator returns mixed English/Urdu text for medicines outside the catalog.
- Lab cards show the backend's built-in reference ranges, not the range printed on the uploaded report.
- Emergency hotline categories (e.g. "Ambulance & Fire") come from the API in English.
- New Urdu/Sindhi UI strings (marked `// NEW` in `web/src/i18n/strings.ts`) need review by a native speaker.
- The API status pill pings `/health` from two places on desktop (sidebar and header).
