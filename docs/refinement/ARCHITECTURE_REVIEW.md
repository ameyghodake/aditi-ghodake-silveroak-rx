# Architecture review

Keep the multi-entry static build with one Supabase backend. Main limitations:
- The prescription runtime shares global scope across ordered scripts; `js/` is copied into committed `public/` copies that had drifted before this change.
- Attendance, equipment and prescriptions each declare their own Supabase client types and membership resolution.
- `clinic_settings.settings` is one JSON column shared by modules (cause of F6).
- Membership is resolved as "first clinic found".
- Large single components (attendance, equipment) and minified-style JSX make review harder.

Suggested, each separately: stop committing the generated `public/js` and `public/css`; share a typed client and membership helper; namespace settings per module.
