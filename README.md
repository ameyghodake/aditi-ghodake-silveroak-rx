# Silver Oak Dental Clinic – Prescription desk

Write dental prescriptions, send them to patients on WhatsApp (PDF), and track the clinic with a reports dashboard.
Static web app (HTML/CSS/vanilla JS) + Supabase (PostgreSQL, Auth, row-level security). No build step.

## Architecture
```
index.html            page shell, CSP, markup
css/app.css           design system (tokens, components, responsive + phone tab bar)
js/core.js            state (db), storage, error boundary, tabs, helpers
js/form.js            prescription form + live preview
js/pdf.js             PDF drawn on a canvas, wrapped as a one-page PDF
js/send.js            WhatsApp send flow, validation, consent gate, double-submit guard
js/lists.js           patients / history (search, filter, sort, pagination, skeletons), settings
js/lock.js            device-local PIN screen lock (5 min idle)
js/reports.js         dashboard (KPIs, charts, heatmap, follow-ups, CSV)
js/cloud.js           Supabase login + sync (queue, bounded exponential backoff, soft delete)
js/main.js            system status panel, offline shell registration, init
config.js             Supabase URL + publishable key (the only environment-specific file)
sw.js, manifest.webmanifest, icon*.png|svg   installable offline shell (PWA)
db/migrations/        001 schema, 002 hardening (versioned SQL)
tests/                browser test suite (29 tests) + in-memory Supabase mock
tools/serve.ps1       tiny static server for local use
```
Two modes: **local** (empty `config.js`: data stays in the browser) and **cloud** (keys set: login + database).
Business rules that must not be bypassed live in the database (RLS, constraints, triggers, audit log), not only in the page.

## Run locally
```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Root . -Port 8000
```
Open http://127.0.0.1:8000/ . (Any static server works, e.g. `python -m http.server 8000`.)

## Run the tests
Start the server above, then open http://127.0.0.1:8000/tests/index.html . The page prints PASS/FAIL per test and a summary line.
The same suite runs in CI (`.github/workflows/ci.yml`) in headless Chrome.

## Deploy / operate
See [DEPLOY.md](DEPLOY.md) (hosting, release checklist, rollback, backups) and [SETUP.md](SETUP.md) (database + users).
Security notes: [SECURITY.md](SECURITY.md). Third-party licences: [THIRD_PARTY.md](THIRD_PARTY.md).