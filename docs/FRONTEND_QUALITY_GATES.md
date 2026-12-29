# Frontend quality gates

## Local commands

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint checks on the React/Vite implementation |
| `npm run typecheck` | Strict TypeScript project checks |
| `npm run test` | Playwright browser regression, navigation, responsive and axe baseline |
| `npm run test:legacy` | Existing browser-based clinical regression suite |
| `npm run test:visual` | Required viewport screenshots and overflow checks |
| `npm run test:a11y` | axe accessibility baseline and reduced-motion smoke test |
| `npm run build` | Type-check and production Vite build |

## Browser coverage

The Playwright suite runs Chromium against the Vite development server so the React root and legacy page are both served with their correct module transforms. It uses only the repository's synthetic test fixtures; never place real patient records in screenshots, traces, fixtures, or test output.

The legacy browser suite is retained as the clinical regression gate while the React prescription workflow is hosted inside the app shell. The viewport matrix records screenshots for both the homepage and clinical workspace and detects horizontal overflow.

## Release policy

- CI must pass lint, typecheck, Playwright tests, and production build before a change is merged.
- The GitHub Pages workflow publishes the React homepage and the compatibility clinical runtime together.
- A motion-only change must not change Supabase schema, RLS policies, local-storage keys, service-worker cache semantics, or prescription business rules.
- Keep the homepage as the React production entry; do not replace the compatibility-hosted prescription workflow until the migrated clinical workflows pass parity tests and the production rollback path is verified.
- Performance budgets are targets, not assertions. Record Lighthouse / Web Vitals measurements before claiming LCP, INP, CLS, or frame-rate improvements.
