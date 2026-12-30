-- Silver Oak Dentistry: Equipment & Asset Intelligence foundation.
-- Apply after 001_initial_schema.sql and 002_hardening.sql.
-- Additive migration: existing patient and prescription tables are untouched.

create table if not exists public.equipment_categories (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (clinic_id, name),
  unique (clinic_id, id)
);

create table if not exists public.equipment_locations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (clinic_id, name),
  unique (clinic_id, id)
);

create table if not exists public.equipment_assets (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  asset_code text not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  category_id uuid,
  location_id uuid,
  manufacturer text not null default '',
  model text not null default '',
  serial_number text not null default '',
  purchase_date date,
  purchase_cost numeric(12,2) check (purchase_cost is null or purchase_cost >= 0),
  commissioned_on date,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','OUT_OF_SERVICE','UNDER_MAINTENANCE','RETIRED')),
  notes text not null default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (clinic_id, asset_code),
  unique (clinic_id, id),
  foreign key (clinic_id, category_id) references public.equipment_categories(clinic_id, id),
  foreign key (clinic_id, location_id) references public.equipment_locations(clinic_id, id),
  check (length(asset_code) between 2 and 40),
  check (length(serial_number) <= 120),
  check (length(notes) <= 4000)
);

create table if not exists public.equipment_warranties (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  provider text not null default '',
  warranty_type text not null default 'MANUFACTURER',
  starts_on date,
  ends_on date,
  covered_components text not null default '',
  exclusions text not null default '',
  certificate_path text,
  created_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create table if not exists public.equipment_maintenance_plans (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 160),
  maintenance_type text not null default 'PREVENTIVE',
  recurrence_unit text not null check (recurrence_unit in ('DAY','WEEK','MONTH','YEAR','USAGE')),
  recurrence_interval integer not null default 1 check (recurrence_interval between 1 and 3650),
  next_due_at timestamptz,
  timezone text not null default 'Asia/Kolkata',
  enabled boolean not null default true,
  instructions text not null default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, id),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id)
);

create table if not exists public.equipment_work_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  plan_id uuid,
  work_order_code text not null,
  title text not null,
  work_type text not null default 'PREVENTIVE',
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED','DUE_SOON','OVERDUE','IN_PROGRESS','COMPLETED','CANCELLED')),
  priority text not null default 'MEDIUM' check (priority in ('LOW','MEDIUM','HIGH','CRITICAL')),
  scheduled_at timestamptz not null,
  assigned_to uuid references auth.users(id),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 10080),
  instructions text not null default '',
  completed_at timestamptz,
  completed_by uuid references auth.users(id),
  completion_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  foreign key (clinic_id, plan_id) references public.equipment_maintenance_plans(clinic_id, id),
  unique (clinic_id, work_order_code),
  unique (clinic_id, id)
);

create table if not exists public.equipment_breakdown_incidents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  ticket_code text not null,
  category text not null default 'OTHER',
  description text not null check (length(btrim(description)) between 1 and 4000),
  severity text not null default 'MEDIUM' check (severity in ('LOW','MEDIUM','HIGH','CRITICAL')),
  status text not null default 'REPORTED' check (status in ('REPORTED','TRIAGED','ASSIGNED','IN_REPAIR','AWAITING_PARTS','READY_FOR_VERIFICATION','RESOLVED','CLOSED')),
  usability text not null default 'UNKNOWN' check (usability in ('USABLE','LIMITED','OUT_OF_SERVICE','UNKNOWN')),
  discovered_at timestamptz not null default now(),
  reported_by uuid default auth.uid(),
  assigned_to uuid references auth.users(id),
  immediate_action text not null default '',
  resolution_notes text not null default '',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  unique (clinic_id, ticket_code)
);

create table if not exists public.equipment_calibration_records (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  calibration_type text not null,
  performed_at date,
  due_at date,
  provider text not null default '',
  certificate_number text not null default '',
  result text not null default 'PENDING' check (result in ('PASS','FAIL','PENDING','NOT_APPLICABLE')),
  reviewer_id uuid references auth.users(id),
  certificate_path text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  check (due_at is null or performed_at is null or due_at >= performed_at)
);

create table if not exists public.equipment_activity_log (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  equipment_id uuid,
  actor uuid default auth.uid(),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id)
);

create index if not exists equipment_assets_clinic_status_idx on public.equipment_assets(clinic_id, status) where deleted_at is null;
create index if not exists equipment_assets_category_idx on public.equipment_assets(clinic_id, category_id) where deleted_at is null;
create index if not exists equipment_work_orders_due_idx on public.equipment_work_orders(clinic_id, scheduled_at, status);
create index if not exists equipment_incidents_status_idx on public.equipment_breakdown_incidents(clinic_id, status, severity);
create index if not exists equipment_calibration_due_idx on public.equipment_calibration_records(clinic_id, due_at);

create or replace function public.equipment_touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['equipment_assets','equipment_maintenance_plans','equipment_work_orders','equipment_breakdown_incidents'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.equipment_touch_updated_at()', t, t);
  end loop;
end $$;

-- Read access is clinic-scoped. Administrative writes are owner-only.
-- Doctors and assistants can report incidents; only the owner or original reporter
-- can update an incident. There is deliberately no delete policy for audit-sensitive data.
alter table public.equipment_categories enable row level security;
alter table public.equipment_locations enable row level security;
alter table public.equipment_assets enable row level security;
alter table public.equipment_warranties enable row level security;
alter table public.equipment_maintenance_plans enable row level security;
alter table public.equipment_work_orders enable row level security;
alter table public.equipment_breakdown_incidents enable row level security;
alter table public.equipment_calibration_records enable row level security;
alter table public.equipment_activity_log enable row level security;

do $$ declare t text; begin
  foreach t in array array[
    'equipment_categories','equipment_locations','equipment_assets','equipment_warranties',
    'equipment_maintenance_plans','equipment_work_orders','equipment_breakdown_incidents',
    'equipment_calibration_records','equipment_activity_log'
  ] loop
    execute format('drop policy if exists %I_clinic_member on public.%I', t, t);
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format(
      'create policy %I_select on public.%I for select to authenticated using (clinic_id in (select public.my_clinic_ids()))',
      t, t
    );
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array[
    'equipment_categories','equipment_locations','equipment_assets','equipment_warranties',
    'equipment_maintenance_plans','equipment_work_orders','equipment_calibration_records'
  ] loop
    execute format('drop policy if exists %I_owner_insert on public.%I', t, t);
    execute format('drop policy if exists %I_owner_update on public.%I', t, t);
    execute format(
      'create policy %I_owner_insert on public.%I for insert to authenticated with check (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role = ''owner''))',
      t, t, t
    );
    execute format(
      'create policy %I_owner_update on public.%I for update to authenticated using (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role = ''owner'')) with check (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role = ''owner''))',
      t, t, t, t
    );
  end loop;
end $$;

drop policy if exists equipment_breakdown_incidents_report on public.equipment_breakdown_incidents;
create policy equipment_breakdown_incidents_report on public.equipment_breakdown_incidents
  for insert to authenticated
  with check (clinic_id in (select public.my_clinic_ids()) and reported_by = auth.uid());

drop policy if exists equipment_breakdown_incidents_update on public.equipment_breakdown_incidents;
create policy equipment_breakdown_incidents_update on public.equipment_breakdown_incidents
  for update to authenticated
  using (
    clinic_id in (select public.my_clinic_ids()) and (
      reported_by = auth.uid() or exists (
        select 1 from public.clinic_members m
        where m.clinic_id = equipment_breakdown_incidents.clinic_id
          and m.user_id = auth.uid() and m.role = 'owner'
      )
    )
  )
  with check (clinic_id in (select public.my_clinic_ids()));

drop policy if exists equipment_activity_log_append on public.equipment_activity_log;
create policy equipment_activity_log_append on public.equipment_activity_log
  for insert to authenticated with check (clinic_id in (select public.my_clinic_ids()));

-- Explicit table permissions are required in addition to RLS policies.
-- These grants are clinic-scoped by the policies above; no DELETE permission is given.
grant select on public.equipment_categories,public.equipment_locations,public.equipment_assets,
  public.equipment_warranties,public.equipment_maintenance_plans,public.equipment_work_orders,
  public.equipment_breakdown_incidents,public.equipment_calibration_records,public.equipment_activity_log
  to authenticated;
grant insert, update on public.equipment_categories,public.equipment_locations,public.equipment_assets,
  public.equipment_warranties,public.equipment_maintenance_plans,public.equipment_work_orders,
  public.equipment_breakdown_incidents,public.equipment_calibration_records
  to authenticated;
grant insert on public.equipment_activity_log to authenticated;
grant usage, select on sequence public.equipment_activity_log_id_seq to authenticated;

insert into public.schema_migrations(version) values ('003_equipment_asset_management') on conflict do nothing;
