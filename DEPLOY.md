# Deployment, release and rollback

## Environments

| | Development | Production |
|---|---|---|
| `config.js` | empty (local mode) or a separate Supabase test project | production project URL + publishable key |
| Hosting | local static server / Vite | GitHub Pages via Actions |

Never point development at the production database. Never put a `service_role` / secret key or database password in this repository.

## First-time production setup

1. Create the Supabase project (SETUP.md steps 1–3), then run `db/migrations/001_initial_schema.sql` and `db/migrations/002_hardening.sql` in order.
2. Disable public sign-ups in Supabase Auth and set the hosted address as the Site URL.
3. Put the project URL and publishable key in `config.js` with `allowSignup: false`.
4. Configure GitHub Pages to use **GitHub Actions**.
5. Open the hosted site, sign in, and verify Settings → System status.

## Release checklist

1. Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; require green CI.
2. If `db/migrations` changed, review and apply the migration before publishing code that depends on it.
3. Confirm the Pages workflow deployed the expected commit.
4. Hard-refresh the hosted app and verify the clinical workflows and system status.
5. Bump `APP_VERSION` in `js/core.js` and `CACHE` in `sw.js` together when releasing a legacy-runtime change.

## Rollback

- Code: `git revert <bad-commit>` and push; confirm Pages redeploys the reverted commit.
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

The React/Vite toolchain, Motion for React tokens/provider, linting, Playwright, and axe baseline tooling are being prepared incrementally. The live `index.html` intentionally redirects to `legacy.html`; do not switch it to the React root until all clinical workflows have parity coverage and offline, security, data-integrity, and accessibility checks pass.

The CI workflow runs lint, TypeScript checks, Playwright regression/responsive/accessibility-baseline tests, and a production build. The axe scan is currently report-only so existing issues can be triaged without masking the baseline; WCAG 2.2 AA compliance is not yet certified.

## Operational limits

- Static hosting cannot send HTTP security headers; the application uses a CSP meta policy.
- Two devices editing the same record offline may still follow the legacy last-write-wins behavior.
- Opening WhatsApp is not proof of message delivery.
