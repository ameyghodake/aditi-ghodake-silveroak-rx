# System audit (1 January 2027, base commit daa6720)

Method: source and SQL reading, the existing test suite, SQL probes on local PostgreSQL 16, and an axe/overflow/performance sweep in Chromium. No live Supabase project was signed into. Files not listed were not necessarily reviewed line by line, in particular parts of `EquipmentOperations.tsx`, the CSS and the public site components.

P0 safety/data integrity, P1 broken essential flow, P2 inconsistency, P3 polish.

## Fixed
| ID | Sev | Workspace | Problem / root cause | Evidence | Fix (files) | Regression risk | Verification |
|---|---|---|---|---|---|---|---|
| F1 | P0 | Equipment DB | Out-of-service asset could return to ACTIVE without approval via an intermediate status; trigger checked only the direct transition | SQL probe | `db/migrations/006` (**not applied to any live database**) | Assets that ever left out-of-service without an approval now need one on next activation | `db/tests/006` fails before, passes after |
| F2 | P0 | Prescription | Typing a returning patient with a blank allergy field erased the recorded allergy | Test | `js/form.js`, `js/send.js`: restore and ask for review; "None" records no allergy | Extra stop before save | e2e |
| F3 | P0 | Prescription | Save PDF and Print skipped the allergy confirmation; Send saved the record before asking; "allergic to amoxicillin" was not matched | Code, test | `js/send.js`, `js/core.js` | More confirmations | e2e |
| F4 | P0 | Prescription | Removing medicines quickly removed the wrong row (stale index) | Test | `js/form.js` | Low | e2e |
| F5 | P0 | Prescription | Local save errors swallowed; unreadable stored data overwritten by next save | Code, test | `js/core.js` | Low | e2e for corrupt data; quota path not tested |
| F6 | P0 | Prescription sync | Saving clinic settings replaced the shared JSON, overwriting attendance hours | Test | `js/cloud.js` | One extra read | e2e with stub client |
| F7 | P0 | Prescription sync | Patient deleted before first sync left a prescription referencing a missing row, blocking all later sync | Schema FK, test | `js/cloud.js` | Low | e2e with stub client |
| F8 | P1 | Attendance | Each retry used a new request ID, so a lost response could turn check-in into check-out | Test | Reuse ID for 2 minutes | A genuine second tap after a failed response within 2 minutes repeats the first result | e2e |
| F9 | P1 | Attendance | Any kiosk load error, including offline, deleted the pairing token | Test | Remove only on invalid/revoked; Try again button | Depends on the server message text | e2e |
| F10 | P1 | Equipment | CSV import rejected every date (double-escaped regex) | Test | regex | Low | e2e |
| F11 | P1 | Offline | Service worker precache omitted `js/language.js` | Code | `sw.js`, cache version bumped | Low | Not tested offline |
| F12 | P2 | Equipment | Inventory export began with the literal text `\uFEFF` | Code | escape | Low | Code review |
| F13 | P2 | All CSV | Formula injection in exports | Test | Prefix `'`; importer strips it | Exported text cells starting `=+-@` show a quote | e2e (equipment); prescription report export not tested |
| F14 | P2 | Equipment | Warranty/contract shown expired on its last day; "today" was yesterday before 05:30 IST | Code, unit test | `utils/dates.ts` | Low | unit |
| F15 | P2 | Attendance | Return from a break counted as a late arrival; calendar opened on the 1st; revoke failure was silent; tablet disconnect had no confirmation | Code | `AttendanceWorkspace.tsx` | Low | Existing tests only |
| F16 | P2 | Public site | Small text at 2.85–4.05:1 contrast | axe | Darkened same hues | Slight visual change | e2e, screenshot |
| F17 | P2 | Prescription | Chips could exceed database field limits; non-Latin names all became `patient.pdf`; malformed backup could replace local data | Code | `form.js`, `pdf.js`, `lock.js` | Low | Not separately tested |

## Open
| ID | Sev | Finding | Recommendation | How to verify |
|---|---|---|---|---|
| O1 | P1 | A forgotten check-out is closed by the next day's tap, which then records no check-in | Agree a cut-off rule, then a migration that leaves the old session for owner correction | SQL test across two days |
| O2 | P1 | Cloud sync is last-write-wins across devices | Send `updated_at` and reject stale writes | Two-device staging test |
| O3 | P1 | Two tabs share one local cache; the later save can drop the other tab's unsynced work | Merge on the `storage` event, or warn on a second tab | Two-tab test |
| O4 | P1 | Cloud mode cannot open from cold while offline | Design offline session and data loading | Offline reload on staging |
| O5 | P1 | Signup is hidden only in the UI, and `bootstrap_clinic` creates a clinic for any authenticated user | **Check that signups are disabled in the Supabase dashboard** | Dashboard |
| O6 | P2 | One invalid or over-length record (e.g. from import) still blocks the sync batch | Validate on import; isolate failing rows | Staging |
| O7 | P2 | Pressing save again creates a duplicate prescription | Detect unchanged form | e2e |
| O8 | P2 | No patient edit screen; same name with no phone merges two people | Add edit flow; require phone or confirm match | e2e |
| O9 | P2 | Equipment queries cap at 500 rows without ordering, so cost totals can be silently short | Paginate or aggregate in SQL | Seed >500 rows |
| O10 | P2 | Work order and checklist are saved non-atomically; an assignee may update any column of their order | RPC; column-level guard | SQL test |
| O11 | P2 | Screen lock has no attempt limit | Back-off | e2e |
| O12 | P2 | Absence count has no weekly off or holidays | Add clinic calendar | — |
