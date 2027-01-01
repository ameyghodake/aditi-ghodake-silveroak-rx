# Functionality matrix

"Browser" means Playwright with local mode or a mocked Supabase client. That does not prove behaviour against a real project.

| Flow | Browser | SQL (local PG16) | Still needs staging or a device |
|---|---|---|---|
| Patient search, prescription entry, languages | Yes (legacy suite) | — | — |
| Allergy handling, medicine removal | Yes | — | Clinician review of rules |
| Save / send / print | Partly (guards) | — | Real PDF, printer, WhatsApp |
| Cloud sync, retry, soft delete | Stubbed client, partial | Schema applies | Real network loss, two devices |
| Backup / restore | Legacy suite, partial | — | Real backup file |
| Kiosk check-in/out, retry, offline | Yes (mock) | Yes | Real tablet |
| Leave, corrections, owner isolation | Partly | Yes | Staging roles |
| Equipment register, work order, breakdown, CSV import | Yes (mock) | Yes | — |
| Return to service | Mock UI | Yes, including 006 | Apply 006 on staging |
| Documents and signed URLs | Mock only | Policies applied | Real Storage |
| QR scan | Label generation only | — | Camera |
| Public site navigation and contact | Yes | — | — |
| Password recovery, session expiry | No | — | Staging |
