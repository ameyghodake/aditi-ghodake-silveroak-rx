# Deployment, release and rollback

## Environments
| | Development | Production |
|---|---|---|
| `config.js` | empty (local mode) or a **separate** Supabase test project | production project URL + publishable key |
| Hosting | `tools/serve.ps1` on localhost | GitHub Pages (`main` branch, root) |
Never point development at the production database. Never put a `service_role` / secret key or database password in any file in this repository.

## First-time production setup
1. Create the Supabase project (SETUP.md steps 1-3), then run `db/migrations/001_initial_schema.sql` and `db/migrations/002_hardening.sql` in the SQL Editor, in that order.
2. Authentication → Sign In / Providers → Email: **untick "Allow new users to sign up"**. Authentication → URL Configuration: set **Site URL** to the hosted address.
3. Put the project URL and publishable key in `config.js` with `allowSignup: false`.
4. Push the repository to GitHub; Settings → Pages → Deploy from branch → `main` / root.
5. Open the site, sign in, go to **Settings**: fill in registration number and clinic phone, set a screen-lock PIN, check **System status**.

## Release checklist (every change)
1. Run the test suite (README). It must say `PASS`.
2. If `db/migrations` changed: run the new migration in Supabase **before** publishing the page that needs it.
3. `git push origin main`; wait ~1 minute for Pages; hard-refresh (Ctrl+F5). The offline shell is network-first, so users get the new version on their next online load.
4. Open Settings → System status: version number is the new one, sync "Healthy".
5. Bump `APP_VERSION` in `js/core.js` and `CACHE` in `sw.js` together when you release.

## Rollback
- **Code:** `git revert <bad-commit>` then `git push origin main` (about 1 minute). Pages serves the previous behaviour; no user data is touched because data lives in Supabase / the browser, not in the site files.
- **Database:** migrations are additive and re-runnable. Rollback statements are at the bottom of `002_hardening.sql`. Records are never hard-deleted (`deleted_at`), and every change is in `audit_log`.
- **Bad data restore:** import a JSON backup (Settings → Export / Import backup). Import adds missing prescriptions and skips duplicates.

## Backups and recovery
- Weekly: Settings → **Export backup** (JSON) and keep it somewhere other than the clinic PC.
- Supabase Free has no point-in-time recovery; Pro includes daily backups. For a real clinic, plan to upgrade.
- Recovery drill (do once): export a backup, import it into a *test* project, confirm counts match.

## Monitoring
- In the app: Settings → System status (version, network, sync health, unsynced count, last error log, "Copy diagnostics").
- Supabase dashboard: Logs → API / Auth for failed requests and logins.
- Email alerts: Supabase → Project Settings → Notifications (usage / outages).

## Known operational limits
- Static hosting cannot send HTTP security headers; the CSP is set in a `<meta>` tag (no `frame-ancestors`).
- Two devices editing the same record offline: last write wins.
- "Opened in WhatsApp" means the chat was opened; WhatsApp does not report delivery to the page.

## React + Vite deployment

The application entry is now built with Vite. GitHub Pages must publish the generated `dist/` artifact; do not use the old “Deploy from branch / root” setting for this version.

1. Merge the React/Vite migration branch into `main` after CI succeeds.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**.
3. The `Deploy GitHub Pages` workflow installs dependencies, type-checks, builds Vite and publishes `dist/`.
4. Open the Pages URL after the workflow completes, then hard-refresh.

The original app remains available at `legacy.html` during the migration. The React entry currently hosts that compatibility runtime so existing patient records and workflows remain available while the features are migrated into React modules.
