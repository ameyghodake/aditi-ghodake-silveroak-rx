# Silver Oak Dental Clinic — Homepage and prescription workspace

The production root is a React + Vite clinic homepage. The Prescription Maker opens the established clinical workspace while its workflows are migrated and verified incrementally.

## Application structure

- `src/App.tsx` — application shell and homepage/workspace navigation.
- `src/components/Brand.tsx` — shared clinic brand lockup.
- `src/pages/HomePage.tsx` — homepage composition.
- `src/pages/home/sections/` — independently maintained homepage sections.
- `src/content/homepage.ts` — typed, reusable homepage copy and content data.
- `src/App.css` — application-wide design tokens, shell, and shared layout styles.
- `src/pages/HomePage.css` — homepage section styles, colocated with the homepage page component.
- `src/motion/Motion.css` — motion primitives and reduced-motion rules, colocated with motion infrastructure.
- React stylesheets use component/page-oriented PascalCase filenames (`App.css`, `HomePage.css`) and are imported by their owning entry modules.
- `css/` — legacy prescription workspace stylesheets, named by responsibility (`base`, `clinical-components`, `workspace-visuals`, `prescription-workspace`, `theme`, `layout`, `accessibility`, `interactions`, and `brand-theme`).
- `public/css/` — generated-build mirror of the legacy workspace stylesheets; keep it synchronized through `tools/sync-legacy-assets.mjs`. These files belong to the existing non-React clinical runtime, not the React component tree.
- `prescription-runtime.html` — preserved clinical prescription runtime.
- `legacy.html` — compatibility redirect to the homepage.

## Homepage content

The homepage introduces the clinic's care philosophy, explains a typical patient journey, provides a practical appointment-preparation checklist, and keeps the clinical prescription workspace clearly separate from patient-facing information.

Clinic contact details, opening hours, booking links, clinician biographies, and specific treatment availability are intentionally not published until verified information is supplied. General patient guidance is informational and does not replace an individual dental assessment. Keyboard users can use the skip-to-content link; interactive controls retain visible focus indicators.

## Clinical data safety

The prescription maker continues to use the established clinical runtime. Existing patient records, browser storage, Supabase access, PDF generation, WhatsApp flow, screen lock, offline behavior, and database schema are preserved. The homepage does not read or display patient data.

Do not change Supabase RLS, schema, local-storage keys, or service-worker cache behavior as part of homepage or motion work. Never point development at the production database, and never commit a service-role key or database password.

## Stack and quality tooling

- React 18 + TypeScript + Vite 6
- Motion for React (`motion/react`) with shared timing tokens and a reduced-motion provider
- ESLint flat configuration
- Playwright Chromium browser tests
- axe-core accessibility baseline reports
- Existing legacy CSS/JS assets and Supabase schema/RLS retained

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
npm run test:production
```

Playwright tests use synthetic data only. The viewport suite captures screenshots at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, and 2560 px. axe currently records a baseline report; WCAG compliance must not be claimed until findings are triaged and serious/critical issues are gated.

## Motion and migration

Motion is restrained and respects the operating system's reduced-motion preference. Do not animate clinical values, patient data, or critical actions in ways that impair comprehension.

The prescription maker remains a compatibility-hosted workflow for now. Migrate each clinical feature into React only after its behavior, keyboard flow, data integrity, offline behavior, and release checks have parity coverage.
