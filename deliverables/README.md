# MediBridge AI: Deliverables

| File | What it is |
|---|---|
| `MediBridge_AI_Presentation.pptx` | 15-slide presentation (16:9, fade transitions) |
| `MediBridge_AI_Presentation.pdf` | PDF export of the presentation |
| `MediBridge_AI_Project_Report.docx` | Project report, 40 pages, 38 sections |
| `MediBridge_AI_Project_Report.pdf` | PDF export of the report |
| `TESTING_REPORT.md` | Testing report. Every result in it was produced by running the code |
| `screenshots/` | 17 screenshots of the running web client (desktop and phone; EN / UR / SD) |

- **Repository:** https://github.com/umairlohar87-collab/Medibridge-AI-
- **Deployment:** see [`../docs/DEPLOYMENT.md`](../docs/DEPLOYMENT.md) and [`../render.yaml`](../render.yaml). No live URL exists yet; deploying needs a Render or Railway account.

## Placeholders to fill in

Before submitting, replace these in both the presentation and the report:

- `[Member 1]`, `[Student Name 1]`, `[Roll No.]`
- `[Supervisor name]`
- `[Department · University]`
- `[Degree Programme]`, `[Session]`

## Test results (re-run on 9 December 2026)

- Backend: 24 of 24 passed
- Web unit tests: 12 of 12 passed
- Web production build: OK

**Not tested:**

- The Flutter app (no SDK was available)
- Photo OCR (no OCR engine installed)
- PostgreSQL and Docker (SQLite was used instead)
