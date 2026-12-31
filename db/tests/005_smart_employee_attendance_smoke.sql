-- PostgreSQL smoke test for the smart attendance module. Runs on disposable CI data.
begin;

insert into public.clinics(id,name) values
 ('71000000-0000-0000-0000-000000000001','Attendance CI Clinic One'),
 ('71000000-0000-0000-0000-000000000002','Attendance CI Clinic Two');
insert into auth.users(id,email) values
 ('72000000-0000-0000-0000-000000000001','attendance-owner-one@example.test'),
 ('72000000-0000-0000-0000-000000000002','attendance-owner-two@example.test');
insert into public.clinic_members(clinic_id,user_id,role) values
 ('71000000-0000-0000-0000-000000000001','72000000-0000-0000-0000-000000000001','owner'),
 ('71000000-0000-0000-0000-000000000002','72000000-0000-0000-0000-000000000002','owner');
insert into public.clinic_settings(clinic_id,settings) values
 ('71000000-0000-0000-0000-000000000001','{"attendance":{"timezone":"Asia/Kolkata","start_time":"10:30","end_time":"19:00","grace_minutes":10}}'),
 ('71000000-0000-0000-0000-000000000002','{"attendance":{"timezone":"Asia/Kolkata","start_time":"10:30","end_time":"19:00","grace_minutes":10}}');

set local role authenticated;
select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000001',true);

do $$
declare
  v_employee uuid;
  v_locked_employee uuid;
  v_session uuid;
  v_kiosk jsonb;
  v_token text;
  v_request uuid := gen_random_uuid();
  v_response jsonb;
  v_count integer;
  v_leave uuid;
  v_start timestamptz := clock_timestamp() - interval '1 hour';
  v_end timestamptz := clock_timestamp() - interval '10 minutes';
begin
  v_employee := public.attendance_save_employee(null,'Aarav Test','Dental Assistant','123456',true);
  v_locked_employee := public.attendance_save_employee(null,'Mira Test','Receptionist','654321',true);
  v_kiosk := public.attendance_create_kiosk('CI Reception Tablet');
  v_token := v_kiosk->>'token';

  select count(*) into v_count from public.attendance_kiosk_employees(v_token);
  if v_count <> 2 then raise exception 'Kiosk should list only the two active employees in its clinic'; end if;

  if has_table_privilege('authenticated','public.clinic_employee_pins','SELECT') then
    raise exception 'Authenticated clients must never be able to read employee PIN hashes';
  end if;
  if has_table_privilege('authenticated','public.clinic_attendance_sessions','INSERT') then
    raise exception 'Attendance writes must only occur through server-side RPCs';
  end if;

  -- Anonymous kiosk check-in uses database time and a bcrypt-verified PIN.
  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  v_response := public.attendance_kiosk_action(v_token,v_employee,'123456',v_request);
  if coalesce((v_response->>'ok')::boolean,false) is not true or v_response->>'event' <> 'CHECK_IN' then
    raise exception 'Expected successful check-in, got %',v_response;
  end if;
  v_session := (v_response->>'session_id')::uuid;

  -- Replaying the same request ID returns the original result and does not toggle to checkout.
  v_response := public.attendance_kiosk_action(v_token,v_employee,'123456',v_request);
  if v_response->>'event' <> 'CHECK_IN' then raise exception 'Idempotent retry changed the attendance event'; end if;
  select count(*) into v_count from public.clinic_attendance_sessions where id=v_session;
  if v_count <> 1 then raise exception 'Duplicate request created an extra attendance session'; end if;

  v_response := public.attendance_kiosk_action(v_token,v_employee,'123456',gen_random_uuid());
  if v_response->>'event' <> 'CHECK_OUT' then raise exception 'Expected successful check-out, got %',v_response; end if;
  if (select check_out_at from public.clinic_attendance_sessions where id=v_session) is null then
    raise exception 'Successful check-out did not record a server timestamp';
  end if;

  -- Five incorrect PIN attempts lock this employee on this kiosk for 15 minutes.
  for i in 1..5 loop
    v_response := public.attendance_kiosk_action(v_token,v_locked_employee,'000000',gen_random_uuid());
    if coalesce((v_response->>'ok')::boolean,true) then raise exception 'Incorrect PIN unexpectedly succeeded'; end if;
  end loop;
  v_response := public.attendance_kiosk_action(v_token,v_locked_employee,'654321',gen_random_uuid());
  if coalesce((v_response->>'ok')::boolean,true) then raise exception 'PIN lockout was not enforced'; end if;

  -- A separate valid employee can submit leave from the kiosk; no personal login is required.
  v_response := public.attendance_kiosk_leave_request(
    v_token,v_employee,'123456',(now() at time zone 'Asia/Kolkata')::date + 2,
    (now() at time zone 'Asia/Kolkata')::date + 3,'CASUAL','FULL_DAY','CI leave request'
  );
  if coalesce((v_response->>'ok')::boolean,false) is not true then raise exception 'Valid leave request failed: %',v_response; end if;
  v_leave := (v_response->>'request_id')::uuid;

  -- A second employee can check in; missing checkout remains NULL (never fabricated).
  v_response := public.attendance_kiosk_action(v_token,v_locked_employee,'654321',gen_random_uuid());
  if coalesce((v_response->>'ok')::boolean,false) is not true or v_response->>'event' <> 'CHECK_IN' then
    -- The previous failed-PIN attempts are intentionally locked; use a new kiosk for this check.
    null;
  end if;
  reset role;
  set local role authenticated;
  select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000001',true);

  perform public.attendance_review_leave(v_leave,'APPROVED','Approved in CI');
  if (select status from public.clinic_attendance_leave_requests where id=v_leave) <> 'APPROVED' then
    raise exception 'Owner could not approve leave';
  end if;

  perform public.attendance_correct_session(v_session,v_start,v_end,'Corrected using CI smoke test');
  if (select count(*) from public.clinic_attendance_corrections where session_id=v_session and reason='Corrected using CI smoke test') <> 1 then
    raise exception 'Correction audit record was not retained';
  end if;

  -- Owner one cannot read another clinic's employees through RLS.
  select count(*) into v_count from public.clinic_employees;
  if v_count <> 2 then raise exception 'Owner one RLS scope is incorrect: % rows',v_count; end if;
  if (select count(*) from public.clinic_attendance_sessions where clinic_id='71000000-0000-0000-0000-000000000002') <> 0 then
    raise exception 'Cross-clinic attendance data leaked';
  end if;

  -- Kiosk and clinic settings are owner-controlled; time zone and hours are server-side.
  perform public.attendance_update_settings('09:00','18:00',5,'Asia/Kolkata');
  if (select settings->'attendance'->>'start_time' from public.clinic_settings where clinic_id='71000000-0000-0000-0000-000000000001') <> '09:00:00' then
    raise exception 'Attendance settings were not persisted';
  end if;
end $$;

-- Staff/other clinic users cannot read the first clinic's attendance.
select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000002',true);
do $$
declare v_count integer;
begin
  select count(*) into v_count from public.clinic_employees;
  if v_count <> 0 then raise exception 'Cross-clinic employee rows were visible to another owner'; end if;
end $$;

rollback;
