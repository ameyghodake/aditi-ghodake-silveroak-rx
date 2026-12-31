-- Real PostgreSQL smoke test for migration 004. Runs against disposable CI data and rolls back.
begin;

insert into public.clinics(id,name)
values ('10000000-0000-0000-0000-000000000001','Equipment CI Test Clinic');

insert into auth.users(id,email) values
  ('20000000-0000-0000-0000-000000000001','owner-equipment-ci@example.test'),
  ('20000000-0000-0000-0000-000000000002','tech-equipment-ci@example.test'),
  ('20000000-0000-0000-0000-000000000003','staff-equipment-ci@example.test');

insert into public.clinic_members(clinic_id,user_id,role) values
  ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','owner'),
  ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','technician'),
  ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003','staff');

set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);

do $$
declare
  v_clinic uuid := '10000000-0000-0000-0000-000000000001';
  v_asset uuid := '30000000-0000-0000-0000-000000000001';
  v_plan uuid := '40000000-0000-0000-0000-000000000001';
  v_usage_plan uuid := '40000000-0000-0000-0000-000000000002';
  v_assigned_order uuid := '50000000-0000-0000-0000-000000000001';
  v_other_order uuid := '50000000-0000-0000-0000-000000000002';
  v_checklist uuid := '60000000-0000-0000-0000-000000000001';
  v_incident uuid;
  v_generated integer;
  v_status text;
  v_due timestamptz;
begin
  -- Authenticated owner can create clinic-scoped equipment using explicit grants + RLS.
  insert into public.equipment_assets(
    id,clinic_id,asset_code,name,manufacturer,model,serial_number,status
  ) values (
    v_asset,v_clinic,'CI-AUT-001','CI Autoclave','CI Dental','Model A','SERIAL-CI-001','ACTIVE'
  );

  -- Date-based plan generation is idempotent.
  insert into public.equipment_maintenance_plans(
    id,clinic_id,equipment_id,title,maintenance_type,recurrence_unit,
    recurrence_interval,next_due_at,timezone,enabled,instructions
  ) values (
    v_plan,v_clinic,v_asset,'CI annual service','PREVENTIVE','DAY',
    3650,now()+interval '1 hour','Asia/Kolkata',true,'CI manufacturer reference'
  );
  v_generated := public.generate_equipment_due_work_orders(v_clinic,14);
  if v_generated <> 1 then
    raise exception 'Expected one generated date-based work order, got %',v_generated;
  end if;
  v_generated := public.generate_equipment_due_work_orders(v_clinic,14);
  if v_generated <> 0 then
    raise exception 'Repeated generation was not idempotent; created % duplicate work orders',v_generated;
  end if;

  -- Usage-based maintenance triggers one work order at its recorded threshold.
  insert into public.equipment_maintenance_plans(
    id,clinic_id,equipment_id,title,maintenance_type,recurrence_unit,
    recurrence_interval,timezone,enabled,instructions,usage_metric,usage_threshold
  ) values (
    v_usage_plan,v_clinic,v_asset,'CI cycle service','PREVENTIVE','USAGE',
    1,'Asia/Kolkata',true,'CI usage threshold','cycles',100
  );
  v_generated := public.record_equipment_usage_reading(v_asset,'cycles',100,'cycles','First threshold reading');
  if v_generated <> 1 then
    raise exception 'Expected one usage-triggered work order, got %',v_generated;
  end if;
  v_generated := public.record_equipment_usage_reading(v_asset,'cycles',100,'cycles','Repeated reading');
  if v_generated <> 0 then
    raise exception 'Repeated usage reading created a duplicate work order';
  end if;

  -- Owner can create assigned work orders and required checklist items.
  insert into public.equipment_work_orders(
    id,clinic_id,equipment_id,work_order_code,title,work_type,status,priority,
    scheduled_at,assigned_to,estimated_minutes,instructions
  ) values
    (v_assigned_order,v_clinic,v_asset,'WO-CI-ASSIGNED','CI assigned service','CORRECTIVE','SCHEDULED','MEDIUM',now()+interval '1 day','20000000-0000-0000-0000-000000000002',60,'CI'),
    (v_other_order,v_clinic,v_asset,'WO-CI-OTHER','CI other service','CORRECTIVE','SCHEDULED','MEDIUM',now()+interval '2 days','20000000-0000-0000-0000-000000000003',60,'CI');

  insert into public.equipment_work_order_checklist_items(
    id,clinic_id,work_order_id,label,response_type,is_required,result,completed
  ) values (v_checklist,v_clinic,v_assigned_order,'CI safety check','PASS_FAIL',true,'PENDING',false);

  -- The assigned technician can update their own checklist but cannot rebind it
  -- to a work order assigned to another user (WITH CHECK is verified here).
  perform set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
  if (select count(*) from public.equipment_work_order_checklist_items where id=v_checklist) <> 1 then
    raise exception 'Assigned technician cannot read their own checklist';
  end if;
  begin
    update public.equipment_work_order_checklist_items
      set work_order_id=v_other_order where id=v_checklist;
    if found then
      raise exception 'Checklist rebinding to another technician work order unexpectedly succeeded';
    end if;
  exception when insufficient_privilege then
    null;
  end;
  update public.equipment_work_order_checklist_items
    set result='PASS',completed=true,completed_by=auth.uid(),completed_at=now()
    where id=v_checklist;
  update public.equipment_work_orders set status='IN_PROGRESS' where id=v_assigned_order;
  update public.equipment_work_orders set status='COMPLETED' where id=v_assigned_order;
  select status into v_status from public.equipment_work_orders where id=v_assigned_order;
  if v_status <> 'COMPLETED' then
    raise exception 'Assigned technician could not complete a work order after checklist completion';
  end if;

  -- Any authenticated clinic member can report a breakdown; unsafe equipment
  -- is marked out of service, and a technician cannot approve its return.
  v_incident := public.report_equipment_breakdown(
    v_asset,'MECHANICAL','CI simulated pressure fault','HIGH','OUT_OF_SERVICE','Isolated from clinical use'
  );
  select status into v_status from public.equipment_assets where id=v_asset;
  if v_status <> 'OUT_OF_SERVICE' then
    raise exception 'Breakdown did not mark the equipment out of service';
  end if;
  begin
    perform public.approve_equipment_return_to_service(
      v_asset,'Technician must not approve return to service',null
    );
    raise exception 'A technician unexpectedly approved return to service';
  exception when raise_exception then
    if sqlerrm = 'A technician unexpectedly approved return to service' then raise; end if;
  end;

  -- Owner resolves the incident, direct status mutation remains blocked,
  -- and the documented approval function is the only restoration path.
  perform set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
  update public.equipment_breakdown_incidents set status='RESOLVED',resolved_at=now()
    where id=v_incident;
  begin
    update public.equipment_assets set status='ACTIVE' where id=v_asset;
    raise exception 'Direct out-of-service to active status update unexpectedly succeeded';
  exception when raise_exception then
    if sqlerrm = 'Direct out-of-service to active status update unexpectedly succeeded' then raise; end if;
  end;
  perform public.approve_equipment_return_to_service(
    v_asset,'Owner verified the service report and confirmed safe return to service',null
  );
  select status into v_status from public.equipment_assets where id=v_asset;
  if v_status <> 'ACTIVE' then
    raise exception 'Authorized return-to-service approval did not restore the equipment';
  end if;
  if (select count(*) from public.equipment_status_history where equipment_id=v_asset) < 2 then
    raise exception 'Equipment status history was not recorded';
  end if;
end $$;

rollback;
