# Database setup (Supabase) — about 10 minutes

The app has two modes:
- **Local mode** (default): no login, data stays in one browser. This is what runs while `config.js` is empty.
- **Cloud mode**: login + PostgreSQL database. Turns on when you fill in `config.js`.

## 1. Create the project
1. Sign up at supabase.com (free) → **New project**.
2. Name it e.g. `silveroak-rx`, set a strong database password (save it in a password manager), and choose the **Mumbai (ap-south-1)** region so data stays in India.

## 2. Create the tables
1. Open **SQL Editor → New query**.
2. Paste the whole of `db/migrations/001_initial_schema.sql` and press **Run** (new query each time).
3. Then paste `db/migrations/002_hardening.sql` and **Run** (constraints, indexes, append-only audit log). Re-running either is safe for 002; 001 is run once.

## 3. Create the doctor's login
1. **Authentication → Users → Add user → Create new user**.
2. Enter Dr. Aditi's email and a strong password; tick **Auto Confirm User**.
3. **Authentication → Sign In / Providers → Email**: keep "Enable email provider" on. For a clinic, turn **off** "Allow new users to sign up" once the owner exists (and set `allowSignup: false` in `config.js`).

## 4. Connect the app
1. **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
2. Put them in `config.js`:
   ```js
   window.SUPABASE_CONFIG = { url: 'https://xxxx.supabase.co', anon: 'eyJ...', allowSignup: false };
   ```
   Never use the `service_role` key here.
3. In **Authentication → URL Configuration**, set **Site URL** to the address where the app is hosted (needed for the password-reset email).
4. Upload `index.html` and `config.js` together to your host (GitHub Pages / Netlify).

## 5. First sign-in
Open the app → sign in. The clinic is created automatically on first login. If the browser already holds prescriptions from local mode, the app offers to upload them.

## Adding a receptionist or second doctor
1. **Authentication → Users → Invite user** (or add user) — they set a password.
2. **Before they first sign in**, run this in the Supabase SQL Editor (it runs with admin rights, so the `add_member` helper in the schema is not needed):
   ```sql
   insert into public.clinic_members (clinic_id, user_id, role)
   select c.id, u.id, 'staff' from public.clinics c, auth.users u
   where u.email = 'reception@example.com' limit 1;
   ```
   (Only one clinic exists, so this is safe.) If they signed in before being added, they will have an empty clinic of their own: delete that row from `clinic_members` and `clinics`, then run the insert above.

## Backups
Supabase free projects have no automatic point-in-time backup. Either upgrade to Pro (daily backups), or export regularly: **Settings → Export full backup** in the app, and **Database → Backups** in Supabase if available.

## What is stored where
| Table | Contents |
|---|---|
| `clinics`, `clinic_members` | the clinic and who can log in |
| `clinic_settings` | clinic name, doctor, registration no., address |
| `patients` | name, phone, age, gender, allergies |
| `prescriptions` | one row per prescription (medicines as JSON) |
| `audit_log` | automatic record of every create / edit / delete |

Deleting in the app is a "soft delete": the row is kept (with `deleted_at`) so the audit trail stays complete.
