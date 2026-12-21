-- =====================================================================
-- 002_hardening.sql  (run AFTER 001_initial_schema.sql)
-- Adds data-integrity constraints, indexes, an immutable audit log and a
-- migration ledger. SAFE for existing data: new constraints are created
-- NOT VALID (enforced for new/changed rows, existing rows are not rewritten),
-- nothing is dropped, and every statement can be re-run.
-- Supabase -> SQL Editor -> New query -> paste -> Run.
-- =====================================================================

-- ---------- migration ledger -------------------------------------------
create table if not exists public.schema_migrations (
  version     text primary key,
  applied_at  timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;   -- no policies: invisible to the app
insert into public.schema_migrations(version) values ('001_initial_schema') on conflict do nothing;

-- ---------- integrity constraints (NOT VALID = do not re-check old rows) -
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'patients_name_chk') then
    alter table public.patients add constraint patients_name_chk
      check (length(btrim(name)) between 1 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'patients_phone_chk') then
    alter table public.patients add constraint patients_phone_chk
      check (length(phone) <= 30) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'patients_text_len_chk') then
    alter table public.patients add constraint patients_text_len_chk
      check (length(age) <= 10 and length(gender) <= 20 and length(allergies) <= 500) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'rx_meds_array_chk') then
    alter table public.prescriptions add constraint rx_meds_array_chk
      check (jsonb_typeof(meds) = 'array' and jsonb_array_length(meds) between 1 and 100) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'rx_patient_obj_chk') then
    alter table public.prescriptions add constraint rx_patient_obj_chk
      check (jsonb_typeof(patient) = 'object') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'rx_text_len_chk') then
    alter table public.prescriptions add constraint rx_text_len_chk
      check (length(diagnosis) <= 500 and length(advice) <= 4000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'settings_size_chk') then
    alter table public.clinic_settings add constraint settings_size_chk
      check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 20000) not valid;
  end if;
end $$;

-- ---------- a row can never be moved to another clinic -----------------
create or replace function public.lock_clinic_id()
returns trigger language plpgsql as $$
begin
  if new.clinic_id is distinct from old.clinic_id then
    raise exception 'clinic_id cannot be changed';
  end if;
  return new;
end $$;
drop trigger if exists patients_lock_clinic on public.patients;
create trigger patients_lock_clinic before update on public.patients       for each row execute function public.lock_clinic_id();
drop trigger if exists rx_lock_clinic on public.prescriptions;
create trigger rx_lock_clinic       before update on public.prescriptions  for each row execute function public.lock_clinic_id();

-- ---------- indexes for the queries the app actually runs ---------------
create index if not exists patients_clinic_phone_idx on public.patients(clinic_id, phone) where deleted_at is null;
create index if not exists rx_clinic_followup_idx   on public.prescriptions(clinic_id, follow_up) where deleted_at is null and follow_up is not null;
create index if not exists rx_created_by_idx        on public.prescriptions(created_by);

-- ---------- audit log is append-only for everyone (even the owner) ------
revoke insert, update, delete, truncate on public.audit_log from authenticated, anon;

-- ---------- ledger ------------------------------------------------------
insert into public.schema_migrations(version) values ('002_hardening') on conflict do nothing;

-- ---------- how to check it worked -------------------------------------
--   select * from public.schema_migrations;
--   select conname from pg_constraint where conname like '%_chk' and connamespace = 'public'::regnamespace;
-- ---------- how to roll back (only if something misbehaves) -------------
--   alter table public.patients drop constraint if exists patients_name_chk, drop constraint if exists patients_phone_chk, drop constraint if exists patients_text_len_chk;
--   alter table public.prescriptions drop constraint if exists rx_meds_array_chk, drop constraint if exists rx_patient_obj_chk, drop constraint if exists rx_text_len_chk;
--   alter table public.clinic_settings drop constraint if exists settings_size_chk;
--   drop trigger if exists patients_lock_clinic on public.patients;  drop trigger if exists rx_lock_clinic on public.prescriptions;