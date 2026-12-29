# Silver Oak Dentistry — public clinic website and private workspace

The production root is a public, customer-facing React + Vite website for Silver Oak Dentistry in Uran Islampur. It introduces the clinic, explains its care approach, provides patient guidance, and makes verified contact and location details easy to find.

The prescription maker is a separate, sign-in-protected clinical workspace. Staff can reach it through the discreet Staff workspace link in the public website footer; it is not presented as a patient-facing feature.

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

The public homepage does not read or display patient data. The staff workspace is a separate static entry protected by Supabase Auth and database row-level security; its URL is not an access-control boundary. The existing clinical runtime, patient records, browser storage, PDF generation, WhatsApp flow, screen lock, offline behavior, database schema, and row-level security remain the foundation.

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

The prescription maker remains a compatibility-hosted workflow. The first clinical increment adds structured, clinician-entered medication fields and optional allergy information while retaining the existing JSON medicine payload shape for historical records. Allergy information is included in the prescription only when explicitly recorded; an unspecified allergy status is omitted from the preview, PDF, and WhatsApp text. An explicit “No known allergies” selection remains visible. Allergy information does not trigger confirmation prompts or block saving, printing, or sharing. No verified medication catalogue or drug-interaction service is integrated; medication selection and clinical decisions remain with the prescribing clinician.

The current PDF generator is still a single tall canvas page, not an A4 paginated document. Prescription signing, immutable versions/amendments, draft autosave, patient 360, and server-enforced role permissions are not implemented. Do not treat this workspace as production-ready clinical software until those workflows and the associated backend controls are implemented and independently validated.

Migrate each clinical feature into React only after its behavior, keyboard flow, data integrity, offline behavior, and release checks have parity coverage.


### Prescription language

The prescription output can be switched between English and Marathi from the language buttons above the live preview. The selected language is stored with the prescription and retained in cloud history and backup imports without a database migration. Section labels, patient-gender labels, the built-in administration-route choices, and standard patient-advice phrases have Marathi equivalents. Dose and administration-route terms were checked against the Maharashtra Government pharmacology glossary. Medicine names, strengths, dosages, frequency/duration values, diagnosis, and custom clinician-entered advice/instructions remain unchanged to avoid silently altering clinical meaning. Medicine names, strengths, dosages, diagnosis, route/frequency values, and custom clinician-entered advice/instructions remain unchanged. Review the Marathi wording and the final prescription with the prescribing clinician before issuing it.
