-- 005_smart_employee_attendance.sql
-- Additive attendance module. Does not alter patient, prescription or equipment data.
-- Apply after migrations 001-004 in Supabase SQL Editor.

create table if not exists public.clinic_employees (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  role text not null default 'Team member' check (length(btrim(role)) between 1 and 80),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, id)
);
create index if not exists clinic_employees_active_idx on public.clinic_employees(clinic_id, active, full_name);

-- PIN hashes are deliberately isolated from the employee directory and have no client SELECT policy.
create table if not exists public.clinic_employee_pins (
  employee_id uuid primary key references public.clinic_employees(id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.clinic_attendance_kiosk_tokens (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  label text not null default 'Reception kiosk',
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (clinic_id, id)
);

create table if not exists public.clinic_attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  employee_id uuid not null,
  work_date date not null,
  check_in_at timestamptz not null,
  check_out_at timestamptz,
  check_in_source text not null default 'KIOSK' check (check_in_source in ('KIOSK','ADMIN','BIOMETRIC','NFC')),
  check_out_source text check (check_out_source in ('KIOSK','ADMIN','BIOMETRIC','NFC')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, employee_id) references public.clinic_employees(clinic_id, id),
  check (check_out_at is null or check_out_at > check_in_at),
  unique (clinic_id, id)
);
create index if not exists attendance_sessions_clinic_date_idx on public.clinic_attendance_sessions(clinic_id, work_date desc);
create index if not exists attendance_sessions_employee_date_idx on public.clinic_attendance_sessions(clinic_id, employee_id, work_date desc);
create unique index if not exists attendance_one_open_session_idx on public.clinic_attendance_sessions(employee_id) where check_out_at is null;

create table if not exists public.clinic_attendance_actions (
  id bigint generated always as identity primary key,
  kiosk_id uuid not null references public.clinic_attendance_kiosk_tokens(id) on delete cascade,
  request_id uuid not null,
  employee_id uuid not null references public.clinic_employees(id) on delete cascade,
  response jsonb not null,
  created_at timestamptz not null default now(),
  unique (kiosk_id, request_id)
);

create table if not exists public.clinic_attendance_attempts (
  kiosk_id uuid not null references public.clinic_attendance_kiosk_tokens(id) on delete cascade,
  employee_id uuid not null references public.clinic_employees(id) on delete cascade,
  failed_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz,
  primary key (kiosk_id, employee_id)
);

create table if not exists public.clinic_attendance_leave_requests (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  employee_id uuid not null,
  starts_on date not null,
  ends_on date not null,
  leave_type text not null check (leave_type in ('CASUAL','SICK','PERSONAL','OTHER')),
  duration text not null default 'FULL_DAY' check (duration in ('FULL_DAY','HALF_DAY')),
  reason text not null default '' check (length(reason) <= 500),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, employee_id) references public.clinic_employees(clinic_id, id),
  check (ends_on >= starts_on),
  check (duration <> 'HALF_DAY' or starts_on = ends_on),
  unique (clinic_id, id)
);
create index if not exists attendance_leave_clinic_dates_idx on public.clinic_attendance_leave_requests(clinic_id, starts_on, ends_on, status);

create table if not exists public.clinic_attendance_corrections (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  session_id uuid not null references public.clinic_attendance_sessions(id),
  employee_id uuid not null references public.clinic_employees(id),
  reason text not null check (length(btrim(reason)) between 3 and 500),
  old_check_in_at timestamptz,
  old_check_out_at timestamptz,
  new_check_in_at timestamptz,
  new_check_out_at timestamptz,
  corrected_by uuid not null references auth.users(id),
  corrected_at timestamptz not null default now(),
  foreign key (clinic_id, session_id) references public.clinic_attendance_sessions(clinic_id, id),
  foreign key (clinic_id, employee_id) references public.clinic_employees(clinic_id, id)
);
create index if not exists attendance_corrections_clinic_idx on public.clinic_attendance_corrections(clinic_id, corrected_at desc);

create or replace function public.attendance_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists attendance_employees_touch on public.clinic_employees;
create trigger attendance_employees_touch before update on public.clinic_employees for each row execute function public.attendance_touch_updated_at();
drop trigger if exists attendance_sessions_touch on public.clinic_attendance_sessions;
create trigger attendance_sessions_touch before update on public.clinic_attendance_sessions for each row execute function public.attendance_touch_updated_at();
drop trigger if exists attendance_leave_touch on public.clinic_attendance_leave_requests;
create trigger attendance_leave_touch before update on public.clinic_attendance_leave_requests for each row execute function public.attendance_touch_updated_at();

-- Private helper: resolve the signed-in owner's clinic. The existing app currently has one clinic per owner.
create or replace function public.attendance_owner_clinic()
returns uuid language sql stable security definer set search_path = public as $$
  select clinic_id from public.clinic_members
  where user_id = auth.uid() and role = 'owner'
  order by created_at limit 1
$$;

create or replace function public.attendance_kiosk_lookup(p_token text)
returns table(kiosk_id uuid, clinic_id uuid)
language sql stable security definer set search_path = public as $$
  select k.id, k.clinic_id
  from public.clinic_attendance_kiosk_tokens k
  where k.token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex')
    and k.revoked_at is null
$$;

-- Owner-only employee write. PIN is hashed with bcrypt inside PostgreSQL and never returned.
create or replace function public.attendance_save_employee(
  p_employee_id uuid, p_full_name text, p_role text, p_pin text default null, p_active boolean default true
) returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; eid uuid;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can manage employees'; end if;
  if length(btrim(coalesce(p_full_name,''))) not between 1 and 120 then raise exception 'Enter an employee name'; end if;
  if p_pin is not null and p_pin <> '' and p_pin !~ '^[0-9]{6,8}$' then raise exception 'PIN must contain 6 to 8 digits'; end if;
  if p_employee_id is null then
    if p_pin is null or p_pin = '' then raise exception 'A 6 to 8 digit PIN is required for a new employee'; end if;
    insert into public.clinic_employees(clinic_id,full_name,role,active)
    values(cid,btrim(p_full_name),coalesce(nullif(btrim(p_role),''),'Team member'),coalesce(p_active,true))
    returning id into eid;
  else
    update public.clinic_employees set full_name=btrim(p_full_name), role=coalesce(nullif(btrim(p_role),''),'Team member'), active=coalesce(p_active,true)
    where id=p_employee_id and clinic_id=cid returning id into eid;
    if eid is null then raise exception 'Employee not found'; end if;
  end if;
  if p_pin is not null and p_pin <> '' then
    insert into public.clinic_employee_pins(employee_id,pin_hash)
    values(eid,crypt(p_pin,gen_salt('bf',12)))
    on conflict(employee_id) do update set pin_hash=excluded.pin_hash,updated_at=now();
    insert into public.audit_log(clinic_id,table_name,row_id,action,new_row,actor)
    values(cid,'clinic_employee_pins',eid::text,'PIN_RESET',jsonb_build_object('employee_id',eid,'pin_reset',true),auth.uid());
  end if;
  return eid;
end $$;

create or replace function public.attendance_create_kiosk(p_label text default 'Reception kiosk')
returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid; token_value text; kid uuid;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can create a kiosk'; end if;
  token_value := encode(gen_random_bytes(32),'hex');
  insert into public.clinic_attendance_kiosk_tokens(clinic_id,label,token_hash)
  values(cid,coalesce(nullif(btrim(p_label),''),'Reception kiosk'),encode(digest(token_value,'sha256'),'hex'))
  returning id into kid;
  return jsonb_build_object('kiosk_id',kid,'token',token_value,'label',coalesce(nullif(btrim(p_label),''),'Reception kiosk'));
end $$;

create or replace function public.attendance_revoke_kiosk(p_kiosk_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can manage kiosks'; end if;
  update public.clinic_attendance_kiosk_tokens set revoked_at=now() where id=p_kiosk_id and clinic_id=cid and revoked_at is null;
end $$;

create or replace function public.attendance_kiosk_employees(p_token text)
returns table(employee_id uuid, full_name text, role text)
language plpgsql security definer set search_path = public as $$
declare kid uuid; cid uuid;
begin
  select x.kiosk_id,x.clinic_id into kid,cid from public.attendance_kiosk_lookup(p_token) x;
  if kid is null then raise exception 'This kiosk link is invalid or has been revoked'; end if;
  return query select e.id,e.full_name,e.role from public.clinic_employees e where e.clinic_id=cid and e.active order by e.full_name;
end $$;

create or replace function public.attendance_kiosk_action(
  p_token text, p_employee_id uuid, p_pin text, p_request_id uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  kid uuid; cid uuid; emp public.clinic_employees%rowtype; stored_hash text;
  attempt public.clinic_attendance_attempts%rowtype; sess public.clinic_attendance_sessions%rowtype;
  v_now timestamptz := clock_timestamp(); v_timezone text := 'Asia/Kolkata';
  response_value jsonb;
begin
  select x.kiosk_id,x.clinic_id into kid,cid from public.attendance_kiosk_lookup(p_token) x;
  if kid is null then return jsonb_build_object('ok',false,'message','This kiosk is not authorised. Ask the clinic owner to reconnect it.'); end if;
  if p_request_id is null then return jsonb_build_object('ok',false,'message','Please try again.'); end if;
  select * into emp from public.clinic_employees where id=p_employee_id and clinic_id=cid and active for update;
  if emp.id is null then return jsonb_build_object('ok',false,'message','Employee or PIN is incorrect.'); end if;

  -- Idempotency: retrying the same request cannot turn a check-in into a check-out.
  select response into response_value from public.clinic_attendance_actions where kiosk_id=kid and request_id=p_request_id;
  if response_value is not null then return response_value; end if;

  select pin_hash into stored_hash from public.clinic_employee_pins where employee_id=emp.id;
  select * into attempt from public.clinic_attendance_attempts where kiosk_id=kid and employee_id=emp.id for update;
  if attempt.locked_until is not null and attempt.locked_until > v_now then
    return jsonb_build_object('ok',false,'message','Too many incorrect attempts. Please wait 15 minutes or ask the clinic owner for help.');
  end if;
  if p_pin is null or stored_hash is null or p_pin !~ '^[0-9]{6,8}
    insert into public.clinic_attendance_attempts(kiosk_id,employee_id,failed_count,window_started_at,locked_until)
    values(kid,emp.id,1,v_now,null)
    on conflict(kiosk_id,employee_id) do update set
      failed_count=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end,
      window_started_at=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then v_now else clinic_attendance_attempts.window_started_at end,
      locked_until=case when (case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end) >= 5 then v_now + interval '15 minutes' else null end;
    return jsonb_build_object('ok',false,'message','Employee or PIN is incorrect. Check the PIN and try again.');
  end if;
  delete from public.clinic_attendance_attempts where kiosk_id=kid and employee_id=emp.id;

  select coalesce(settings->'attendance'->>'timezone','Asia/Kolkata') into v_timezone
  from public.clinic_settings where clinic_id=cid;
  v_timezone := coalesce(nullif(v_timezone,''),'Asia/Kolkata');

  select * into sess from public.clinic_attendance_sessions
  where clinic_id=cid and employee_id=emp.id and check_out_at is null
  order by check_in_at desc limit 1 for update;

  if sess.id is null then
    insert into public.clinic_attendance_sessions(clinic_id,employee_id,work_date,check_in_at,check_in_source)
    values(cid,emp.id,(v_now at time zone v_timezone)::date,v_now,'KIOSK')
    returning * into sess;
    response_value := jsonb_build_object('ok',true,'event','CHECK_IN','employee',emp.full_name,'timestamp',v_now,'session_id',sess.id);
  else
    update public.clinic_attendance_sessions set check_out_at=v_now,check_out_source='KIOSK'
    where id=sess.id returning * into sess;
    response_value := jsonb_build_object('ok',true,'event','CHECK_OUT','employee',emp.full_name,'timestamp',v_now,'session_id',sess.id);
  end if;

  insert into public.clinic_attendance_actions(kiosk_id,request_id,employee_id,response)
  values(kid,p_request_id,emp.id,response_value);
  return response_value;
end $$;

drop function if exists public.attendance_kiosk_leave_request(text,uuid,text,date,date,text,text,text);
create function public.attendance_kiosk_leave_request(
  p_token text,p_employee_id uuid,p_pin text,p_starts_on date,p_ends_on date,
  p_leave_type text,p_duration text,p_reason text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  kid uuid; cid uuid; hash_value text; lid uuid; emp public.clinic_employees%rowtype;
  attempt public.clinic_attendance_attempts%rowtype; v_now timestamptz := clock_timestamp();
begin
  select x.kiosk_id,x.clinic_id into kid,cid from public.attendance_kiosk_lookup(p_token) x;
  if kid is null then return jsonb_build_object('ok',false,'message','This kiosk is not authorised'); end if;
  if p_starts_on is null or p_ends_on is null or p_ends_on < p_starts_on then raise exception 'Choose a valid leave date range'; end if;
  if p_starts_on < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Leave dates cannot be in the past'; end if;
  if p_leave_type not in ('CASUAL','SICK','PERSONAL','OTHER') then raise exception 'Choose a valid leave type'; end if;
  if p_duration not in ('FULL_DAY','HALF_DAY') or (p_duration='HALF_DAY' and p_starts_on<>p_ends_on) then raise exception 'Half-day leave must be for one date'; end if;
  select * into emp from public.clinic_employees where id=p_employee_id and clinic_id=cid and active for update;
  if emp.id is null then return jsonb_build_object('ok',false,'message','Employee or PIN is incorrect'); end if;
  select * into attempt from public.clinic_attendance_attempts where kiosk_id=kid and employee_id=emp.id for update;
  if attempt.locked_until is not null and attempt.locked_until > v_now then
    return jsonb_build_object('ok',false,'message','Too many incorrect attempts. Please wait 15 minutes or ask the clinic owner for help.');
  end if;
  select pin_hash into hash_value from public.clinic_employee_pins where employee_id=emp.id;
  if p_pin is null or hash_value is null or p_pin !~ '^[0-9]{6,8}$' or crypt(p_pin,hash_value)<>hash_value then
    insert into public.clinic_attendance_attempts(kiosk_id,employee_id,failed_count,window_started_at,locked_until)
    values(kid,emp.id,1,v_now,null)
    on conflict(kiosk_id,employee_id) do update set
      failed_count=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end,
      window_started_at=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then v_now else clinic_attendance_attempts.window_started_at end,
      locked_until=case when (case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end) >= 5 then v_now + interval '15 minutes' else null end;
    return jsonb_build_object('ok',false,'message','Employee or PIN is incorrect. Check the PIN and try again.');
  end if;
  delete from public.clinic_attendance_attempts where kiosk_id=kid and employee_id=emp.id;
  if exists(select 1 from public.clinic_attendance_leave_requests where employee_id=emp.id and status in ('PENDING','APPROVED') and daterange(starts_on,ends_on,'[]') && daterange(p_starts_on,p_ends_on,'[]')) then
    raise exception 'A leave request already exists for one or more selected dates';
  end if;
  insert into public.clinic_attendance_leave_requests(clinic_id,employee_id,starts_on,ends_on,leave_type,duration,reason)
  values(cid,emp.id,p_starts_on,p_ends_on,p_leave_type,p_duration,left(coalesce(p_reason,''),500))
  returning id into lid;
  return jsonb_build_object('ok',true,'request_id',lid,'message','Leave request sent to the clinic owner.');
end $$;

create or replace function public.attendance_review_leave(p_leave_id uuid,p_decision text,p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can review leave'; end if;
  if p_decision not in ('APPROVED','REJECTED') then raise exception 'Invalid leave decision'; end if;
  update public.clinic_attendance_leave_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),500)
  where id=p_leave_id and clinic_id=cid and status='PENDING';
  if not found then raise exception 'Pending leave request not found'; end if;
  if p_decision='APPROVED' and exists(
    select 1 from public.clinic_attendance_leave_requests a
    join public.clinic_attendance_leave_requests b on b.employee_id=a.employee_id and b.id<>a.id
    where a.id=p_leave_id and b.status='APPROVED' and daterange(a.starts_on,a.ends_on,'[]') && daterange(b.starts_on,b.ends_on,'[]')
  ) then raise exception 'This leave overlaps an already approved request'; end if;
end $$;

create or replace function public.attendance_correct_session(
  p_session_id uuid,p_check_in_at timestamptz,p_check_out_at timestamptz,p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; old_row public.clinic_attendance_sessions%rowtype; v_timezone text := 'Asia/Kolkata';
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can correct attendance'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'A correction reason is required'; end if;
  if p_check_in_at is null or p_check_in_at > now() or (p_check_out_at is not null and (p_check_out_at<=p_check_in_at or p_check_out_at>now())) then raise exception 'Enter valid attendance times'; end if;
  select * into old_row from public.clinic_attendance_sessions where id=p_session_id and clinic_id=cid for update;
  if old_row.id is null then raise exception 'Attendance record not found'; end if;
  select coalesce(settings->'attendance'->>'timezone','Asia/Kolkata') into v_timezone from public.clinic_settings where clinic_id=cid;
  v_timezone := coalesce(nullif(v_timezone,''),'Asia/Kolkata');
  insert into public.clinic_attendance_corrections(clinic_id,session_id,employee_id,reason,old_check_in_at,old_check_out_at,new_check_in_at,new_check_out_at,corrected_by)
  values(cid,old_row.id,old_row.employee_id,btrim(p_reason),old_row.check_in_at,old_row.check_out_at,p_check_in_at,p_check_out_at,auth.uid());
  update public.clinic_attendance_sessions set work_date=(p_check_in_at at time zone v_timezone)::date,check_in_at=p_check_in_at,check_out_at=p_check_out_at,check_in_source='ADMIN',check_out_source=case when p_check_out_at is null then null else 'ADMIN' end
  where id=p_session_id;
end $$;

create or replace function public.attendance_add_manual_session(
  p_employee_id uuid,p_check_in_at timestamptz,p_check_out_at timestamptz,p_reason text
 ) returns uuid language plpgsql security definer set search_path = public as $$
declare
  cid uuid; emp public.clinic_employees%rowtype; sid uuid; v_timezone text := 'Asia/Kolkata';
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can add attendance'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'A correction reason is required'; end if;
  if p_check_in_at is null or p_check_in_at > now() or (p_check_out_at is not null and (p_check_out_at<=p_check_in_at or p_check_out_at>now())) then raise exception 'Enter valid attendance times'; end if;
  select * into emp from public.clinic_employees where id=p_employee_id and clinic_id=cid for update;
  if emp.id is null then raise exception 'Employee not found'; end if;
  select coalesce(settings->'attendance'->>'timezone','Asia/Kolkata') into v_timezone from public.clinic_settings where clinic_id=cid;
  v_timezone := coalesce(nullif(v_timezone,''),'Asia/Kolkata');
  insert into public.clinic_attendance_sessions(clinic_id,employee_id,work_date,check_in_at,check_out_at,check_in_source,check_out_source)
  values(cid,emp.id,(p_check_in_at at time zone v_timezone)::date,p_check_in_at,p_check_out_at,'ADMIN',case when p_check_out_at is null then null else 'ADMIN' end)
  returning id into sid;
  insert into public.clinic_attendance_corrections(clinic_id,session_id,employee_id,reason,old_check_in_at,old_check_out_at,new_check_in_at,new_check_out_at,corrected_by)
  values(cid,sid,emp.id,btrim(p_reason),null,null,p_check_in_at,p_check_out_at,auth.uid());
  return sid;
end $$;

-- Row-level security: owner-only dashboard access; kiosk writes happen only through the narrow RPCs above.
alter table public.clinic_employees enable row level security;
alter table public.clinic_employee_pins enable row level security;
alter table public.clinic_attendance_kiosk_tokens enable row level security;
alter table public.clinic_attendance_sessions enable row level security;
alter table public.clinic_attendance_actions enable row level security;
alter table public.clinic_attendance_attempts enable row level security;
alter table public.clinic_attendance_leave_requests enable row level security;
alter table public.clinic_attendance_corrections enable row level security;

drop policy if exists attendance_employees_owner_select on public.clinic_employees;
create policy attendance_employees_owner_select on public.clinic_employees for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_sessions_owner_select on public.clinic_attendance_sessions;
create policy attendance_sessions_owner_select on public.clinic_attendance_sessions for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_leave_owner_select on public.clinic_attendance_leave_requests;
create policy attendance_leave_owner_select on public.clinic_attendance_leave_requests for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_corrections_owner_select on public.clinic_attendance_corrections;
create policy attendance_corrections_owner_select on public.clinic_attendance_corrections for select to authenticated using (clinic_id=public.attendance_owner_clinic());

revoke all on public.clinic_employee_pins,public.clinic_attendance_kiosk_tokens,public.clinic_attendance_actions,public.clinic_attendance_attempts from anon,authenticated;
revoke all on public.clinic_employees,public.clinic_attendance_sessions,public.clinic_attendance_leave_requests,public.clinic_attendance_corrections from anon,authenticated;
grant select on public.clinic_employees,public.clinic_attendance_sessions,public.clinic_attendance_leave_requests,public.clinic_attendance_corrections to authenticated;

revoke all on function public.attendance_owner_clinic() from public,anon;
revoke all on function public.attendance_kiosk_lookup(text) from public,anon,authenticated;
grant execute on function public.attendance_owner_clinic() to authenticated;
grant execute on function public.attendance_save_employee(uuid,text,text,text,boolean) to authenticated;
grant execute on function public.attendance_create_kiosk(text) to authenticated;
grant execute on function public.attendance_revoke_kiosk(uuid) to authenticated;
grant execute on function public.attendance_review_leave(uuid,text,text) to authenticated;
grant execute on function public.attendance_correct_session(uuid,timestamptz,timestamptz,text) to authenticated;
grant execute on function public.attendance_add_manual_session(uuid,timestamptz,timestamptz,text) to authenticated;
grant execute on function public.attendance_kiosk_employees(text) to anon,authenticated;
grant execute on function public.attendance_kiosk_action(text,uuid,text,uuid) to anon,authenticated;
grant execute on function public.attendance_kiosk_leave_request(text,uuid,text,date,date,text,text,text) to anon,authenticated;

insert into public.schema_migrations(version) values ('005_smart_employee_attendance') on conflict do nothing;


-- Audit attendance entities using the application's existing append-only audit ledger.
drop trigger if exists attendance_employees_audit on public.clinic_employees;
create trigger attendance_employees_audit after insert or update or delete on public.clinic_employees for each row execute function public.audit_row();
drop trigger if exists attendance_sessions_audit on public.clinic_attendance_sessions;
create trigger attendance_sessions_audit after insert or update or delete on public.clinic_attendance_sessions for each row execute function public.audit_row();
drop trigger if exists attendance_leave_audit on public.clinic_attendance_leave_requests;
create trigger attendance_leave_audit after insert or update or delete on public.clinic_attendance_leave_requests for each row execute function public.audit_row();
drop trigger if exists attendance_kiosks_audit on public.clinic_attendance_kiosk_tokens;
create trigger attendance_kiosks_audit after insert or update or delete on public.clinic_attendance_kiosk_tokens for each row execute function public.audit_row();

create or replace function public.attendance_list_kiosks()
returns table(id uuid,label text,created_at timestamptz,revoked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.id,k.label,k.created_at,k.revoked_at
  from public.clinic_attendance_kiosk_tokens k
  where k.clinic_id=public.attendance_owner_clinic()
  order by k.created_at desc
$$;

create or replace function public.attendance_update_settings(
  p_start_time time,p_end_time time,p_grace_minutes integer,p_timezone text default 'Asia/Kolkata'
) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; config jsonb;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can change attendance settings'; end if;
  if p_start_time is null or p_end_time is null or p_grace_minutes not between 0 and 180 then raise exception 'Enter valid clinic hours and grace period'; end if;
  if not exists(select 1 from pg_timezone_names where name=p_timezone) then raise exception 'Choose a valid time zone'; end if;
  config := jsonb_build_object('start_time',p_start_time::text,'end_time',p_end_time::text,'grace_minutes',p_grace_minutes,'timezone',p_timezone);
  update public.clinic_settings set settings=jsonb_set(coalesce(settings,'{}'::jsonb),'{attendance}',config,true) where clinic_id=cid;
  if not found then insert into public.clinic_settings(clinic_id,settings) values(cid,jsonb_build_object('attendance',config)); end if;
end $$;

grant execute on function public.attendance_list_kiosks() to authenticated;
grant execute on function public.attendance_update_settings(time,time,integer,text) to authenticated;
 or crypt(p_pin,stored_hash) <> stored_hash then
    insert into public.clinic_attendance_attempts(kiosk_id,employee_id,failed_count,window_started_at,locked_until)
    values(kid,emp.id,1,v_now,null)
    on conflict(kiosk_id,employee_id) do update set
      failed_count=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end,
      window_started_at=case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then v_now else clinic_attendance_attempts.window_started_at end,
      locked_until=case when (case when clinic_attendance_attempts.window_started_at < v_now - interval '15 minutes' then 1 else clinic_attendance_attempts.failed_count+1 end) >= 5 then v_now + interval '15 minutes' else null end;
    return jsonb_build_object('ok',false,'message','Employee or PIN is incorrect. Check the PIN and try again.');
  end if;
  delete from public.clinic_attendance_attempts where kiosk_id=kid and employee_id=emp.id;

  select coalesce(settings->'attendance'->>'timezone','Asia/Kolkata') into v_timezone
  from public.clinic_settings where clinic_id=cid;
  v_timezone := coalesce(nullif(v_timezone,''),'Asia/Kolkata');

  select * into sess from public.clinic_attendance_sessions
  where clinic_id=cid and employee_id=emp.id and check_out_at is null
  order by check_in_at desc limit 1 for update;

  if sess.id is null then
    insert into public.clinic_attendance_sessions(clinic_id,employee_id,work_date,check_in_at,check_in_source)
    values(cid,emp.id,(v_now at time zone v_timezone)::date,v_now,'KIOSK')
    returning * into sess;
    response_value := jsonb_build_object('ok',true,'event','CHECK_IN','employee',emp.full_name,'timestamp',v_now,'session_id',sess.id);
  else
    update public.clinic_attendance_sessions set check_out_at=v_now,check_out_source='KIOSK'
    where id=sess.id returning * into sess;
    response_value := jsonb_build_object('ok',true,'event','CHECK_OUT','employee',emp.full_name,'timestamp',v_now,'session_id',sess.id);
  end if;

  insert into public.clinic_attendance_actions(kiosk_id,request_id,employee_id,response)
  values(kid,p_request_id,emp.id,response_value);
  return response_value;
end $$;

create or replace function public.attendance_kiosk_leave_request(
  p_token text,p_employee_id uuid,p_pin text,p_starts_on date,p_ends_on date,
  p_leave_type text,p_duration text,p_reason text default ''
) returns uuid language plpgsql security definer set search_path = public as $$
declare kid uuid; cid uuid; hash_value text; lid uuid;
begin
  select x.kiosk_id,x.clinic_id into kid,cid from public.attendance_kiosk_lookup(p_token) x;
  if kid is null then raise exception 'This kiosk is not authorised'; end if;
  if p_starts_on is null or p_ends_on is null or p_ends_on < p_starts_on then raise exception 'Choose a valid leave date range'; end if;
  if p_starts_on < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Leave dates cannot be in the past'; end if;
  if p_leave_type not in ('CASUAL','SICK','PERSONAL','OTHER') then raise exception 'Choose a valid leave type'; end if;
  if p_duration not in ('FULL_DAY','HALF_DAY') or (p_duration='HALF_DAY' and p_starts_on<>p_ends_on) then raise exception 'Half-day leave must be for one date'; end if;
  select pin_hash into hash_value from public.clinic_employee_pins where employee_id=p_employee_id;
  if hash_value is null or p_pin !~ '^[0-9]{6,8}$' or crypt(p_pin,hash_value)<>hash_value then raise exception 'Employee or PIN is incorrect'; end if;
  if not exists(select 1 from public.clinic_employees where id=p_employee_id and clinic_id=cid and active) then raise exception 'Employee or PIN is incorrect'; end if;
  if exists(select 1 from public.clinic_attendance_leave_requests where employee_id=p_employee_id and status in ('PENDING','APPROVED') and daterange(starts_on,ends_on,'[]') && daterange(p_starts_on,p_ends_on,'[]')) then raise exception 'A leave request already exists for one or more selected dates'; end if;
  insert into public.clinic_attendance_leave_requests(clinic_id,employee_id,starts_on,ends_on,leave_type,duration,reason)
  values(cid,p_employee_id,p_starts_on,p_ends_on,p_leave_type,p_duration,left(coalesce(p_reason,''),500))
  returning id into lid;
  return lid;
end $$;

create or replace function public.attendance_review_leave(p_leave_id uuid,p_decision text,p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can review leave'; end if;
  if p_decision not in ('APPROVED','REJECTED') then raise exception 'Invalid leave decision'; end if;
  update public.clinic_attendance_leave_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),500)
  where id=p_leave_id and clinic_id=cid and status='PENDING';
  if not found then raise exception 'Pending leave request not found'; end if;
  if p_decision='APPROVED' and exists(
    select 1 from public.clinic_attendance_leave_requests a
    join public.clinic_attendance_leave_requests b on b.employee_id=a.employee_id and b.id<>a.id
    where a.id=p_leave_id and b.status='APPROVED' and daterange(a.starts_on,a.ends_on,'[]') && daterange(b.starts_on,b.ends_on,'[]')
  ) then raise exception 'This leave overlaps an already approved request'; end if;
end $$;

create or replace function public.attendance_correct_session(
  p_session_id uuid,p_check_in_at timestamptz,p_check_out_at timestamptz,p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; old_row public.clinic_attendance_sessions%rowtype;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can correct attendance'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'A correction reason is required'; end if;
  if p_check_in_at is null or (p_check_out_at is not null and p_check_out_at<=p_check_in_at) then raise exception 'Enter valid attendance times'; end if;
  select * into old_row from public.clinic_attendance_sessions where id=p_session_id and clinic_id=cid for update;
  if old_row.id is null then raise exception 'Attendance record not found'; end if;
  insert into public.clinic_attendance_corrections(clinic_id,session_id,employee_id,reason,old_check_in_at,old_check_out_at,new_check_in_at,new_check_out_at,corrected_by)
  values(cid,old_row.id,old_row.employee_id,btrim(p_reason),old_row.check_in_at,old_row.check_out_at,p_check_in_at,p_check_out_at,auth.uid());
  update public.clinic_attendance_sessions set check_in_at=p_check_in_at,check_out_at=p_check_out_at,check_in_source='ADMIN',check_out_source=case when p_check_out_at is null then null else 'ADMIN' end
  where id=p_session_id;
end $$;

-- Row-level security: owner-only dashboard access; kiosk writes happen only through the narrow RPCs above.
alter table public.clinic_employees enable row level security;
alter table public.clinic_employee_pins enable row level security;
alter table public.clinic_attendance_kiosk_tokens enable row level security;
alter table public.clinic_attendance_sessions enable row level security;
alter table public.clinic_attendance_actions enable row level security;
alter table public.clinic_attendance_attempts enable row level security;
alter table public.clinic_attendance_leave_requests enable row level security;
alter table public.clinic_attendance_corrections enable row level security;

drop policy if exists attendance_employees_owner_select on public.clinic_employees;
create policy attendance_employees_owner_select on public.clinic_employees for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_sessions_owner_select on public.clinic_attendance_sessions;
create policy attendance_sessions_owner_select on public.clinic_attendance_sessions for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_leave_owner_select on public.clinic_attendance_leave_requests;
create policy attendance_leave_owner_select on public.clinic_attendance_leave_requests for select to authenticated using (clinic_id=public.attendance_owner_clinic());
drop policy if exists attendance_corrections_owner_select on public.clinic_attendance_corrections;
create policy attendance_corrections_owner_select on public.clinic_attendance_corrections for select to authenticated using (clinic_id=public.attendance_owner_clinic());

revoke all on public.clinic_employee_pins,public.clinic_attendance_kiosk_tokens,public.clinic_attendance_actions,public.clinic_attendance_attempts from anon,authenticated;
revoke all on public.clinic_employees,public.clinic_attendance_sessions,public.clinic_attendance_leave_requests,public.clinic_attendance_corrections from anon,authenticated;
grant select on public.clinic_employees,public.clinic_attendance_sessions,public.clinic_attendance_leave_requests,public.clinic_attendance_corrections to authenticated;

revoke all on function public.attendance_owner_clinic() from public,anon;
revoke all on function public.attendance_kiosk_lookup(text) from public,anon,authenticated;
grant execute on function public.attendance_owner_clinic() to authenticated;
grant execute on function public.attendance_save_employee(uuid,text,text,text,boolean) to authenticated;
grant execute on function public.attendance_create_kiosk(text) to authenticated;
grant execute on function public.attendance_revoke_kiosk(uuid) to authenticated;
grant execute on function public.attendance_review_leave(uuid,text,text) to authenticated;
grant execute on function public.attendance_correct_session(uuid,timestamptz,timestamptz,text) to authenticated;
grant execute on function public.attendance_kiosk_employees(text) to anon,authenticated;
grant execute on function public.attendance_kiosk_action(text,uuid,text,uuid) to anon,authenticated;
grant execute on function public.attendance_kiosk_leave_request(text,uuid,text,date,date,text,text,text) to anon,authenticated;

insert into public.schema_migrations(version) values ('005_smart_employee_attendance') on conflict do nothing;


-- Audit attendance entities using the application's existing append-only audit ledger.
drop trigger if exists attendance_employees_audit on public.clinic_employees;
create trigger attendance_employees_audit after insert or update or delete on public.clinic_employees for each row execute function public.audit_row();
drop trigger if exists attendance_sessions_audit on public.clinic_attendance_sessions;
create trigger attendance_sessions_audit after insert or update or delete on public.clinic_attendance_sessions for each row execute function public.audit_row();
drop trigger if exists attendance_leave_audit on public.clinic_attendance_leave_requests;
create trigger attendance_leave_audit after insert or update or delete on public.clinic_attendance_leave_requests for each row execute function public.audit_row();
drop trigger if exists attendance_kiosks_audit on public.clinic_attendance_kiosk_tokens;
create trigger attendance_kiosks_audit after insert or update or delete on public.clinic_attendance_kiosk_tokens for each row execute function public.audit_row();

create or replace function public.attendance_list_kiosks()
returns table(id uuid,label text,created_at timestamptz,revoked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.id,k.label,k.created_at,k.revoked_at
  from public.clinic_attendance_kiosk_tokens k
  where k.clinic_id=public.attendance_owner_clinic()
  order by k.created_at desc
$$;

create or replace function public.attendance_update_settings(
  p_start_time time,p_end_time time,p_grace_minutes integer,p_timezone text default 'Asia/Kolkata'
) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; config jsonb;
begin
  cid := public.attendance_owner_clinic();
  if cid is null then raise exception 'Only a clinic owner can change attendance settings'; end if;
  if p_start_time is null or p_end_time is null or p_grace_minutes not between 0 and 180 then raise exception 'Enter valid clinic hours and grace period'; end if;
  if not exists(select 1 from pg_timezone_names where name=p_timezone) then raise exception 'Choose a valid time zone'; end if;
  config := jsonb_build_object('start_time',p_start_time::text,'end_time',p_end_time::text,'grace_minutes',p_grace_minutes,'timezone',p_timezone);
  update public.clinic_settings set settings=jsonb_set(coalesce(settings,'{}'::jsonb),'{attendance}',config,true) where clinic_id=cid;
  if not found then insert into public.clinic_settings(clinic_id,settings) values(cid,jsonb_build_object('attendance',config)); end if;
end $$;

grant execute on function public.attendance_list_kiosks() to authenticated;
grant execute on function public.attendance_update_settings(time,time,integer,text) to authenticated;
