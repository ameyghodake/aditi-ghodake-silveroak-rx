# Deployment, release and rollback

## Environments

| | Development | Production |
|---|---|---|
| config.js | empty (local mode) or a separate Supabase test project | production project URL + publishable key |
| Hosting | local Vite | GitHub Pages via Actions |

Never point development at the production database. Never put a service_role / secret key or database password in this repository.

## First-time production setup

1. Create the Supabase project (SETUP.md steps 1–3), then run the database migrations in order.
2. Disable public sign-ups in Supabase Auth and set the hosted address as the Site URL.
3. Put the project URL and publishable key in config.js with allowSignup: false.
4. Configure GitHub Pages to use GitHub Actions.
5. Open the hosted site. Confirm the homepage loads, open Prescription Maker, sign in, and verify Settings → System status.

## Release checklist

1. Run npm run lint, npm run typecheck, npm run test, and npm run build; require green CI.
2. If db/migrations changed, review and apply the migration before publishing code that depends on it.
3. Confirm the Pages workflow deployed the expected commit.
4. Hard-refresh the hosted homepage; verify navigation into the prescription maker and the clinical workflows.
5. Bump APP_VERSION in js/core.js and CACHE in sw.js together when releasing a legacy-runtime change.

## Rollback

- Code: git revert the bad commit and push; confirm Pages redeploys the reverted commit.
- Database: use only the reviewed migration rollback procedure. Never assume a UI rollback reverses data changes.
- Restore a JSON backup through Settings → Export / Import backup after validating it in a test project.

## Backups and recovery

- Export a JSON backup regularly and store it away from the clinic workstation.
- Test restore into a non-production Supabase project.
- Verify patient and prescription counts and representative records after restore.

## Monitoring

- In-app Settings → System status: version, network, sync health, unsynced count, and diagnostics.
- Supabase dashboard: API and Auth logs.
- Review sync errors and offline queues before closing a release.

## React + motion migration status

The React/Vite homepage is the production root. The Prescription Maker is available within the same app shell and currently hosts the established clinical runtime from legacy.html to preserve clinical behavior during the staged migration. The legacy page is not the root landing page.

The CI workflow runs lint, TypeScript checks, Playwright regression/responsive/accessibility-baseline tests, and a production build. The axe scan is currently report-only so existing issues can be triaged without masking the baseline; WCAG 2.2 AA compliance is not yet certified.

## Operational limits

- Static hosting cannot send HTTP security headers; the application uses a CSP meta policy.
- Two devices editing the same record offline may still follow the legacy last-write-wins behavior.
- Opening WhatsApp is not proof of message delivery.
