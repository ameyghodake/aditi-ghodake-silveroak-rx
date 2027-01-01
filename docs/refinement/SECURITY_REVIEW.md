# Security review

Verified on local PostgreSQL: migrations 001–005 apply; existing equipment and attendance smoke tests pass (tenant isolation, kiosk security); direct return-to-service without approval is rejected. Seen in code: RLS on the reviewed tables, kiosk tokens and PINs stored hashed, PIN attempts rate-limited, private equipment bucket with 60-second signed URLs, CDN script pinned with integrity hash, publishable key only in `config.js`. `npm audit`: 0 vulnerabilities.

Fixed: F1 (approval bypass), F13 (CSV formula injection).

Open: O5 (confirm signups are disabled); every clinic member, including `staff`, can change patients, prescriptions and clinic settings; the local cache holds patient data unencrypted on the device; the screen lock is a convenience, not a security boundary. Not tested: live RLS with role accounts, Storage access, password recovery, session expiry.
