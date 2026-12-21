# Security notes

**Model.** The page is public static code; protection comes from Supabase Auth + Postgres row-level security, not from hiding the page.
The publishable key in `config.js` is designed to be public. It can only do what RLS allows a logged-in clinic member to do.

| Risk | Control |
|---|---|
| Broken access control | RLS on every table, `my_clinic_ids()` scoping, no DELETE policies, `anon` role has no table access, `clinic_id` cannot be changed (trigger) |
| Open registration | Sign-ups off in Supabase and `allowSignup:false`; staff are added by the owner in SQL |
| XSS | All dynamic text goes through `esc()`; CSP `script-src 'self'` + pinned CDN; no inline scripts/handlers (tested) |
| Supply chain | `supabase-js` pinned to an exact version with a SHA-384 SRI hash; icons and app code are local |
| Data tampering | Constraints on lengths/shapes (migration 002), append-only `audit_log` |
| Patient privacy | Consent tick before WhatsApp send, 5-minute PIN screen lock, `noindex`, `no-referrer`, sign-out clears memory + cache |
| Secrets | Only the publishable key is in the repo; never add `service_role`, DB password or personal tokens |
| Availability | Local queue + bounded exponential backoff, offline shell, JSON backups |

**Not covered:** device compromise, a stolen unlocked browser session, WhatsApp's own handling of messages, legal consent records.
Report issues to the clinic owner; rotate the Supabase password/keys if a device is lost.