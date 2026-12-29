# Silver Oak Dentistry — public clinic website and private workspace

The production root is a public, customer-facing React + Vite website for Silver Oak Dentistry in Uran Ishwarpur. It introduces the clinic, explains its care approach, provides patient guidance, and makes verified contact and location details easy to find.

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

## Dental diagnosis and medicine pickers

The diagnosis picker contains 107 selectable terms across restorative dentistry, pulp/periapical disease, periodontal disease, oral medicine, oral surgery, dental trauma, paediatric dentistry, TMJ/occlusion, and prosthetic/implant conditions. It is a convenience list, not an exhaustive ICD/clinical taxonomy or a diagnostic system. Confirm diagnoses with clinical examination, appropriate tests and imaging; suspected potentially malignant lesions and non-healing ulcers require assessment/referral.

The medicine picker contains 12 generic-name/formulation quick-picks from selected Indian oral-health and antimicrobial references: paracetamol, ibuprofen, diclofenac, clove oil, chlorhexidine gluconate mouthwash, povidone-iodine mouthwash, tannic-acid gum paint, 2% topical lignocaine gel, 2% lignocaine injection, amoxicillin, metronidazole, and amoxicillin/clavulanic acid. The list is not a clinic-approved formulary. Selecting an entry adds the name only; every prescribing field remains blank. Antibiotics are grouped separately and flagged because they are not routine treatment for uncomplicated gingivitis or pulpitis; use must follow the current ICMR AMRTG guidance and the patient's clinical assessment.

Reference sources: [MoHFW National Oral Health Programme](https://aam.mohfw.gov.in/download/document/Oral_Health_%28Inner%29-_Brown_%28FINAL%29.pdf), [ICMR AMRTG 2025 – Dental Infections](https://amrtg.icmr.org.in/section-info/16/1), [Indian Dental Association – Dental Emergencies](https://ida.org.in/Membership/Details/Dental-Emergencies), and [NHSRC Oral Care Training Manual](https://www.nhsrcindia.org/sites/default/files/2021-12/Oral%20Care%20Training%20Manual%20for%20CHO.pdf). Marathi labels use Maharashtra Government glossary entries where available, including [dental caries / dental pulp](https://shabdakosh-marathi.maharashtra.gov.in/ananya-glossary/24/D) and [gingivitis](https://shabdakosh-marathi.maharashtra.gov.in/node/187004). Other clinical descriptions are concise explanatory translations and still require review by a Marathi-speaking dental clinician.

## Patient medical record

The patient workspace records allergy status/details, diabetes history, hypertension history, blood pressure (systolic/diastolic in mmHg), blood glucose (Fasting, Random, or 2-hour post-meal in mg/dL), and the most recent HbA1c (%). Measurements are captured with the visit/prescription snapshot and summarized in the patient directory. The measurement timestamp is generated when the visit is saved. Cloud history stores the structured values inside the existing `prescriptions.patient` JSON; the latest known values are reconstructed into the patient profile on sign-in. The existing Supabase patient-table columns are unchanged, so no database migration is required.

Incomplete BP pairs and glucose readings without a reading type are rejected before saving/sharing. The app records values only: it does not diagnose diabetes or hypertension, classify results, decide treatment eligibility, or recommend treatment from thresholds. Clinicians must confirm measurements and interpret them using their practice protocol and the patient's full medical history.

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

The prescription maker remains a compatibility-hosted workflow. The clinical composer adds structured, clinician-entered medication fields while retaining the existing JSON medicine payload shape for historical records. Allergy information is included in the prescription only when explicitly recorded; an unspecified allergy status is omitted from the preview, PDF, and WhatsApp text. An explicit “No known allergies” selection remains visible. Allergy information does not trigger confirmation prompts or block saving, printing, or sharing. A searchable quick-pick catalogue provides 107 curated dental diagnosis terms and 12 generic medicine names. The diagnosis list is broad but not exhaustive or a diagnostic engine. The medicine quick-pick is a starter reference set, not a clinic-approved or live-updated formulary; it inserts the medicine name only and never pre-fills strength, dose, route, frequency, duration, or quantity. No drug-interaction or contraindication service is integrated. The prescribing clinician must verify the indication, medicine, patient-specific suitability, and complete regimen against current guidance and the clinic formulary.

The current PDF generator is still a single tall canvas page, not an A4 paginated document. Prescription signing, immutable versions/amendments, draft autosave, patient 360, and server-enforced role permissions are not implemented. Do not treat this workspace as production-ready clinical software until those workflows and the associated backend controls are implemented and independently validated.

Migrate each clinical feature into React only after its behavior, keyboard flow, data integrity, offline behavior, and release checks have parity coverage.


### Prescription language

The prescription output can be switched between English and Marathi from the visible language selector in the prescription workspace header. The selected language is stored with the prescription and retained in cloud history and backup imports without a database migration. Prescription labels, patient-gender labels, fixed administration-route choices, and built-in patient-advice phrases have Marathi equivalents. Dose and administration-route terminology was checked against the Maharashtra Government pharmacology glossary. Clinician-entered medicine names, strength/dosage values, free-text frequency and duration, diagnosis, and custom advice/instructions remain unchanged to avoid silently altering clinical meaning. The route values are selected from a fixed list and are localized only when rendered; their stored values remain unchanged. Have a Marathi-speaking dental clinician review the final wording before clinical use. Selected diagnosis quick-picks are stored with canonical English and Marathi labels and follow the active output language; custom diagnosis text remains unchanged. Language controls and catalogue pills are rendered by the application and wired to stateful delegated handlers rather than static, unbound markup. The diagnosis and medicine pickers provide category dropdowns and native search suggestions in addition to the selectable quick-pick pills. The clinical workspace does not display external reference links; source citations and maintenance notes are kept in this README.
