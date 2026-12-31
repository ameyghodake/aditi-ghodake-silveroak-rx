# Silver Oak Dentistry — Equipment & Asset Intelligence

## Integration and access

The equipment command center is a private module inside the existing clinic workspace. Staff open it from **Prescription desk → Equipment & Assets** in the authenticated clinical sidebar. The equipment page also provides a return link to the prescription desk. The public patient-facing homepage intentionally does not link to equipment administration.

Route: `/equipment.html` (noindex; requires the existing clinic Supabase sign-in). Equipment profile QR labels encode only this same-origin route and a non-secret asset UUID. The page enforces the active clinic's row-level security after authentication.

The implementation reuses the existing React + Vite stack, Supabase client and the clinic's established forest-green / cream / sage visual language. The prescription runtime and patient/prescription schema are not changed by these equipment migrations.

## Implemented in this PR

### Inventory and asset lifecycle
- Clinic-scoped equipment registration, editing, searching, status/category/location filters and sorting.
- Procurement, installation, commissioning, supplier, invoice, serial/model, asset tag, location/room/workstation, condition and replacement fields.
- Duplicate asset ID protection and manufacturer/model/serial uniqueness at database level.
- Soft archive to preserve asset history; CSV import (quoted fields, validation, 500-row cap) and inventory CSV export.
- Private equipment profile drawer with operational metadata, QR label generation, print layout, and camera QR scanning where the browser supports `BarcodeDetector`.

### Maintenance and service operations
- Date-based and usage-threshold maintenance plans, monthly calendar, one-time work orders, technician/member assignment, service provider association, estimated duration, and operational instructions.
- Idempotent database work-order generation with a schedule-occurrence key and a bounded horizon.
- Usage readings that trigger threshold-based work orders; repeat readings do not duplicate the same occurrence.
- Configurable checklist templates and work-order checklist items. The database prevents completion while required checklist items are unresolved or failed.
- Work-order states, breakdown/incident reporting, severity and usability, technician assignment, repair lifecycle updates and owner-approved return-to-service.
- Equipment status history and activity events.

### Governance, documents and costs
- Warranty register, claims and claim status; expiry reminders are calculated from stored dates.
- Service-provider directory and service contracts.
- Calibration/inspection records, result and owner/admin review status. These records do not certify regulatory compliance.
- Private storage bucket for PDF/JPG/PNG/WebP documents (10 MB limit), clinic/asset path scoping, metadata records and short-lived signed viewing links.
- Expense ledger, monthly spend, total recorded equipment costs and category breakdown, with CSV export.
- In-app alerts for due/overdue work, warranty and service contract expiry, calibration due and high/critical breakdowns. Alerts are created on-demand from the command center and deduplicated in the database.

### Access control
- Inventory and maintenance-governance writes are limited to clinic owners and administrators.
- Assigned technicians can update their assigned work orders and checklist entries.
- Authenticated clinic members can report incidents; reporting/assigned users and owners/admins can update breakdown tickets.
- Return-to-service requires owner/admin approval, documented verification and resolved/closed incidents. A status change alone cannot restore an out-of-service asset.
- Equipment document storage is private; no public object URLs are generated.

## Database migrations

Apply migrations in sequence after reviewing the target environment and making a verified backup:

1. `db/migrations/003_equipment_asset_management.sql`
2. `db/migrations/004_equipment_operations.sql`

Both are additive to the existing clinic schema. They do not modify patient or prescription records. Migration 004 expands clinic member roles to include `technician` and `admin`, adds equipment operations tables, RLS policies, private object storage policies, and database-side operations functions.

**No migration was applied to the live Supabase project by this PR.** Validate the migrations in a dedicated Supabase staging project first, then deploy using the clinic's approved release process. Confirm the storage bucket exists and verify role policies against actual test accounts before staff use.

## Validation

The PR CI workflow runs:
- ESLint
- TypeScript application and Playwright-project checks
- Playwright browser, regression, responsive and accessibility baseline tests
- Production Vite build
- Production-preview smoke tests

CSV parsing, recurrence calculations and equipment route/navigation are covered by automated tests. These tests use synthetic/local test configuration and do not prove live Supabase persistence, migration execution, actual camera hardware support or role-based security in a provisioned backend. See the CI run attached to the latest PR commit for the exact state.

## Remaining work / external integrations

This PR materially implements the inventory, maintenance, incident, governance, documents, QR and cost foundations; it is not a certification of the entire 30-section product brief.

Not yet implemented or not yet verified:
- Background scheduled execution for due work-order generation and notification refresh. Current generation/alert refresh is initiated by an authorized user; a secured Supabase Cron/Edge Function worker and email/WhatsApp delivery need provider/environment configuration.
- PDF report generation, service quotation/invoice workflow and vendor response/resolution performance analytics.
- Manufacturer/model document catalogue and evidence-backed equipment-specific checklist templates. Users must configure procedures and intervals from current manufacturer instructions; this application does not invent them.
- Saved-filter presets, QR camera integration on browsers without `BarcodeDetector`, multi-clinic selector, and advanced cross-clinic reporting. The Equipment 360 profile itself is implemented with Overview, Maintenance, Breakdowns, Warranty & calibration, Documents, Costs and Activity tabs.
- AI assistant / document retrieval. No AI provider or verified documentation corpus is configured; no clinical or safety recommendations are generated.
- Live integration tests against a staging Supabase project, migration execution tests, concurrent-worker tests and end-to-end authorization checks with owner/admin/doctor/assistant/technician accounts.
- AERB or other regulatory compliance verification. Records and uploaded certificates are supporting evidence only, not approval or certification.

## Safety and operational boundaries

- Do not use generic intervals for equipment maintenance or calibration. Use the manufacturer's current service manual and applicable local requirements, and retain the source/review date.
- A failure, missing record or unverified inspection must not be presented as a safe-to-use state.
- The app does not automatically certify equipment. A human owner/admin approval and documented verification are required for return to service; the approval is not a substitute for manufacturer procedures or regulator sign-off.
- Warranty records do not imply that a repair is covered. Coverage and exclusions must be verified with the provider.
- Keep uploaded documents in the private bucket. Signed document links expire after a short interval; never store signed URLs in QR codes.
- The browser app must never use a Supabase service-role key. RLS and server-side functions are the authorization boundary; hiding controls in the UI alone is insufficient.
- Do not apply SQL migrations or deploy this branch to production without clinic-owner approval, backup, and staging verification.

## Local quality gates

```bash
npm install --no-audit --no-fund
npx playwright install chromium
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:production
```
