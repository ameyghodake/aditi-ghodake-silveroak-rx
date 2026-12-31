-- Phase 2-5 operations hardening for Silver Oak Equipment Intelligence.
-- Apply after 003_equipment_asset_management.sql. Additive and rerunnable.
-- Does not modify patient/prescription records.

-- Expand existing membership roles without changing existing memberships.
alter table public.clinic_members drop constraint if exists clinic_members_role_check;
alter table public.clinic_members drop constraint if exists clinic_members_role_allowed_check;
alter table public.clinic_members add constraint clinic_members_role_allowed_check
  check (role in ('owner','doctor','staff','technician','admin'));

-- Complete core asset master data while retaining the original registry columns.
alter table public.equipment_assets
  add column if not exists asset_tag text,
  add column if not exists description text not null default '',
  add column if not exists floor text not null default '',
  add column if not exists room text not null default '',
  add column if not exists workstation text not null default '',
  add column if not exists department text not null default '',
  add column if not exists responsible_staff_id uuid references auth.users(id),
  add column if not exists supplier_name text not null default '',
  add column if not exists invoice_number text not null default '',
  add column if not exists installed_on date,
  add column if not exists installation_technician text not null default '',
  add column if not exists expected_replacement_date date,
  add column if not exists retired_on date,
  add column if not exists condition text not null default 'UNKNOWN'
    check (condition in ('EXCELLENT','GOOD','FAIR','POOR','UNKNOWN')),
  add column if not exists asset_photo_path text,
  add column if not exists technical_specs jsonb not null default '{}'::jsonb;

create unique index if not exists equipment_asset_tag_unique
  on public.equipment_assets(clinic_id, asset_tag)
  where asset_tag is not null and asset_tag <> '' and deleted_at is null;
create unique index if not exists equipment_serial_scope_unique
  on public.equipment_assets(clinic_id, lower(manufacturer), lower(model), lower(serial_number))
  where serial_number <> '' and manufacturer <> '' and model <> '' and deleted_at is null;
create index if not exists equipment_assets_room_idx
  on public.equipment_assets(clinic_id, location_id, room) where deleted_at is null;

alter table public.equipment_maintenance_plans
  add column if not exists usage_metric text not null default '',
  add column if not exists usage_threshold numeric(12,2),
  add column if not exists last_usage_reading numeric(12,2),
  add column if not exists checklist_template_id uuid,
  add column if not exists preferred_provider_id uuid;

alter table public.equipment_work_orders
  add column if not exists idempotency_key text,
  add column if not exists service_provider_id uuid,
  add column if not exists downtime_minutes integer not null default 0 check (downtime_minutes >= 0),
  add column if not exists repair_cost numeric(12,2) check (repair_cost is null or repair_cost >= 0),
  add column if not exists parts_used text not null default '',
  add column if not exists root_cause text not null default '',
  add column if not exists requires_return_to_service boolean not null default false,
  add column if not exists started_at timestamptz,
  add column if not exists checklist_completed_at timestamptz;

alter table public.equipment_breakdown_incidents
  add column if not exists work_order_id uuid,
  add column if not exists downtime_minutes integer not null default 0 check (downtime_minutes >= 0),
  add column if not exists repair_cost numeric(12,2) check (repair_cost is null or repair_cost >= 0),
  add column if not exists root_cause text not null default '',
  add column if not exists resolution_evidence_path text;

alter table public.equipment_calibration_records
  add column if not exists approval_status text not null default 'PENDING'
    check (approval_status in ('PENDING','APPROVED','REJECTED','NOT_REQUIRED')),
  add column if not exists measurement_results jsonb not null default '{}'::jsonb,
  add column if not exists record_type text not null default 'CALIBRATION';

create table if not exists public.equipment_service_providers (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  contact_person text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  supported_equipment text[] not null default '{}',
  manufacturer_authorized boolean not null default false,
  authorization_verified_on date,
  contract_start date,
  contract_end date,
  response_commitment_hours integer check (response_commitment_hours is null or response_commitment_hours > 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, id)
);

create table if not exists public.equipment_service_contracts (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  provider_id uuid not null,
  contract_reference text not null,
  starts_on date,
  ends_on date,
  annual_cost numeric(12,2) check (annual_cost is null or annual_cost >= 0),
  coverage text not null default '',
  exclusions text not null default '',
  document_path text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','EXPIRING','EXPIRED','CANCELLED')),
  created_at timestamptz not null default now(),
  foreign key (clinic_id, provider_id) references public.equipment_service_providers(clinic_id, id),
  unique (clinic_id, contract_reference),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname='equipment_work_orders_provider_fk') then
    alter table public.equipment_work_orders add constraint equipment_work_orders_provider_fk
      foreign key (clinic_id, service_provider_id)
      references public.equipment_service_providers(clinic_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname='equipment_maintenance_plans_provider_fk') then
    alter table public.equipment_maintenance_plans add constraint equipment_maintenance_plans_provider_fk
      foreign key (clinic_id, preferred_provider_id)
      references public.equipment_service_providers(clinic_id, id);
  end if;
end $$;

create table if not exists public.equipment_maintenance_checklist_templates (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  equipment_category_id uuid,
  instructions_source text not null default '',
  source_document_path text,
  review_date date,
  active boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (clinic_id, id),
  foreign key (clinic_id, equipment_category_id) references public.equipment_categories(clinic_id, id)
);

create table if not exists public.equipment_maintenance_checklist_template_items (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  template_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 240),
  response_type text not null default 'PASS_FAIL' check (response_type in ('PASS_FAIL','NUMBER','TEXT')),
  is_required boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (clinic_id, id),
  foreign key (clinic_id, template_id) references public.equipment_maintenance_checklist_templates(clinic_id, id)
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname='equipment_maintenance_plans_checklist_fk') then
    alter table public.equipment_maintenance_plans
      add constraint equipment_maintenance_plans_checklist_fk
      foreign key (clinic_id, checklist_template_id)
      references public.equipment_maintenance_checklist_templates(clinic_id, id);
  end if;
end $$;

create table if not exists public.equipment_work_order_checklist_items (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  work_order_id uuid not null,
  template_item_id uuid,
  label text not null,
  response_type text not null default 'PASS_FAIL' check (response_type in ('PASS_FAIL','NUMBER','TEXT')),
  is_required boolean not null default true,
  result text not null default 'PENDING' check (result in ('PENDING','PASS','FAIL','NOT_APPLICABLE')),
  numeric_value numeric(14,4),
  text_value text not null default '',
  notes text not null default '',
  evidence_path text,
  completed boolean not null default false,
  completed_by uuid references auth.users(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (clinic_id, work_order_id) references public.equipment_work_orders(clinic_id, id),
  foreign key (clinic_id, template_item_id) references public.equipment_maintenance_checklist_template_items(clinic_id, id)
);

create table if not exists public.equipment_usage_readings (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  metric text not null,
  reading numeric(14,2) not null check (reading >= 0),
  unit text not null default '',
  recorded_at timestamptz not null default now(),
  recorded_by uuid default auth.uid(),
  notes text not null default '',
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id)
);

do $$ begin
  if not exists (select 1 from pg_constraint where conname='equipment_warranties_clinic_id_id_key') then
    alter table public.equipment_warranties
      add constraint equipment_warranties_clinic_id_id_key unique (clinic_id, id);
  end if;
end $$;

create table if not exists public.equipment_warranty_claims (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  warranty_id uuid not null,
  claim_reference text not null,
  submitted_on date not null default current_date,
  description text not null,
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED','UNDER_REVIEW','APPROVED','REJECTED','SETTLED','CLOSED')),
  claimed_amount numeric(12,2) check (claimed_amount is null or claimed_amount >= 0),
  settled_amount numeric(12,2) check (settled_amount is null or settled_amount >= 0),
  resolution_notes text not null default '',
  created_at timestamptz not null default now(),
  unique (clinic_id, claim_reference),
  foreign key (clinic_id, warranty_id) references public.equipment_warranties(clinic_id, id)
);

create table if not exists public.equipment_documents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  document_type text not null check (document_type in ('PHOTO','INVOICE','MANUAL','INSTALLATION_CERTIFICATE','WARRANTY','CALIBRATION','SERVICE_REPORT','OTHER')),
  title text not null,
  storage_path text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes between 1 and 10485760),
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  unique (clinic_id, storage_path)
);

create table if not exists public.equipment_expenses (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  work_order_id uuid,
  provider_id uuid,
  expense_type text not null check (expense_type in ('PURCHASE','INSTALLATION','PREVENTIVE_MAINTENANCE','REPAIR','PARTS','CALIBRATION','CONTRACT','DISPOSAL','OTHER')),
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  incurred_on date not null default current_date,
  invoice_reference text not null default '',
  notes text not null default '',
  recorded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  foreign key (clinic_id, work_order_id) references public.equipment_work_orders(clinic_id, id),
  foreign key (clinic_id, provider_id) references public.equipment_service_providers(clinic_id, id)
);

create table if not exists public.equipment_status_history (
  id bigint generated always as identity primary key,
  clinic_id uuid not null,
  equipment_id uuid not null,
  old_status text,
  new_status text not null,
  changed_by uuid default auth.uid(),
  reason text not null default '',
  changed_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id)
);

create table if not exists public.equipment_return_to_service_approvals (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  equipment_id uuid not null,
  approved_by uuid not null references auth.users(id),
  verification_notes text not null check (length(btrim(verification_notes)) >= 20),
  reference_work_order_id uuid,
  approved_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  foreign key (clinic_id, reference_work_order_id) references public.equipment_work_orders(clinic_id, id)
);

create table if not exists public.equipment_notifications (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  recipient_id uuid not null references auth.users(id),
  equipment_id uuid,
  work_order_id uuid,
  notification_type text not null,
  priority text not null default 'MEDIUM' check (priority in ('LOW','MEDIUM','HIGH','CRITICAL')),
  title text not null,
  message text not null,
  deduplication_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (clinic_id, equipment_id) references public.equipment_assets(clinic_id, id),
  foreign key (clinic_id, work_order_id) references public.equipment_work_orders(clinic_id, id),
  unique (clinic_id, recipient_id, deduplication_key)
);

-- Add the optional work-order FK after both referenced tables exist.
do $$ begin
  if not exists (select 1 from pg_constraint where conname='equipment_breakdowns_work_order_fk') then
    alter table public.equipment_breakdown_incidents
      add constraint equipment_breakdowns_work_order_fk
      foreign key (clinic_id, work_order_id) references public.equipment_work_orders(clinic_id, id);
  end if;
end $$;

create unique index if not exists equipment_work_orders_occurrence_unique
  on public.equipment_work_orders(clinic_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists equipment_work_orders_assignee_idx
  on public.equipment_work_orders(clinic_id, assigned_to, scheduled_at);
create index if not exists equipment_checklist_workorder_idx
  on public.equipment_work_order_checklist_items(clinic_id, work_order_id, is_required);
create index if not exists equipment_expenses_date_idx
  on public.equipment_expenses(clinic_id, incurred_on desc);
create index if not exists equipment_warranties_expiry_idx
  on public.equipment_warranties(clinic_id, ends_on);
create index if not exists equipment_documents_asset_idx
  on public.equipment_documents(clinic_id, equipment_id, created_at desc);
create index if not exists equipment_notifications_unread_idx
  on public.equipment_notifications(clinic_id, recipient_id, created_at desc) where read_at is null;

-- Activity and status history are append-only.
create or replace function public.equipment_record_asset_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if old.status = 'OUT_OF_SERVICE' and new.status = 'ACTIVE'
      and not exists (
        select 1 from public.equipment_return_to_service_approvals a
        where a.clinic_id = old.clinic_id and a.equipment_id = old.id
          and a.approved_at > old.updated_at
      ) then
      raise exception 'Return to service requires an owner approval with documented verification';
    end if;
    insert into public.equipment_status_history(clinic_id,equipment_id,old_status,new_status,changed_by,reason)
    values (new.clinic_id,new.id,old.status,new.status,auth.uid(),coalesce(new.notes,''));
    insert into public.equipment_activity_log(clinic_id,equipment_id,actor,action,details)
    values (new.clinic_id,new.id,auth.uid(),'ASSET_STATUS_CHANGED',
      jsonb_build_object('from',old.status,'to',new.status));
  end if;
  return new;
end $$;
drop trigger if exists equipment_asset_status_history on public.equipment_assets;
create trigger equipment_asset_status_history
  before update on public.equipment_assets
  for each row execute function public.equipment_record_asset_status();

create or replace function public.equipment_require_checklist_completion()
returns trigger language plpgsql as $$
declare pending_count integer;
begin
  if new.status = 'COMPLETED' and old.status is distinct from new.status then
    select count(*) into pending_count
      from public.equipment_work_order_checklist_items i
      where i.clinic_id = new.clinic_id and i.work_order_id = new.id
        and i.is_required and (not i.completed or i.result not in ('PASS','NOT_APPLICABLE'));
    if pending_count > 0 then
      raise exception 'Complete all required checklist items with PASS or NOT APPLICABLE before closing this work order';
    end if;
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  if new.status = 'IN_PROGRESS' and old.status is distinct from new.status then
    new.started_at := coalesce(new.started_at, now());
  end if;
  return new;
end $$;
drop trigger if exists equipment_work_order_checklist_guard on public.equipment_work_orders;
create trigger equipment_work_order_checklist_guard
  before update on public.equipment_work_orders
  for each row execute function public.equipment_require_checklist_completion();

-- Idempotent, timezone-aware generation. This function is initiated by an owner;
-- a scheduler may call it later through a separately secured service-role job.
-- Calendar recurrence helper. Month-end and leap-day dates are clamped
-- rather than overflowing into the following month.
create or replace function public.equipment_add_recurrence(
  p_due timestamptz, p_unit text, p_interval integer, p_timezone text default 'Asia/Kolkata'
) returns timestamptz language plpgsql stable set search_path = public as $$
declare
  v_local timestamp without time zone;
  v_target_month timestamp without time zone;
  v_day integer;
  v_last_day integer;
  v_time_interval interval;
begin
  if p_due is null then return null; end if;
  if p_interval is null or p_interval < 1 or p_interval > 3650 then
    raise exception 'Recurrence interval must be between 1 and 3650';
  end if;
  if p_unit not in ('DAY','WEEK','MONTH','YEAR') then
    raise exception 'Unsupported calendar recurrence unit: %', p_unit;
  end if;
  if coalesce(p_timezone,'') = '' then
    raise exception 'A valid IANA timezone is required';
  end if;

  v_local := p_due at time zone p_timezone;
  v_time_interval := make_interval(
    hours => extract(hour from v_local)::integer,
    mins => extract(minute from v_local)::integer,
    secs => extract(second from v_local)
  );

  if p_unit = 'DAY' then
    v_local := v_local + make_interval(days => p_interval);
  elsif p_unit = 'WEEK' then
    v_local := v_local + make_interval(days => 7 * p_interval);
  elsif p_unit = 'MONTH' then
    v_day := extract(day from v_local)::integer;
    v_target_month := date_trunc('month', v_local) + make_interval(months => p_interval);
    v_last_day := extract(day from (v_target_month + interval '1 month - 1 day'))::integer;
    v_local := v_target_month + make_interval(days => least(v_day, v_last_day) - 1) + v_time_interval;
  elsif p_unit = 'YEAR' then
    v_day := extract(day from v_local)::integer;
    v_target_month := date_trunc('month', v_local) + make_interval(years => p_interval);
    v_last_day := extract(day from (v_target_month + interval '1 month - 1 day'))::integer;
    v_local := v_target_month + make_interval(days => least(v_day, v_last_day) - 1) + v_time_interval;
  end if;

  return v_local at time zone p_timezone;
end $$;

create or replace function public.generate_equipment_due_work_orders(p_clinic_id uuid, p_horizon_days integer default 14)
returns integer language plpgsql security invoker set search_path = public as $$
declare
  v_plan record;
  v_due timestamptz;
  v_next timestamptz;
  v_key text;
  v_created integer := 0;
  v_added integer;
  v_iteration integer;
  v_work_order_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.clinic_members
    where clinic_id = p_clinic_id and user_id = auth.uid() and role in ('owner','admin')
  ) then raise exception 'Only a clinic owner or administrator can generate maintenance work orders'; end if;
  if p_horizon_days < 0 or p_horizon_days > 90 then raise exception 'Horizon must be between 0 and 90 days'; end if;

  for v_plan in
    select * from public.equipment_maintenance_plans
    where clinic_id = p_clinic_id and enabled and recurrence_unit <> 'USAGE'
      and next_due_at is not null
    for update
  loop
    v_due := v_plan.next_due_at;
    for v_iteration in 1..100 loop
      exit when v_due > now() + make_interval(days => p_horizon_days);
      v_key := v_plan.id::text || ':' ||
        to_char(v_due at time zone coalesce(nullif(v_plan.timezone,''),'Asia/Kolkata'),'YYYYMMDDHH24MISS');
      insert into public.equipment_work_orders(
        clinic_id,equipment_id,plan_id,work_order_code,title,work_type,status,priority,
        scheduled_at,instructions,idempotency_key
      ) values (
        v_plan.clinic_id,v_plan.equipment_id,v_plan.id,
        'WO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
        v_plan.title,v_plan.maintenance_type,'SCHEDULED','MEDIUM',v_due,
        v_plan.instructions,v_key
      ) on conflict (clinic_id,idempotency_key) where idempotency_key is not null do nothing;
      get diagnostics v_added = row_count;
      v_created := v_created + v_added;
      if v_added > 0 and v_plan.checklist_template_id is not null then
        select id into v_work_order_id from public.equipment_work_orders
          where clinic_id=v_plan.clinic_id and idempotency_key=v_key;
        insert into public.equipment_work_order_checklist_items(
          clinic_id,work_order_id,template_item_id,label,response_type,is_required
        )
        select i.clinic_id,v_work_order_id,i.id,i.label,i.response_type,i.is_required
          from public.equipment_maintenance_checklist_template_items i
          where i.clinic_id=v_plan.clinic_id and i.template_id=v_plan.checklist_template_id;
      end if;
      v_next := public.equipment_add_recurrence(
        v_due, v_plan.recurrence_unit, v_plan.recurrence_interval,
        coalesce(nullif(v_plan.timezone,''),'Asia/Kolkata')
      );
      exit when v_next is null or v_next <= v_due;
      v_due := v_next;
    end loop;
    update public.equipment_maintenance_plans set next_due_at = v_due
      where id = v_plan.id;
  end loop;
  return v_created;
end $$;

create or replace function public.record_equipment_usage_reading(
  p_equipment_id uuid, p_metric text, p_reading numeric, p_unit text default '', p_notes text default ''
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_clinic_id uuid;
  v_plan record;
  v_created integer := 0;
  v_added integer;
  v_key text;
  v_order_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(btrim(coalesce(p_metric,''))) = 0 or p_reading < 0 then
    raise exception 'A usage metric and non-negative reading are required';
  end if;
  select clinic_id into v_clinic_id from public.equipment_assets
    where id=p_equipment_id and deleted_at is null;
  if v_clinic_id is null or v_clinic_id not in (select public.my_clinic_ids()) then
    raise exception 'Equipment not found in your clinic';
  end if;

  insert into public.equipment_usage_readings(clinic_id,equipment_id,metric,reading,unit,recorded_by,notes)
  values (v_clinic_id,p_equipment_id,btrim(p_metric),p_reading,coalesce(p_unit,''),auth.uid(),coalesce(p_notes,''));

  for v_plan in
    select * from public.equipment_maintenance_plans
      where clinic_id=v_clinic_id and equipment_id=p_equipment_id and enabled
        and recurrence_unit='USAGE' and lower(usage_metric)=lower(btrim(p_metric))
        and usage_threshold > 0
      for update
  loop
    if p_reading >= coalesce(v_plan.last_usage_reading,0) + v_plan.usage_threshold then
      v_key := v_plan.id::text || ':usage:' || trim(to_char(p_reading,'FM999999999999990D9999'));
      insert into public.equipment_work_orders(
        clinic_id,equipment_id,plan_id,work_order_code,title,work_type,status,priority,
        scheduled_at,instructions,idempotency_key
      ) values (
        v_clinic_id,p_equipment_id,v_plan.id,
        'WO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
        v_plan.title,v_plan.maintenance_type,'SCHEDULED','MEDIUM',now(),
        v_plan.instructions || E'\nTriggered by ' || btrim(p_metric) || ' reading: ' || p_reading || ' ' || coalesce(p_unit,''),
        v_key
      ) on conflict (clinic_id,idempotency_key) where idempotency_key is not null do nothing;
      get diagnostics v_added = row_count;
      v_created := v_created + v_added;
      if v_added > 0 and v_plan.checklist_template_id is not null then
        select id into v_order_id from public.equipment_work_orders
          where clinic_id=v_clinic_id and idempotency_key=v_key;
        insert into public.equipment_work_order_checklist_items(
          clinic_id,work_order_id,template_item_id,label,response_type,is_required
        )
        select i.clinic_id,v_order_id,i.id,i.label,i.response_type,i.is_required
          from public.equipment_maintenance_checklist_template_items i
          where i.clinic_id=v_clinic_id and i.template_id=v_plan.checklist_template_id;
      end if;
      update public.equipment_maintenance_plans set last_usage_reading=p_reading
        where id=v_plan.id;
    end if;
  end loop;
  insert into public.equipment_activity_log(clinic_id,equipment_id,actor,action,details)
  values (v_clinic_id,p_equipment_id,auth.uid(),'USAGE_READING_RECORDED',
    jsonb_build_object('metric',p_metric,'reading',p_reading,'unit',p_unit,'work_orders_generated',v_created));
  return v_created;
end $$;

create or replace function public.report_equipment_breakdown(
  p_equipment_id uuid, p_category text, p_description text,
  p_severity text, p_usability text, p_immediate_action text default ''
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_clinic_id uuid;
  v_ticket text;
  v_id uuid;
begin
  select clinic_id into v_clinic_id from public.equipment_assets
   where id = p_equipment_id and deleted_at is null;
  if v_clinic_id is null or v_clinic_id not in (select public.my_clinic_ids()) then
    raise exception 'Equipment not found in your clinic';
  end if;
  if length(btrim(p_description)) not between 1 and 4000 then raise exception 'A breakdown description is required'; end if;
  if p_severity not in ('LOW','MEDIUM','HIGH','CRITICAL') then raise exception 'Invalid severity'; end if;
  if p_usability not in ('USABLE','LIMITED','OUT_OF_SERVICE','UNKNOWN') then raise exception 'Invalid equipment usability'; end if;
  v_ticket := 'BD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.equipment_breakdown_incidents(
    clinic_id,equipment_id,ticket_code,category,description,severity,usability,reported_by,immediate_action
  ) values (v_clinic_id,p_equipment_id,v_ticket,p_category,p_description,p_severity,p_usability,auth.uid(),coalesce(p_immediate_action,''))
  returning id into v_id;

  if p_usability = 'OUT_OF_SERVICE' then
    update public.equipment_assets set status='OUT_OF_SERVICE',
      notes=case when notes='' then 'Out of service: ' || left(p_description,300) else notes end
      where id=p_equipment_id;
  end if;

  insert into public.equipment_activity_log(clinic_id,equipment_id,actor,action,details)
  values (v_clinic_id,p_equipment_id,auth.uid(),'BREAKDOWN_REPORTED',
    jsonb_build_object('ticket',v_ticket,'severity',p_severity,'usability',p_usability));
  return v_id;
end $$;

create or replace function public.approve_equipment_return_to_service(
  p_equipment_id uuid, p_verification_notes text, p_reference_work_order_id uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_clinic_id uuid; v_status text;
begin
  select clinic_id,status into v_clinic_id,v_status from public.equipment_assets
    where id=p_equipment_id and deleted_at is null for update;
  if v_clinic_id is null or not exists (
    select 1 from public.clinic_members where clinic_id=v_clinic_id and user_id=auth.uid() and role in ('owner','admin')
  ) then raise exception 'Only a clinic owner or administrator can approve return to service'; end if;
  if v_status <> 'OUT_OF_SERVICE' then raise exception 'Equipment is not marked out of service'; end if;
  if length(btrim(coalesce(p_verification_notes,''))) < 20 then
    raise exception 'Document the verification performed (at least 20 characters)';
  end if;
  if exists (
    select 1 from public.equipment_breakdown_incidents
      where clinic_id=v_clinic_id and equipment_id=p_equipment_id
        and status not in ('RESOLVED','CLOSED')
  ) then raise exception 'Resolve or close all breakdown incidents before approval'; end if;
  if p_reference_work_order_id is not null and not exists (
    select 1 from public.equipment_work_orders
      where clinic_id=v_clinic_id and id=p_reference_work_order_id and status='COMPLETED'
  ) then raise exception 'The referenced work order must be completed'; end if;
  insert into public.equipment_return_to_service_approvals(
    clinic_id,equipment_id,approved_by,verification_notes,reference_work_order_id,approved_at
  ) values (v_clinic_id,p_equipment_id,auth.uid(),btrim(p_verification_notes),p_reference_work_order_id,clock_timestamp());
  update public.equipment_assets set status='ACTIVE',notes=left(coalesce(notes,'') || E'\nReturn-to-service: ' || btrim(p_verification_notes),4000)
    where id=p_equipment_id;
end $$;

-- Align the original registry/planning write policies with owner/admin UI permissions.
-- PostgreSQL permissive policies are OR-combined; replacing the earlier owner-only
-- policies prevents role behavior from depending on multiple overlapping rules.
do $$ declare t text; begin
  foreach t in array array[
    'equipment_categories','equipment_locations','equipment_assets','equipment_warranties',
    'equipment_maintenance_plans','equipment_work_orders','equipment_calibration_records'
  ] loop
    execute format('drop policy if exists %I_owner_insert on public.%I', t, t);
    execute format('drop policy if exists %I_owner_update on public.%I', t, t);
    execute format(
      'create policy %I_owner_insert on public.%I for insert to authenticated with check (exists (select 1 from public.clinic_members m where m.clinic_id=%I.clinic_id and m.user_id=auth.uid() and m.role in (''owner'',''admin'')))',
      t,t,t
    );
    execute format(
      'create policy %I_owner_update on public.%I for update to authenticated using (exists (select 1 from public.clinic_members m where m.clinic_id=%I.clinic_id and m.user_id=auth.uid() and m.role in (''owner'',''admin''))) with check (exists (select 1 from public.clinic_members m where m.clinic_id=%I.clinic_id and m.user_id=auth.uid() and m.role in (''owner'',''admin'')))',
      t,t,t,t
    );
  end loop;
end $$;

create or replace function public.refresh_equipment_notifications(p_clinic_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_created integer := 0;
  v_rows integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.clinic_members
      where clinic_id=p_clinic_id and user_id=auth.uid() and role in ('owner','admin')
  ) then raise exception 'Only a clinic owner or administrator can refresh equipment alerts'; end if;

  -- Maintenance due / overdue: owner/admin and the assigned technician receive one alert per work order.
  insert into public.equipment_notifications(
    clinic_id,recipient_id,equipment_id,work_order_id,notification_type,priority,title,message,deduplication_key
  )
  select p_clinic_id,m.user_id,w.equipment_id,w.id,
    case when w.scheduled_at < now() then 'MAINTENANCE_OVERDUE' else 'MAINTENANCE_DUE' end,
    case when w.priority in ('HIGH','CRITICAL') or w.scheduled_at < now() then w.priority else 'MEDIUM' end,
    case when w.scheduled_at < now() then 'Maintenance overdue' else 'Maintenance due soon' end,
    w.title || ' · ' || coalesce(a.name,'Equipment') || ' · scheduled ' || to_char(w.scheduled_at,'DD Mon YYYY HH24:MI'),
    'work-order:' || w.id::text || ':' || to_char(w.scheduled_at,'YYYYMMDDHH24MISS')
  from public.equipment_work_orders w
  join public.equipment_assets a on a.id=w.equipment_id and a.clinic_id=w.clinic_id
  join public.clinic_members m on m.clinic_id=w.clinic_id
  where w.clinic_id=p_clinic_id
    and w.status in ('SCHEDULED','DUE_SOON','OVERDUE')
    and w.scheduled_at <= now() + interval '7 days'
    and (m.role in ('owner','admin') or m.user_id=w.assigned_to)
  on conflict (clinic_id,recipient_id,deduplication_key) do nothing;
  get diagnostics v_rows = row_count;
  v_created := v_created + v_rows;

  insert into public.equipment_notifications(
    clinic_id,recipient_id,equipment_id,notification_type,priority,title,message,deduplication_key
  )
  select p_clinic_id,m.user_id,w.equipment_id,'WARRANTY_EXPIRING','MEDIUM',
    'Warranty expiring',
    a.name || ' · ' || w.provider || ' · expires ' || to_char(w.ends_on,'DD Mon YYYY'),
    'warranty:' || w.id::text || ':' || w.ends_on::text
  from public.equipment_warranties w
  join public.equipment_assets a on a.id=w.equipment_id and a.clinic_id=w.clinic_id
  join public.clinic_members m on m.clinic_id=w.clinic_id and m.role in ('owner','admin')
  where w.clinic_id=p_clinic_id and w.ends_on between current_date and current_date + 60
  on conflict (clinic_id,recipient_id,deduplication_key) do nothing;
  get diagnostics v_rows = row_count;
  v_created := v_created + v_rows;

  insert into public.equipment_notifications(
    clinic_id,recipient_id,equipment_id,notification_type,priority,title,message,deduplication_key
  )
  select p_clinic_id,m.user_id,c.equipment_id,'CALIBRATION_DUE',
    case when c.due_at < current_date or c.result='FAIL' then 'HIGH' else 'MEDIUM' end,
    case when c.due_at < current_date then 'Calibration overdue' else 'Calibration due' end,
    a.name || ' · ' || c.calibration_type || ' · due ' || to_char(c.due_at,'DD Mon YYYY'),
    'calibration:' || c.id::text || ':' || c.due_at::text
  from public.equipment_calibration_records c
  join public.equipment_assets a on a.id=c.equipment_id and a.clinic_id=c.clinic_id
  join public.clinic_members m on m.clinic_id=c.clinic_id and m.role in ('owner','admin')
  where c.clinic_id=p_clinic_id and c.due_at is not null
    and c.due_at <= current_date + 30 and c.result <> 'NOT_APPLICABLE'
  on conflict (clinic_id,recipient_id,deduplication_key) do nothing;
  get diagnostics v_rows = row_count;
  v_created := v_created + v_rows;

  insert into public.equipment_notifications(
    clinic_id,recipient_id,equipment_id,notification_type,priority,title,message,deduplication_key
  )
  select p_clinic_id,m.user_id,i.equipment_id,'CRITICAL_BREAKDOWN',i.severity,
    'Equipment breakdown requires attention',
    a.name || ' · ' || i.ticket_code || ' · ' || left(i.description,240),
    'breakdown:' || i.id::text || ':' || i.status
  from public.equipment_breakdown_incidents i
  join public.equipment_assets a on a.id=i.equipment_id and a.clinic_id=i.clinic_id
  join public.clinic_members m on m.clinic_id=i.clinic_id and m.role in ('owner','admin')
  where i.clinic_id=p_clinic_id and i.severity in ('HIGH','CRITICAL')
    and i.status not in ('RESOLVED','CLOSED')
  on conflict (clinic_id,recipient_id,deduplication_key) do nothing;
  get diagnostics v_rows = row_count;
  v_created := v_created + v_rows;

  insert into public.equipment_notifications(
    clinic_id,recipient_id,notification_type,priority,title,message,deduplication_key
  )
  select p_clinic_id,m.user_id,'SERVICE_CONTRACT_EXPIRING','MEDIUM',
    'Service contract expiring',
    p.name || ' · ' || s.contract_reference || ' · ends ' || to_char(s.ends_on,'DD Mon YYYY'),
    'service-contract:' || s.id::text || ':' || s.ends_on::text
  from public.equipment_service_contracts s
  join public.equipment_service_providers p on p.id=s.provider_id and p.clinic_id=s.clinic_id
  join public.clinic_members m on m.clinic_id=s.clinic_id and m.role in ('owner','admin')
  where s.clinic_id=p_clinic_id and s.status in ('ACTIVE','EXPIRING')
    and s.ends_on between current_date and current_date + 60
  on conflict (clinic_id,recipient_id,deduplication_key) do nothing;
  get diagnostics v_rows = row_count;
  v_created := v_created + v_rows;

  return v_created;
end $$;

-- Policies: members may read operational data; writes are owner-only except assigned
-- technicians completing their assigned work-order/checklist and members reporting incidents.
do $$ declare t text; begin
  foreach t in array array[
    'equipment_service_providers','equipment_service_contracts',
    'equipment_maintenance_checklist_templates','equipment_maintenance_checklist_template_items',
    'equipment_usage_readings','equipment_warranty_claims','equipment_documents',
    'equipment_expenses','equipment_status_history','equipment_return_to_service_approvals',
    'equipment_notifications','equipment_work_order_checklist_items'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select to authenticated using (clinic_id in (select public.my_clinic_ids()))', t, t);
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array[
    'equipment_service_providers','equipment_service_contracts',
    'equipment_maintenance_checklist_templates','equipment_maintenance_checklist_template_items',
    'equipment_usage_readings','equipment_warranty_claims','equipment_documents','equipment_expenses'
  ] loop
    execute format('drop policy if exists %I_owner_insert on public.%I', t, t);
    execute format('drop policy if exists %I_owner_update on public.%I', t, t);
    execute format(
      'create policy %I_owner_insert on public.%I for insert to authenticated with check (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role in (''owner'',''admin'')))',
      t,t,t
    );
    execute format(
      'create policy %I_owner_update on public.%I for update to authenticated using (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role in (''owner'',''admin''))) with check (exists (select 1 from public.clinic_members m where m.clinic_id = %I.clinic_id and m.user_id = auth.uid() and m.role in (''owner'',''admin'')))',
      t,t,t,t
    );
  end loop;
end $$;

drop policy if exists equipment_work_orders_owner_update on public.equipment_work_orders;
drop policy if exists equipment_work_orders_assigned_update on public.equipment_work_orders;
create policy equipment_work_orders_assigned_update on public.equipment_work_orders
  for update to authenticated
  using (
    clinic_id in (select public.my_clinic_ids()) and (
      assigned_to = auth.uid() or exists (
        select 1 from public.clinic_members m
        where m.clinic_id=equipment_work_orders.clinic_id and m.user_id=auth.uid() and m.role in ('owner','admin')
      )
    )
  )
  with check (
    clinic_id in (select public.my_clinic_ids()) and (
      assigned_to = auth.uid() or exists (
        select 1 from public.clinic_members m
        where m.clinic_id=equipment_work_orders.clinic_id and m.user_id=auth.uid() and m.role in ('owner','admin')
      )
    )
  );

drop policy if exists equipment_checklist_insert on public.equipment_work_order_checklist_items;
create policy equipment_checklist_insert on public.equipment_work_order_checklist_items
  for insert to authenticated
  with check (exists (
    select 1 from public.equipment_work_orders w
    where w.id=equipment_work_order_checklist_items.work_order_id
      and w.clinic_id=equipment_work_order_checklist_items.clinic_id
      and (w.assigned_to=auth.uid() or exists (
        select 1 from public.clinic_members m where m.clinic_id=w.clinic_id
          and m.user_id=auth.uid() and m.role in ('owner','admin')
      ))
  ));
drop policy if exists equipment_checklist_update on public.equipment_work_order_checklist_items;
create policy equipment_checklist_update on public.equipment_work_order_checklist_items
  for update to authenticated
  using (exists (
    select 1 from public.equipment_work_orders w
    where w.id=equipment_work_order_checklist_items.work_order_id
      and w.clinic_id=equipment_work_order_checklist_items.clinic_id
      and (w.assigned_to=auth.uid() or exists (
        select 1 from public.clinic_members m where m.clinic_id=w.clinic_id
          and m.user_id=auth.uid() and m.role in ('owner','admin')
      ))
  ))
  with check (exists (
    select 1 from public.equipment_work_orders w
    where w.id=equipment_work_order_checklist_items.work_order_id
      and w.clinic_id=equipment_work_order_checklist_items.clinic_id
      and (w.assigned_to=auth.uid() or exists (
        select 1 from public.clinic_members m where m.clinic_id=w.clinic_id
          and m.user_id=auth.uid() and m.role in ('owner','admin')
      ))
  ));

drop policy if exists equipment_status_history_select on public.equipment_status_history;
create policy equipment_status_history_select on public.equipment_status_history
  for select to authenticated using (clinic_id in (select public.my_clinic_ids()));

drop policy if exists equipment_notification_select on public.equipment_notifications;
create policy equipment_notification_select on public.equipment_notifications
  for select to authenticated using (clinic_id in (select public.my_clinic_ids()) and recipient_id=auth.uid());
drop policy if exists equipment_notification_update on public.equipment_notifications;
create policy equipment_notification_update on public.equipment_notifications
  for update to authenticated using (clinic_id in (select public.my_clinic_ids()) and recipient_id=auth.uid())
  with check (clinic_id in (select public.my_clinic_ids()) and recipient_id=auth.uid());

-- Incident owners, reporters and assigned technicians can update their tickets.
drop policy if exists equipment_breakdown_incidents_update on public.equipment_breakdown_incidents;
create policy equipment_breakdown_incidents_update on public.equipment_breakdown_incidents
  for update to authenticated
  using (clinic_id in (select public.my_clinic_ids()) and (
    reported_by=auth.uid() or assigned_to=auth.uid() or exists (
      select 1 from public.clinic_members m where m.clinic_id=equipment_breakdown_incidents.clinic_id
        and m.user_id=auth.uid() and m.role in ('owner','admin')
    )
  ))
  with check (clinic_id in (select public.my_clinic_ids()) and (
    reported_by=auth.uid() or assigned_to=auth.uid() or exists (
      select 1 from public.clinic_members m where m.clinic_id=equipment_breakdown_incidents.clinic_id
        and m.user_id=auth.uid() and m.role in ('owner','admin')
    )
  ));

-- Private object storage: files must be stored beneath the owning clinic UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('equipment-private','equipment-private',false,10485760,
  array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=10485760,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists equipment_private_read on storage.objects;
create policy equipment_private_read on storage.objects
  for select to authenticated using (
    bucket_id='equipment-private' and
    (storage.foldername(name))[1] in (select clinic_id::text from public.clinic_members where user_id=auth.uid())
  );
drop policy if exists equipment_private_insert on storage.objects;
create policy equipment_private_insert on storage.objects
  for insert to authenticated with check (
    bucket_id='equipment-private' and
    (storage.foldername(name))[1] in (
      select clinic_id::text from public.clinic_members
      where user_id=auth.uid() and role in ('owner','admin')
    )
  );
drop policy if exists equipment_private_update on storage.objects;
create policy equipment_private_update on storage.objects
  for update to authenticated using (
    bucket_id='equipment-private' and
    (storage.foldername(name))[1] in (
      select clinic_id::text from public.clinic_members
      where user_id=auth.uid() and role in ('owner','admin')
    )
  ) with check (
    bucket_id='equipment-private' and
    (storage.foldername(name))[1] in (
      select clinic_id::text from public.clinic_members
      where user_id=auth.uid() and role in ('owner','admin')
    )
  );

grant select, insert, update on public.equipment_service_providers,public.equipment_service_contracts,
  public.equipment_maintenance_checklist_templates,public.equipment_maintenance_checklist_template_items,
  public.equipment_usage_readings,public.equipment_warranty_claims,public.equipment_documents,
  public.equipment_expenses,public.equipment_work_order_checklist_items,public.equipment_notifications
  to authenticated;
grant select on public.equipment_status_history,public.equipment_return_to_service_approvals to authenticated;
revoke all on function public.equipment_add_recurrence(timestamptz,text,integer,text) from public, anon;
revoke all on function public.generate_equipment_due_work_orders(uuid,integer) from public, anon;
revoke all on function public.record_equipment_usage_reading(uuid,text,numeric,text,text) from public, anon;
revoke all on function public.report_equipment_breakdown(uuid,text,text,text,text,text) from public, anon;
revoke all on function public.approve_equipment_return_to_service(uuid,text,uuid) from public, anon;
revoke all on function public.refresh_equipment_notifications(uuid) from public, anon;

grant execute on function public.equipment_add_recurrence(timestamptz,text,integer,text) to authenticated;
grant execute on function public.generate_equipment_due_work_orders(uuid,integer) to authenticated;
grant execute on function public.record_equipment_usage_reading(uuid,text,numeric,text,text) to authenticated;
grant execute on function public.report_equipment_breakdown(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.approve_equipment_return_to_service(uuid,text,uuid) to authenticated;
grant execute on function public.refresh_equipment_notifications(uuid) to authenticated;

insert into public.schema_migrations(version) values ('004_equipment_operations') on conflict do nothing;
