# Test results (local container, Node 22.24, Chromium, PostgreSQL 16)

| Check | Before | After |
|---|---|---|
| lint, typecheck, build | pass | pass |
| `npm test` | 59 passed | 70 passed |
| `npm run test:production` | not run | 6 passed |
| SQL smoke 004, 005 | pass | pass |
| SQL smoke 006 | fails (bypass) | pass |
| New tests against old code | — | 10 fail as expected (the date-helper test passes because its helper was copied in) |

`test:legacy`, `test:visual` and `test:a11y` are subsets of `npm test`.

Performance, production preview, 375 px, 4x CPU, ~1.6 Mbps, 150 ms latency, single run:

| Page | LCP before → after | CLS before → after |
|---|---|---|
| Homepage | 2.44 s → 2.43 s | ~0 → ~0 |
| Prescription desk (local mode) | 1.52 s → 1.47 s | 0.001 → 0.001 |

No performance work was done; differences are noise. The homepage is close to the 2.5 s limit. INP was not measured. GitHub Actions has not run on this branch.
