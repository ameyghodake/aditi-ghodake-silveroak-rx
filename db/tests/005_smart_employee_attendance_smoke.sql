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

do $$
begin
  if public.attendance_work_date('2026-12-31 02:00:00+05:30','Asia/Kolkata','22:00','06:00') <> date '2026-12-30' then
    raise exception 'Overnight check-in must belong to the shift start date';
  end if;
  if public.attendance_work_date('2026-12-31 07:00:00+05:30','Asia/Kolkata','22:00','06:00') <> date '2026-12-31' then
    raise exception 'Check-in after overnight shift end must use the current date';
  end if;
end $$;

create temporary table attendance_ci_state (
  employee_id uuid, locked_employee_id uuid, third_employee_id uuid, session_id uuid, third_session_id uuid,
  kiosk_token text, leave_id uuid, other_employee_id uuid, other_kiosk_token text
);
grant select,insert,update on attendance_ci_state to anon,authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000001',true);
do $$
declare
  v_employee uuid; v_locked uuid; v_third uuid; v_kiosk jsonb; v_token text;
  v_other uuid; v_other_kiosk jsonb;
begin
  v_employee := public.attendance_save_employee(null,'Aarav Test','Dental Assistant','123456',true);
  v_locked := public.attendance_save_employee(null,'Mira Test','Receptionist','654321',true);
  v_third := public.attendance_save_employee(null,'Nina Test','Dental Nurse','222222',true);
  v_kiosk := public.attendance_create_kiosk('CI Reception Tablet');
  v_token := v_kiosk->>'token';
  insert into attendance_ci_state(employee_id,locked_employee_id,third_employee_id,kiosk_token)
  values(v_employee,v_locked,v_third,v_token);

  if has_table_privilege('authenticated','public.clinic_employee_pins','SELECT') then
    raise exception 'Authenticated clients must never be able to read employee PIN hashes';
  end if;
  if has_table_privilege('authenticated','public.clinic_attendance_sessions','INSERT') then
    raise exception 'Attendance writes must only occur through server-side RPCs';
  end if;

  perform public.attendance_update_settings('09:00','18:00',5,'Asia/Kolkata');
  if (select settings->'attendance'->>'start_time' from public.clinic_settings where clinic_id='71000000-0000-0000-0000-000000000001') <> '09:00:00' then
    raise exception 'Attendance settings were not persisted';
  end if;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare
  st attendance_ci_state%rowtype; response_value jsonb; request_key uuid := gen_random_uuid();
  v_session uuid; v_leave uuid; v_count integer;
begin
  select * into st from attendance_ci_state limit 1;
  select count(*) into v_count from public.attendance_kiosk_employees(st.kiosk_token);
  if v_count <> 3 then raise exception 'Kiosk should list only the three active employees in its clinic'; end if;
  if not exists(select 1 from public.attendance_kiosk_employees(st.kiosk_token) where id=st.employee_id) then
    raise exception 'Kiosk employee response must expose the employee id expected by the client';
  end if;

  -- Missing and incorrect PINs must never authenticate.
  response_value := public.attendance_kiosk_action(st.kiosk_token,st.employee_id,null,gen_random_uuid());
  if coalesce((response_value->>'ok')::boolean,true) then raise exception 'NULL PIN unexpectedly authenticated'; end if;
  response_value := public.attendance_kiosk_leave_request(st.kiosk_token,st.employee_id,null,(now() at time zone 'Asia/Kolkata')::date+5,(now() at time zone 'Asia/Kolkata')::date+5,'SICK','FULL_DAY','');
  if coalesce((response_value->>'ok')::boolean,true) then raise exception 'NULL PIN unexpectedly submitted leave'; end if;

  -- Anonymous kiosk check-in uses database time and a bcrypt-verified PIN.
  response_value := public.attendance_kiosk_action(st.kiosk_token,st.employee_id,'123456',request_key);
  if coalesce((response_value->>'ok')::boolean,false) is not true or response_value->>'event' <> 'CHECK_IN' then
    raise exception 'Expected successful check-in, got %',response_value;
  end if;
  v_session := (response_value->>'session_id')::uuid;
  update attendance_ci_state set session_id=v_session;

  -- Replaying the same request ID returns the original result and cannot toggle to checkout.
  response_value := public.attendance_kiosk_action(st.kiosk_token,st.employee_id,'123456',request_key);
  if response_value->>'event' <> 'CHECK_IN' then raise exception 'Idempotent retry changed the attendance event'; end if;

  response_value := public.attendance_kiosk_action(st.kiosk_token,st.employee_id,'123456',gen_random_uuid());
  if response_value->>'event' <> 'CHECK_OUT' then raise exception 'Expected successful check-out, got %',response_value; end if;

  -- Five incorrect PIN attempts lock the employee on this kiosk for 15 minutes.
  for i in 1..5 loop
    response_value := public.attendance_kiosk_action(st.kiosk_token,st.locked_employee_id,'000000',gen_random_uuid());
    if coalesce((response_value->>'ok')::boolean,true) then raise exception 'Incorrect PIN unexpectedly succeeded'; end if;
  end loop;
  response_value := public.attendance_kiosk_action(st.kiosk_token,st.locked_employee_id,'654321',gen_random_uuid());
  if coalesce((response_value->>'ok')::boolean,true) then raise exception 'PIN lockout was not enforced'; end if;

  -- Valid leave request via kiosk; employees do not need personal accounts.
  response_value := public.attendance_kiosk_leave_request(
    st.kiosk_token,st.employee_id,'123456',(now() at time zone 'Asia/Kolkata')::date + 2,
    (now() at time zone 'Asia/Kolkata')::date + 3,'CASUAL','FULL_DAY','CI leave request'
  );
  if coalesce((response_value->>'ok')::boolean,false) is not true then raise exception 'Valid leave request failed: %',response_value; end if;
  v_leave := (response_value->>'request_id')::uuid;
  update attendance_ci_state set leave_id=v_leave;

  -- A missing check-out remains NULL; no timestamp is invented.
  response_value := public.attendance_kiosk_action(st.kiosk_token,st.third_employee_id,'222222',gen_random_uuid());
  if coalesce((response_value->>'ok')::boolean,false) is not true or response_value->>'event' <> 'CHECK_IN' then
    raise exception 'Expected third employee check-in, got %',response_value;
  end if;
  update attendance_ci_state set third_session_id=(response_value->>'session_id')::uuid;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000001',true);
do $$
declare st attendance_ci_state%rowtype; v_start timestamptz := clock_timestamp()-interval '1 hour'; v_end timestamptz := clock_timestamp()-interval '10 minutes'; v_count integer;
begin
  select * into st from attendance_ci_state limit 1;
  perform public.attendance_review_leave(st.leave_id,'APPROVED','Approved in CI');
  if (select status from public.clinic_attendance_leave_requests where id=st.leave_id) <> 'APPROVED' then
    raise exception 'Owner could not approve leave';
  end if;

  if (select check_out_at from public.clinic_attendance_sessions where id=st.third_session_id) is not null then
    raise exception 'Missing check-out was incorrectly populated';
  end if;

  perform public.attendance_correct_session(st.session_id,v_start,v_end,'Corrected using CI smoke test');
  if (select count(*) from public.clinic_attendance_corrections where session_id=st.session_id and reason='Corrected using CI smoke test') <> 1 then
    raise exception 'Correction audit record was not retained';
  end if;

  perform public.attendance_add_manual_session(st.locked_employee_id,v_start-interval '2 hours',v_end-interval '2 hours','Missed check-in entered by owner in CI');
  if (select count(*) from public.clinic_attendance_corrections where employee_id=st.locked_employee_id and reason='Missed check-in entered by owner in CI' and old_check_in_at is null) <> 1 then
    raise exception 'Manual attendance correction did not preserve its audit reason';
  end if;

  select count(*) into v_count from public.clinic_employees;
  if v_count <> 3 then raise exception 'Owner one RLS scope is incorrect: % rows',v_count; end if;
  if (select count(*) from public.clinic_attendance_sessions where clinic_id='71000000-0000-0000-0000-000000000002') <> 0 then
    raise exception 'Cross-clinic attendance data leaked';
  end if;
end $$;

-- A different clinic owner cannot read the first clinic's employee or attendance data.
select set_config('request.jwt.claim.sub','72000000-0000-0000-0000-000000000002',true);
do $$
declare v_count integer; v_employee uuid; v_kiosk jsonb; st attendance_ci_state%rowtype; response_value jsonb;
begin
  select count(*) into v_count from public.clinic_employees;
  if v_count <> 0 then raise exception 'Cross-clinic employee rows were visible to another owner'; end if;
  v_employee := public.attendance_save_employee(null,'Other Clinic Employee','Assistant','987654',true);
  v_kiosk := public.attendance_create_kiosk('Clinic Two Kiosk');
  update attendance_ci_state set other_employee_id=v_employee,other_kiosk_token=v_kiosk->>'token';
  select * into st from attendance_ci_state limit 1;
  -- A token from clinic one cannot authenticate an employee from clinic two.
  response_value := public.attendance_kiosk_action(st.kiosk_token,v_employee,'987654',gen_random_uuid());
  if coalesce((response_value->>'ok')::boolean,true) then raise exception 'Cross-clinic kiosk access unexpectedly succeeded'; end if;
  if (select count(*) from public.attendance_kiosk_employees(st.kiosk_token)) <> 3 then
    raise exception 'Kiosk directory exposed another clinic employee';
  end if;
end $$;

rollback;
