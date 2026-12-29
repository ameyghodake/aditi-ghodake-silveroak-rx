# Silver Oak Dental Clinic — Homepage + prescription workspace

The production root is a React + Vite clinic homepage. The same application includes a Prescription Maker workspace that hosts the established clinical prescription desk while its workflows are migrated and verified incrementally.

## Application structure

- **Homepage (/)** — clinic introduction, care approach, and entry point to the clinical workspace.
- **Prescription Maker** — accessible from the main navigation and homepage calls to action. It opens the existing prescription workflow inside the same app shell.
- **Prescription runtime (prescription-runtime.html)** — retained internally for the clinical workflow during the staged migration. The old `legacy.html` URL redirects to the homepage.

The homepage uses the existing Silver Oak identity: deep blue-green, warm ivory, muted sage, Open Sans, Spectral, and the clinic tooth mark. Motion is restrained and respects the operating system's reduced-motion preference.

## Clinical data safety

The prescription maker continues to use the established clinical runtime. Existing patient records, browser storage, Supabase access, PDF generation, WhatsApp flow, screen lock, offline behavior, and database schema are preserved. The homepage does not read or display patient data.

Do not change Supabase RLS, schema, local-storage keys, or service-worker cache behavior as part of homepage or motion work. Never point development at the production database, and never commit a service-role key or database password.

## Stack and quality tooling

- React 18 + TypeScript + Vite 6
- Motion for React (motion/react) with shared timing tokens and a reduced-motion provider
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
```

Playwright tests use synthetic data only. The viewport suite captures screenshots at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, and 2560 px. axe currently records a baseline report; WCAG compliance must not be claimed until findings are triaged and serious/critical issues are gated.

## Motion and migration

See the Motion implementation guide for tokens, variants, reduced-motion policy, and safe animation rules. Do not animate clinical values, patient data, or critical actions in ways that impair comprehension.

The prescription maker remains a compatibility-hosted workflow for now. Migrate each clinical feature into React only after its behavior, keyboard flow, data integrity, offline behavior, and release checks have parity coverage. See the frontend quality gates and deployment guide.
