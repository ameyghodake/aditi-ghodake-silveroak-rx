# Verification

| Check | Result |
|---|---|
| lint, typecheck, build | pass |
| `npm test` (includes legacy, `@visual`, `@a11y`) | 78 passed, run in two shards |
| `npm run test:production` | 6 passed, production spec unchanged |
| Printed prescription vs original `main` (English, Marathi; desktop and phone width; immediate and delayed) | pixel-identical |
| Printed equipment QR label | same layout (code differs with test URL) |
| GitHub Actions | not run |

There are no stored pixel baselines; before/after comparison was by eye.

Changed tests: three attendance tests now pick a name tile instead of a dropdown option.

## Performance
Production preview, 375px, 4x CPU, ~1.6Mbps, 150ms, median of five, original `main` → branch (before the final small fixes):

| Page | LCP | CLS |
|---|---|---|
| Homepage | 2196 → 2172ms | 0.000 → 0.001 |
| Prescription desk | 1424 → 1004ms | 0.001 → 0.000 |

No speed improvement is claimed; the desk difference was not investigated. Built JS+CSS: 656,265 → 685,649 bytes (includes the earlier audit fixes). INP not measured.
