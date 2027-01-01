# Silver Oak Dental Clinic — System Overview

> **Purpose:** This document is the technical map of the Silver Oak Dental Clinic application. It describes the major user-facing workspaces, application entry points, technology stack, data flows, database boundaries, security model, and release process.
>
> **Audience:** Clinic owners and operators, developers, maintainers, and anyone onboarding to the codebase.
>
> **Accuracy note:** This guide describes the repository implementation and documented operating model. A feature being present in the code does not by itself prove that its production Supabase migration, storage configuration, external integration, or real-device behavior has been provisioned and verified.

## 1. Product at a glance

Silver Oak is a multi-workspace clinic application with four distinct experiences:

| Workspace | Primary purpose | Access model | Main entry |
|---|---|---|---|
| Public clinic website | Introduce the clinic, explain care, help patients prepare and find/contact the clinic | Public | `/` |
| Prescription desk | Patient records, prescriptions, history, reports and clinic settings | Authenticated clinical workspace; local-only mode is also supported by the legacy runtime | `prescription-runtime.html` |
| Employee attendance | Employee directory, reception kiosk check-in/out, leave and attendance administration | Owner-authenticated admin workspace plus a separately provisioned kiosk flow | `attendance.html` |
| Equipment & assets | Asset inventory, maintenance, work orders, incidents, warranties, calibration, documents and costs | Authenticated clinic workspace with database-enforced roles | `equipment.html` |

The public website and the operational workspaces are deliberately separated. The public homepage does not expose patient records, attendance administration, or equipment administration. The operational pages are marked `noindex`; this is a search-engine instruction, **not** an authentication or authorization control. Access protection is provided by the application sign-in flow and Supabase Row Level Security (RLS).

## 2. High-level architecture

```mermaid
flowchart TB
    Browser[User browser]
    Pages[GitHub Pages / static hosting]
    Home[Public React + Vite website]
    Rx[Prescription runtime]
    Attendance[Employee attendance React workspace]
    Equipment[Equipment React workspace]
    Config[Public Supabase connection config]
    Auth[Supabase Auth]
    DB[(Supabase PostgreSQL + RLS)]
    Storage[(Private Supabase Storage)]
    Local[(Browser local storage / offline cache)]

    Browser --> Pages
    Pages --> Home
    Pages --> Rx
    Pages --> Attendance
    Pages --> Equipment
    Home --> Browser
    Rx --> Config
    Attendance --> Config
    Equipment --> Config
    Config --> Auth
    Config --> DB
    Rx <--> Local
    Rx <--> DB
    Attendance <--> Auth
    Attendance <--> DB
    Equipment <--> Auth
    Equipment <--> DB
    Equipment <--> Storage
```

The application is a static, multi-page frontend. React + Vite build the public website and the attendance/equipment workspaces. The prescription desk is an established browser-based clinical runtime hosted as a separate HTML entry so its existing workflows can be maintained without an unsafe all-at-once rewrite.

Supabase provides authentication, PostgreSQL persistence, database functions/RPCs, RLS enforcement and private file storage for equipment documents. The browser uses a publishable/anon key from `config.js`; privileged service-role credentials must never be placed in frontend code.

## 3. Technology stack

| Layer | Technology / implementation |
|---|---|
| Public website | React 18, TypeScript, Vite 6 |
| Attendance | React 18, TypeScript |
| Equipment | React 18, TypeScript, QR generation with `qrcode` |
| Prescription desk | Existing HTML/CSS/JavaScript runtime |
| Motion | Motion for React, shared motion provider/tokens/presets |
| Backend | Supabase Auth, PostgreSQL, SQL functions/RPCs and RLS |
| File storage | Private Supabase Storage bucket for equipment documents |
| Styling | React CSS modules by feature/section; legacy clinical CSS organized by responsibility |
| Tests | Playwright, axe-core accessibility baseline, SQL smoke tests |
| Quality tooling | TypeScript, ESLint, Vite production build, GitHub Actions |
| Hosting | GitHub Pages via Actions (static multi-entry build) |

The repository targets Node.js 20.19+ or 22.12+ as documented in the setup guide. Check `.nvmrc` and `package.json` for the currently pinned runtime and scripts.

## 4. Application entry points and source map

### Build entry points

Vite is configured to build five HTML entry points:

- `index.html` — public React website.
- `prescription-runtime.html` — private prescription desk runtime.
- `attendance.html` — employee attendance React workspace.
- `equipment.html` — equipment management React workspace.
- `legacy.html` — compatibility redirect to the public homepage.

The Vite configuration uses a relative base path by default so assets can resolve when the site is hosted under a repository subpath on GitHub Pages.

### Important directories and files

| Path | Responsibility |
|---|---|
| `src/main.tsx` | Public React bootstrap and top-level error boundary |
| `src/App.tsx` | Public site shell, navigation and homepage mount |
| `src/pages/HomePage.tsx` | Homepage composition |
| `src/pages/home/sections/` | Hero, services, care journey, approach, patient guide, visit information and footer sections |
| `src/content/homepage.ts` | Typed public clinic copy and listing details |
| `src/components/Brand.tsx` | Shared public brand component |
| `src/motion/` | Motion provider, tokens, presets and reduced-motion behavior |
| `src/attendance-main.tsx` | Attendance React bootstrap |
| `src/features/attendance/` | Attendance workspace and its styles |
| `src/equipment-main.tsx` | Equipment React bootstrap |
| `src/features/equipment/` | Equipment workspace, operations, types, icons and utility functions |
| `prescription-runtime.html` | Prescription desk HTML shell |
| `js/` | Legacy prescription runtime modules |
| `css/` | Legacy prescription workspace stylesheets |
| `public/js/`, `public/css/` | Build/public copies of legacy assets |
| `tools/sync-legacy-assets.mjs` | Synchronizes legacy assets before development/build |
| `db/migrations/` | Ordered database migrations |
| `db/tests/` | SQL migration/security smoke tests |
| `tests/e2e/` | Browser-level regression and production tests |
| `.github/workflows/` | CI, database checks and GitHub Pages deployment |
| `SETUP.md` | Supabase project and initial setup guide |
| `DEPLOY.md` | Release, deployment, rollback and monitoring guide |
| `SECURITY.md` | Security reporting and handling guidance |
| `THIRD_PARTY.md` | Third-party asset/dependency notices |

## 5. Workspace behavior

### 5.1 Public clinic website

The public experience is the default root route. It is designed for prospective and existing patients, not clinic administration.

Core content areas include:

- Clinic introduction and primary contact action.
- Dental care/service highlights.
- Care journey and the clinic's communication approach.
- Patient preparation guidance.
- Visit/location information, opening hours and contact details.
- Responsive navigation and footer.

The homepage copy and public listing information are maintained in `src/content/homepage.ts`. Update those typed values when the clinic's public details change, and verify the corresponding phone and map links after editing.

The public site does not query patient or clinical records. Its React entry uses an error boundary and a shared motion provider. Motion should remain restrained, respect reduced-motion preferences, and never obscure essential information or actions.

### 5.2 Prescription desk

The prescription desk is the established clinical workflow. It remains a separate runtime to preserve existing behavior while the rest of the product uses React.

**Main capabilities documented in the codebase:**

- Patient search and patient details.
- Prescription creation, medicine/advice entry and a live printable prescription.
- Prescription history and patient records.
- Reports and clinic settings.
- PDF/print and WhatsApp handoff workflows.
- Sign-in, password recovery and session handling in cloud mode.
- Local browser storage, backup/import and migration of prior local records.
- Sync status, retry handling and diagnostic/error information.

**Data flow:**

1. The runtime initializes clinic settings, patients and prescriptions from local browser storage when running in local mode.
2. When Supabase is configured, the user signs in through Supabase Auth.
3. The runtime resolves the user's clinic using the database bootstrap function and loads clinic settings, patients and prescriptions.
4. Local edits are marked dirty and written to the local cache.
5. Cloud mode schedules asynchronous upserts for changed patients, prescriptions and settings. Deletions are represented as soft deletes using `deleted_at`.
6. If a sync fails, the runtime records diagnostics and retries with bounded exponential backoff. Pending local edits are retained for a later retry.

The legacy runtime uses its own local-storage namespace. Do not casually rename storage keys, alter sync ordering, or change patient/prescription data shapes: these can affect existing browser data and migration behavior.

**Important operational caveat:** local persistence and cloud persistence are different modes. A browser-only local record is not automatically a centrally backed-up clinical record until it is migrated/synced to the configured Supabase project and verified there. WhatsApp handoff only opens the external app/site; it does not prove that a message was delivered.

### 5.3 Employee attendance

The attendance workspace is a separate React entry and a clinic-owner operational tool.

**Owner/admin workflow includes:**

- Employee directory and employee activation.
- Assignment and management of employee kiosk PINs.
- Reception kiosk connection-code creation and revocation.
- Attendance session review and reporting.
- Leave request review/approval.
- Manual attendance entries and corrections.
- Clinic attendance settings, including work hours, grace period and timezone.

**Employee kiosk workflow:**

1. The owner creates a kiosk connection code in the owner workspace.
2. The shared reception device opens `attendance.html?mode=kiosk` and pairs using that code.
3. The employee selects their name, enters their PIN and submits one attendance action.
4. A database RPC validates the kiosk/employee/PIN, determines check-in versus check-out, and records server-side timestamps.
5. The successful action is idempotent so a network retry does not accidentally toggle a check-in into a check-out.
6. Invalid attempts are rate-limited. PIN hashes are stored separately and are not readable by the browser.
7. Leave approvals, manual entries and corrections are persisted. Corrections retain before/after values and a reason.

The documented default timezone is `Asia/Kolkata`; overnight shifts are supported. A missing check-out remains open until an actual check-out or an authorized correction is recorded.

The kiosk is a shared-device workflow. It is not passive employee tracking and does not use employee phone location, biometrics or background monitoring. Source types for possible future biometric/NFC adapters do not mean such integrations are active.

### 5.4 Equipment & asset management

The equipment workspace is linked from the authenticated prescription workspace, not the public website. It is intended to help the clinic maintain an operational record of its equipment and related service activity.

**Implemented capabilities documented in the equipment implementation guide:**

- Asset registration, editing, search, filters, sorting and soft archive.
- Category/location data and equipment profiles.
- CSV inventory import/export with validation.
- QR labels and profile navigation; camera scanning where the browser supports `BarcodeDetector`.
- Preventive maintenance plans based on calendar or usage thresholds.
- Work orders, assignment, checklists and completion validation.
- Usage readings and idempotent work-order generation.
- Breakdown/incident reporting, severity, assignment and repair lifecycle.
- Owner/admin-controlled return-to-service approval.
- Warranty records and claims.
- Calibration/inspection records and review status.
- Service-provider and service-contract records.
- Private equipment document storage and short-lived signed viewing links.
- Expense records, spend summaries and CSV export.
- In-app operational notifications and activity/status history.

**Authorization model:** clinic members read clinic-scoped records under RLS. Administrative writes are restricted to owner/admin roles; assigned technicians have limited work-order/checklist permissions. Incident reporting and updates have separate policies. Return-to-service is not a simple status toggle: the database function requires the documented approval/verification path.

**Important limits:** the application is an equipment record and workflow tool, not a regulatory certification system. It does not establish that an asset is safe or compliant merely because a record exists. Use current manufacturer instructions and applicable requirements to set maintenance/calibration procedures. Scheduled background workers and external email/WhatsApp notification delivery are not automatically active just because in-app notification functions exist. See [Equipment implementation](EQUIPMENT_IMPLEMENTATION.md) for the detailed feature inventory, constraints and remaining work.

## 6. Backend and database architecture

Supabase is the shared backend for the private workspaces. The SQL migrations are additive and must be applied in numerical order.

| Migration | Domain | Main responsibility |
|---|---|---|
| `001_initial_schema.sql` | Clinic and prescription foundation | Clinic membership, clinic settings, patient/prescription data and supporting audit/bootstrap structures |
| `002_hardening.sql` | Security and data integrity | Hardening constraints, indexes, policies and audit behavior |
| `003_equipment_asset_management.sql` | Equipment foundation | Equipment categories, locations, assets, warranties, maintenance plans, work orders, incidents, calibration and activity |
| `004_equipment_operations.sql` | Equipment operations | Expanded roles, service providers/contracts, checklists, usage readings, warranty claims, documents, expenses, status history, approvals, notifications and database workflows |
| `005_smart_employee_attendance.sql` | Employee attendance | Employees, PIN hashes, kiosk tokens, attendance sessions/actions/attempts, leave, corrections, settings and RPCs |

### Key data domains

- **Clinic identity and membership:** clinic records and clinic-member roles provide the tenant boundary.
- **Clinical records:** patient and prescription rows are associated with a clinic. Soft deletion preserves history/audit context.
- **Equipment:** assets and operational records are clinic-scoped and related through foreign keys.
- **Attendance:** employee and attendance records are scoped to the clinic resolved from the owner's authenticated membership. Kiosk operations use dedicated RPCs and token validation.
- **Equipment files:** documents are stored in a private bucket under clinic-scoped paths; the application uses expiring signed links rather than public object URLs.

### Database operating rules

- Apply migrations in order: 001 → 002 → 003 → 004 → 005.
- Review the SQL and take a verified backup before applying changes to a live environment.
- Validate migrations and RLS behavior in a dedicated staging Supabase project first.
- Do not assume that a successful local CLI push means the remote project has the same schema; explicitly inspect the target project and migration history.
- Do not run migrations from an unconfigured local stack by accident. Check the Supabase CLI target before using `db push`.
- Do not manually insert clinic IDs from the browser as an authorization mechanism. RLS and database functions must resolve and validate tenant membership.
- The repository includes SQL smoke tests, but those tests do not replace live staging verification with real role-specific test accounts.

## 7. Security and privacy boundaries

This application handles sensitive patient and employee information. Treat security as a backend responsibility, not a visual/UI property.

1. **Authentication:** private workspaces use Supabase Auth. Public website access does not imply access to private workspace data.
2. **Tenant isolation:** database policies and functions enforce clinic scoping. Never rely only on hidden navigation items or frontend filters.
3. **Least privilege:** the frontend may contain only a Supabase publishable/anon key. Never commit service-role keys, database passwords, private tokens or credentials.
4. **Attendance PINs:** PIN hashes are stored separately from employee profile data. Raw PINs must not be selected into browser-readable records.
5. **Kiosk tokens:** kiosk pairing credentials are sensitive. Show a raw connection code only during the intended one-time setup flow; revoke a lost or replaced kiosk.
6. **Equipment files:** keep the storage bucket private and issue short-lived signed URLs only after authorization.
7. **Indexing:** private workspace HTML pages use `noindex,nofollow`, but this is not a security boundary.
8. **Content security:** entry pages define Content Security Policy meta policies. Static hosting cannot set all HTTP response security headers; review `SECURITY.md` and deployment configuration for the current posture.
9. **Backups:** keep exports in an approved secure location, restrict access, and test restores in a non-production project.
10. **Test data:** use synthetic data in CI and local development. Do not copy production patient data into test fixtures, screenshots, issues or logs.

## 8. Configuration and environments

### Frontend Supabase configuration

The browser reads the Supabase URL and publishable key from `config.js`. The repository currently contains a publishable frontend configuration. Treat it as public by design: RLS must protect every private table and storage object.

- Never put a service-role key or database password in `config.js`.
- Keep public sign-up disabled for the clinic's owner-managed setup unless the clinic deliberately changes its account-provisioning policy.
- Do not point local development or CI at the production database.
- Prefer a separate Supabase staging project for migration and integration tests.

### Local development

Typical workflow:

```bash
npm install
npx playwright install chromium
npm run dev
```

The pre-development hook synchronizes legacy assets before Vite starts.

### Important environment distinction

| Environment | Frontend config | Backend |
|---|---|---|
| Local UI development | Local/test configuration | No production database |
| Staging validation | Staging Supabase URL + publishable key | Staging Supabase project and test users |
| Production | Production Supabase URL + publishable key | Production Supabase project |

Do not treat an empty config, a local Supabase stack, a staging project and the production project as interchangeable. Verify the selected Supabase target before schema operations or data testing.

## 9. Build, quality gates and deployment

### Common quality commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:legacy
npm run test:visual
npm run test:a11y
npm run build
npm run test:production
```

The exact CI workflow is defined under `.github/workflows/`. It runs code quality checks, TypeScript validation, browser tests and a production build/smoke checks. SQL smoke tests cover the equipment and attendance migrations.

### What the tests do and do not prove

- Playwright verifies browser behavior using synthetic/test configuration and configured browser engines.
- Production tests exercise the built static output through a preview server.
- Accessibility tests currently establish/report a baseline; do not describe the product as fully WCAG-compliant until findings are triaged and release-gated.
- A narrow mobile viewport test is not the same as testing a physical iPhone or Android device across Safari/Chrome versions.
- SQL smoke tests do not prove that the live Supabase project has the migrations applied.
- Frontend tests do not independently prove production RLS, storage policies, email delivery, WhatsApp delivery, scheduled jobs or camera hardware support.

### Deployment flow

1. Work on the intended branch and keep changes scoped.
2. Review database migration impact separately from frontend changes.
3. Run local lint, type checks, browser tests and production build.
4. Require the relevant GitHub Actions checks to pass.
5. Apply reviewed database migrations to the intended environment using the approved backup/staging procedure.
6. Merge/publish through the repository's configured GitHub Pages workflow.
7. Verify the deployment run corresponds to the expected commit SHA.
8. Smoke-test the public homepage and each private workspace with the appropriate test accounts.
9. Check Supabase auth/API logs and in-app sync/diagnostics where relevant.

See [Deployment, release and rollback](../DEPLOY.md) for the operational checklist and recovery procedure.

## 10. Backup, monitoring and recovery

### Prescription data

- Use the application's backup/export feature and store exports securely outside the clinic workstation.
- Verify cloud sync status before assuming recent changes are centrally persisted.
- Restore a backup in a test project first; confirm patient/prescription counts and representative records before any production restore.
- The legacy runtime uses soft deletion for clinical rows; do not use direct destructive SQL as a routine correction method.

### Attendance

- Review attendance sessions, leave decisions and corrections in the owner workspace.
- Corrections should retain a reason and before/after values.
- Revoke kiosk credentials if a reception device is replaced, lost or no longer trusted.

### Equipment

- Keep manufacturer documents, service reports and certificates in the private document workflow.
- Verify due dates and procedures against the current manufacturer guidance.
- Do not infer safe-to-use status from a missing or incomplete record.
- Ensure return-to-service approvals and required checklists are complete before staff rely on an asset.

### Monitoring

- Prescription desk: Settings → System status and sync indicators.
- Supabase: authentication, database/API and storage logs.
- GitHub Actions: CI and Pages deployment runs.
- Equipment/attendance: review workspace status and persisted audit/history records.

## 11. Known constraints and integration boundaries

The following are important when planning enhancements or assessing production readiness:

- The prescription desk remains a compatibility-hosted legacy runtime; it has not been fully migrated to React.
- The prescription desk's offline/local behavior and last-write-wins characteristics need to be considered when multiple devices edit the same data.
- The equipment guide documents some future or externally provisioned work, including secured scheduled background execution, external email/WhatsApp delivery, advanced reporting and live staging authorization tests.
- The equipment module is not a substitute for manufacturer service manuals, professional inspection or regulator approval.
- Attendance does not use passive tracking, device biometrics or employee phone location.
- Public static hosting cannot provide every server-level security header.
- A successful GitHub Pages deployment does not prove that Supabase migrations, Auth settings, storage policies or external integrations are correctly configured.
- A successful browser test does not prove behavior on every physical mobile device.

For module-specific implementation details, use:
- [Equipment & Asset Management](EQUIPMENT_IMPLEMENTATION.md)
- [Equipment UX audit](EQUIPMENT_UX_AUDIT.md)
- [Frontend quality gates](FRONTEND_QUALITY_GATES.md)
- [Motion implementation guide](MOTION_IMPLEMENTATION_GUIDE.md)
- [Database setup](../SETUP.md)
- [Deployment and rollback](../DEPLOY.md)
- [Security policy](../SECURITY.md)

## 12. Safe change checklist for maintainers

Before changing any part of the system:

- Identify which workspace and entry point owns the behavior.
- Preserve separation between public content and private clinical/administrative workflows.
- Check whether a change affects local storage, Supabase rows, SQL RPCs, RLS, file storage or migration order.
- Never weaken RLS to make a frontend request work.
- Keep secrets out of frontend assets, commits, logs and screenshots.
- Use synthetic data in tests.
- Preserve keyboard accessibility, responsive behavior and reduced-motion support.
- Add or update tests for the behavior being changed.
- Run lint, typecheck, relevant Playwright/SQL tests and a production build.
- Verify the deployed commit and test the actual target environment after release.

---

**Document maintenance:** Update this file whenever a workspace, entry point, database migration, security boundary, integration or release process changes. For current operational truth, prefer the source code, SQL migrations, workflow definitions and the module-specific implementation guides over an older prose description.
