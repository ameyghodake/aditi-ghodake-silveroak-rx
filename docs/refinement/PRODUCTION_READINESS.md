# Production readiness

**Not declared production-ready.** Several gates lack live evidence.

| Gate | State |
|---|---|
| Functionality | Partial: mocked and local only |
| Data integrity | Improved; O2, O3 open |
| Security | Partial: O5 unverified; no live role testing |
| UI/UX, responsiveness | Automated checks only |
| Accessibility | axe only; no assistive-technology pass |
| Performance | Homepage LCP borderline; INP unmeasured |
| Reliability | Offline cold start (O4) open |
| Maintainability, scalability | See architecture review |
| Testing | Good local coverage; no staging suite |
| Deployment | Merging to `main` deploys GitHub Pages; database migrations are manual |

## Before merging
1. Apply `006_return_to_service_guard.sql` on staging, run `db/tests/006` on a disposable database, then apply to production. Rollback: re-run 004.
2. Have the clinician approve the allergy confirmations, the "None" convention and the allergy wording.
3. Confirm Supabase signups are disabled.
4. On staging: sign in, save a prescription offline and reconnect, change clinic settings and check attendance hours survive, check in on the real tablet.
