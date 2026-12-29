# Silver Oak Dental Clinic — React + Vite migration

The frontend is being prepared for a safe, incremental migration from the static HTML/CSS/JavaScript clinical application to React, TypeScript, and Vite.

## Production safety status

The production root currently redirects to `legacy.html`. The existing clinical application remains the production runtime while React features are built and verified. The React iframe host is not the production entry. Do not change this redirect until workflow parity, data integrity, offline behavior, and release checks are complete.

**This is not yet a completed React rewrite.** Existing patient records, browser storage, Supabase access, PDF generation, WhatsApp flow, screen lock, offline behavior, and database schema must remain compatible throughout migration.

## Stack and quality tooling

- React 18 + TypeScript + Vite 6
- Motion for React (`motion/react`) with shared timing tokens and a reduced-motion provider
- ESLint flat configuration
- Playwright Chromium browser tests
- axe-core accessibility baseline reports
- Existing CSS, Open Sans / Spectral typography, palette, SVG icon sprite, Supabase schema and RLS retained

## Development

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npx playwright install chromium
npm run dev
```

## Quality gates

```bash
npm run lint
npm run typecheck
npm run test
npm run test:legacy
npm run test:visual
npm run test:a11y
npm run build
```

Playwright tests use synthetic data only. The viewport suite captures screenshots at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, and 2560 px. axe currently records a baseline report; WCAG compliance must not be claimed until findings are triaged and serious/critical issues are gated.

## Motion foundation

See [Motion implementation guide](docs/MOTION_IMPLEMENTATION_GUIDE.md) for tokens, variants, reduced-motion policy, device guidance, and implementation rules. Motion scaffolding is not applied to the legacy clinical runtime.

## Safe migration sequence

1. Keep the production redirect and legacy runtime intact.
2. Define typed clinical domain models and repository interfaces.
3. Port patient, prescription, and settings workflows with parity tests.
4. Port PDF/WhatsApp, reports, lock, offline sync, and backup/restore.
5. Add motion only after each React feature's non-animated behavior and keyboard flow pass.
6. Switch the production entry only after complete parity and release approval.

Do not change Supabase RLS, schema, local-storage keys, service-worker cache behavior, or clinical business logic as part of motion work. See [frontend quality gates](docs/FRONTEND_QUALITY_GATES.md) and [deployment guide](DEPLOY.md).
