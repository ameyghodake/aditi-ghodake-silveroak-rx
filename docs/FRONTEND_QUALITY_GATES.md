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

The Playwright suite runs Chromium against a local static server. It uses only the repository's synthetic test fixtures; never place real patient records in screenshots, traces, fixtures, or test output.

The legacy browser suite is retained as the clinical regression gate while the React port is incomplete. The viewport matrix records screenshots for the current workspace and detects horizontal overflow.

## Release policy

- CI must pass lint, typecheck, Playwright tests, and production build before a change is merged.
- The GitHub Pages workflow continues to publish the existing production entry and compatibility runtime.
- A motion-only change must not change Supabase schema, RLS policies, local-storage keys, service-worker cache semantics, or prescription business rules.
- Do not switch `index.html` to the React app until the migrated workflows pass parity tests and the production rollback path is verified.
- Performance budgets are targets, not assertions. Record Lighthouse / Web Vitals measurements before claiming LCP, INP, CLS, or frame-rate improvements.
