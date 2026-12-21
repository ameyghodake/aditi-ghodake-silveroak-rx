-- =====================================================================
-- Silver Oak Dental – prescription app: Supabase / PostgreSQL schema
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to read first: it only creates tables, policies and functions.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tables ----------------------------------------------------
create table public.clinics (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table public.clinic_members (
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  user_id     uuid not null references auth.users(id)     on delete cascade,
  role        text not null default 'staff' check (role in ('owner','doctor','staff')),
  created_at  timestamptz not null default now(),
  primary key (clinic_id, user_id)
);
create index clinic_members_user_idx on public.clinic_members(user_id);

create table public.clinic_settings (
  clinic_id   uuid primary key references public.clinics(id) on delete cascade,
  settings    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create table public.patients (
  id          uuid primary key default gen_random_uuid(),
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  name        text not null,
  phone       text not null default '',
  age         text not null default '',
  gender      text not null default '',
  allergies   text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index patients_clinic_idx on public.patients(clinic_id, created_at) where deleted_at is null;

create table public.prescriptions (
  id          uuid primary key default gen_random_uuid(),
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  patient_id  uuid references public.patients(id),
  rx_time     timestamptz not null default now(),
  patient     jsonb not null,                    -- snapshot of the patient on the day
  diagnosis   text  not null default '',
  meds        jsonb not null default '[]'::jsonb,
  advice      text  not null default '',
  follow_up   date,
  sent        boolean not null default false,    -- WhatsApp chat was opened
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index prescriptions_clinic_time_idx on public.prescriptions(clinic_id, rx_time desc) where deleted_at is null;
create index prescriptions_patient_idx     on public.prescriptions(patient_id);

-- every insert / update / delete is recorded here (medical-record trail)
create table public.audit_log (
  id          bigint generated always as identity primary key,
  clinic_id   uuid,
  table_name  text not null,
  row_id      text,
  action      text not null,
  old_row     jsonb,
  new_row     jsonb,
  actor       uuid,
  at          timestamptz not null default now()
);
create index audit_log_clinic_idx on public.audit_log(clinic_id, at desc);

-- ---------- helper functions ------------------------------------------
create or replace function public.my_clinic_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select clinic_id from public.clinic_members where user_id = auth.uid()
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_row jsonb;
begin
  if tg_op in ('UPDATE','DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT','UPDATE') then v_new := to_jsonb(new); end if;
  v_row := coalesce(v_new, v_old);
  insert into public.audit_log(clinic_id, table_name, row_id, action, old_row, new_row, actor)
  values ((v_row->>'clinic_id')::uuid, tg_table_name,
          coalesce(v_row->>'id', v_row->>'clinic_id'), tg_op, v_old, v_new, auth.uid());
  return null;
end $$;

-- first sign-in of the clinic owner creates the clinic (or returns the existing one)
create or replace function public.bootstrap_clinic(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select clinic_id into cid from public.clinic_members
   where user_id = auth.uid() order by created_at limit 1;
  if cid is null then
    insert into public.clinics(name) values (coalesce(nullif(p_name,''),'My Clinic')) returning id into cid;
    insert into public.clinic_members(clinic_id, user_id, role) values (cid, auth.uid(), 'owner');
    insert into public.clinic_settings(clinic_id) values (cid);
  end if;
  return cid;
end $$;

-- owner adds a receptionist / second doctor who already has a login:
--   select public.add_member('reception@example.com', 'staff');
create or replace function public.add_member(p_email text, p_role text default 'staff')
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; uid uuid;
begin
  select clinic_id into cid from public.clinic_members where user_id = auth.uid() and role = 'owner' limit 1;
  if cid is null then raise exception 'only a clinic owner can add members'; end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'no login exists for that email - invite them under Authentication > Users first'; end if;
  insert into public.clinic_members(clinic_id, user_id, role) values (cid, uid, p_role) on conflict do nothing;
end $$;

-- ---------- triggers --------------------------------------------------
create trigger patients_touch      before update on public.patients       for each row execute function public.touch_updated_at();
create trigger prescriptions_touch before update on public.prescriptions  for each row execute function public.touch_updated_at();
create trigger settings_touch      before update on public.clinic_settings for each row execute function public.touch_updated_at();

create trigger patients_audit      after insert or update or delete on public.patients        for each row execute function public.audit_row();
create trigger prescriptions_audit after insert or update or delete on public.prescriptions   for each row execute function public.audit_row();
create trigger settings_audit      after insert or update or delete on public.clinic_settings for each row execute function public.audit_row();

-- ---------- row-level security ---------------------------------------
alter table public.clinics          enable row level security;
alter table public.clinic_members   enable row level security;
alter table public.clinic_settings  enable row level security;
alter table public.patients         enable row level security;
alter table public.prescriptions    enable row level security;
alter table public.audit_log        enable row level security;

create policy clinics_select  on public.clinics         for select to authenticated using (id in (select public.my_clinic_ids()));
create policy members_select  on public.clinic_members  for select to authenticated using (clinic_id in (select public.my_clinic_ids()));

create policy settings_select on public.clinic_settings for select to authenticated using (clinic_id in (select public.my_clinic_ids()));
create policy settings_insert on public.clinic_settings for insert to authenticated with check (clinic_id in (select public.my_clinic_ids()));
create policy settings_update on public.clinic_settings for update to authenticated using (clinic_id in (select public.my_clinic_ids())) with check (clinic_id in (select public.my_clinic_ids()));

create policy patients_select on public.patients for select to authenticated using (clinic_id in (select public.my_clinic_ids()));
create policy patients_insert on public.patients for insert to authenticated with check (clinic_id in (select public.my_clinic_ids()));
create policy patients_update on public.patients for update to authenticated using (clinic_id in (select public.my_clinic_ids())) with check (clinic_id in (select public.my_clinic_ids()));

create policy rx_select on public.prescriptions for select to authenticated using (clinic_id in (select public.my_clinic_ids()));
create policy rx_insert on public.prescriptions for insert to authenticated with check (clinic_id in (select public.my_clinic_ids()));
create policy rx_update on public.prescriptions for update to authenticated using (clinic_id in (select public.my_clinic_ids())) with check (clinic_id in (select public.my_clinic_ids()));

create policy audit_select on public.audit_log for select to authenticated using (clinic_id in (select public.my_clinic_ids()));

-- No DELETE policies on purpose: records are soft-deleted (deleted_at) and kept for the audit trail.

-- ---------- permissions ----------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated;
grant select on public.clinics, public.clinic_members, public.audit_log to authenticated;
grant select, insert, update on public.clinic_settings, public.patients, public.prescriptions to authenticated;
grant execute on function public.my_clinic_ids()              to authenticated;
grant execute on function public.bootstrap_clinic(text)       to authenticated;
grant execute on function public.add_member(text, text)       to authenticated;
