# Silver Oak Dental Clinic — React + Vite migration

The application is moving from a static HTML/CSS/JavaScript page to a React, TypeScript and Vite toolchain.

## Current migration stage

The root entry point is now a Vite/React host. The original prescription application is retained at `legacy.html` as a compatibility runtime while the DOM-coupled clinical workflows are migrated into typed React features. This compatibility stage intentionally keeps existing patient records, browser storage, Supabase access, PDF generation, WhatsApp flow, screen lock, offline behaviour and database schema intact.

**This is not yet the completed component-by-component migration.** Do not remove the legacy runtime until each workflow has a React implementation and equivalent regression coverage.

## Stack

- React 18 + TypeScript
- Vite 6
- Supabase JS client dependency for the upcoming typed data-access layer
- Existing CSS, Open Sans / Spectral typography, color palette and SVG icon sprite retained
- Existing Supabase PostgreSQL schema and RLS migrations retained

## Development

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

## Production build

```bash
npm run typecheck
npm run build
npm run preview
```

Vite builds both the React entry (`index.html`) and the preserved compatibility entry (`legacy.html`). The default relative asset base supports GitHub Pages project paths.

## Migration sequence

1. Establish the React/Vite build and keep the legacy runtime available.
2. Extract typed domain models and local/cloud repository interfaces.
3. Port patient, prescription and settings workflows with parity tests.
4. Port PDF/WhatsApp, reports, screen lock and backup/import workflows.
5. Replace the compatibility host after parity, security and offline checks pass.

Do not change Supabase RLS, schema or local-storage keys as part of the UI migration without a separately reviewed data migration plan.
