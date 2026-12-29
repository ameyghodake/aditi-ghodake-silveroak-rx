# Silver Oak Dentistry — public clinic website and private workspace

The production root is a public, customer-facing React + Vite website for Silver Oak Dentistry in Uran Islampur. It introduces the clinic, explains its care approach, provides patient guidance, and makes verified contact and location details easy to find.

The prescription maker is a separate, sign-in-protected clinical workspace. It is not linked or promoted from the public homepage.

## Application structure

- `src/App.tsx` — public website shell and customer navigation.
- `src/components/Brand.tsx` — shared clinic brand lockup.
- `src/pages/HomePage.tsx` — public homepage composition.
- `src/pages/home/sections/` — independently maintained homepage sections, including clinic care highlights and location/contact details.
- `src/content/homepage.ts` — typed homepage copy and verified clinic listing details.
- `src/App.css` — application-wide design tokens, shell, and shared layout styles.
- `src/pages/HomePage.css` — homepage section styles.
- `src/pages/home/sections/*.css` — styles colocated with their owning React sections.
- `src/motion/` — shared motion policy and timing primitives.
- `css/` — existing clinical workspace stylesheets, named by responsibility.
- `public/css/` — generated-build mirror of clinical workspace stylesheets; synchronize through `tools/sync-legacy-assets.mjs`.
- `prescription-runtime.html` — private clinical workspace entry. It uses the existing Supabase sign-in flow and is marked noindex.
- `legacy.html` — compatibility redirect to the public homepage.

React components use PascalCase filenames. Page and section styles are colocated with their owning components. Clinical runtime assets remain separate until a behavior-preserving React migration is independently designed and tested.

## Public clinic information

The homepage uses the location, phone number, opening hours, and review summary associated with the clinic's public listing. Treatment availability should be confirmed with the clinic; the care highlights are not a complete treatment catalogue. Update the typed values in `src/content/homepage.ts` when clinic details change.

## Clinical data safety

The public homepage does not read or display patient data and contains no link to the clinical workspace. The existing clinical runtime, Supabase sign-in, patient records, browser storage, PDF generation, WhatsApp flow, screen lock, offline behavior, database schema, and row-level security are preserved.

Do not change Supabase RLS, schema, local-storage keys, or clinical data workflows as part of public website work. Never point development at the production database, and never commit a service-role key or database password.

## Stack and quality tooling

- React 18 + TypeScript + Vite 6
- Motion for React (`motion/react`) with reduced-motion support
- ESLint flat configuration
- Playwright Chromium browser tests
- axe-core accessibility baseline reports
- Existing clinical CSS/JS assets and Supabase schema/RLS retained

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

Playwright tests use synthetic data only. The viewport suite captures screenshots across mobile, tablet, desktop, and wide-screen sizes. axe currently records a baseline report; WCAG compliance must not be claimed until findings are triaged and serious/critical issues are gated.

## Motion and migration

Motion is restrained and respects the operating system's reduced-motion preference. Do not animate clinical values, patient data, or critical actions in ways that impair comprehension.

The prescription maker remains a compatibility-hosted workflow. Migrate each clinical feature into React only after its behavior, keyboard flow, data integrity, offline behavior, and release checks have parity coverage.
