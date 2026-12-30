# Equipment & Asset Intelligence — implementation status

This document records the first independently deployable slice of the equipment-management initiative. It is intentionally separate from the public clinic homepage and from the prescription runtime.

## Delivered in this change

- A noindex private entry at `/equipment.html`; it is a separate Vite build input and is not linked from the public homepage.
- Existing clinic Supabase authentication is reused. Equipment records are queried only after an authenticated session is present.
- Equipment registry with create, read, update, search, status filtering, and an Equipment 360 overview drawer.
- Explicit `OUT_OF_SERVICE` status action; direct restoration to active service is intentionally unavailable until an approved return-to-service workflow exists.
- Stable clinic-unique asset identifiers, manufacturer/model/serial, category/location references, purchase information, notes, and status.
- Additive PostgreSQL migration `003_equipment_asset_management.sql` for clinic-scoped categories, locations, assets, warranties, maintenance plans, work orders, breakdown incidents, calibration records, and append-only activity events.
- Timezone-aware recurrence primitives with month-end clamping and deterministic due-state calculation.
- Playwright coverage for the private entry, responsive sign-in shell, and recurrence calculations.

## Apply the database migration

1. Back up the Supabase project and confirm the target project is the clinic's intended environment.
2. Apply `db/migrations/003_equipment_asset_management.sql` after migrations 001 and 002 in the Supabase SQL editor or through the project's reviewed migration process.
3. Verify the `003_equipment_asset_management` row exists in `public.schema_migrations`.
4. Sign in at `/equipment.html` and register a non-production/test asset first.

The migration is additive. It does not alter patient or prescription tables, existing RLS policies, or existing local-storage keys. Do not apply it to production without the clinic owner's approval and a verified backup.

## Important boundaries — not yet delivered

This is Phase 1 (foundation and equipment registry), not the complete 30-section equipment platform. The schema reserves the core records for later workflows, but this change does not yet ship:

- Maintenance plan authoring UI, idempotent recurring work-order generation, technician assignment, checklist templates, calendar/timeline, or reminders.
- Full breakdown triage/repair workflow, service provider directory, warranty claims, calibration review, QR labels/scanning, document storage, expense analytics, notifications, or AI assistant.
- Fine-grained owner/dentist/assistant/technician/administrator authorization. Current database policies scope records to authenticated clinic members; role-level restrictions must be added before exposing mutation controls to different staff roles.
- Secure private object-storage buckets and upload/download policies.
- End-to-end tests against a provisioned Supabase test project, real authorization tests, migration execution tests, or verified live data persistence.
- Verified regulatory compliance. Records alone do not establish AERB or other regulatory compliance.

## Safety and production requirements for subsequent phases

- Do not infer universal service/calibration intervals. Store manufacturer- and equipment-specific procedures with source documents and review dates.
- A breakdown that presents a safety concern must keep the asset out of service until a separately authorized return-to-service review is recorded. The current manual status control is a foundation only; the approval workflow remains outstanding.
- Keep document objects private. Do not put signed URLs or sensitive metadata in QR codes.
- Generate recurring work orders transactionally with a unique schedule-occurrence key and an idempotent database function/worker. Client-side recurrence helpers alone do not prevent duplicate jobs.
- Add role-aware RLS before enabling broader staff access. Never rely on hiding buttons in the UI as authorization.
- Use a dedicated Supabase staging project for migration, RLS, integration, and concurrency testing before production rollout.

## Local quality gates

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:production
```

CI results for the pull request are authoritative for the commit under review. A successful frontend build does not prove the SQL migration has been applied or that live Supabase workflows are configured.
