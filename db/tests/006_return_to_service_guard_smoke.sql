-- Return-to-service cannot be bypassed through an intermediate status. Disposable data only.
begin;
insert into public.clinics(id,name) values ('91000000-0000-0000-0000-000000000001','RTS CI');
insert into auth.users(id,email) values ('92000000-0000-0000-0000-000000000001','rts-owner@example.test');
insert into public.clinic_members(clinic_id,user_id,role) values ('91000000-0000-0000-0000-000000000001','92000000-0000-0000-0000-000000000001','owner');
insert into public.equipment_assets(id,clinic_id,asset_code,name,status)
values ('93000000-0000-0000-0000-000000000001','91000000-0000-0000-0000-000000000001','RTS-1','Autoclave','OUT_OF_SERVICE');
set local role authenticated;
set local request.jwt.claim.sub='92000000-0000-0000-0000-000000000001';
do $$
declare aid uuid := '93000000-0000-0000-0000-000000000001'; via text;
begin
  foreach via in array array['UNDER_MAINTENANCE','RETIRED'] loop
    update public.equipment_assets set status=via where id=aid;
    begin
      update public.equipment_assets set status='ACTIVE' where id=aid;
      raise exception 'BYPASS through %', via;
    exception when others then
      if sqlerrm not like 'Return to service requires%' then raise; end if;
    end;
    update public.equipment_assets set status='OUT_OF_SERVICE' where id=aid;
  end loop;
  perform public.approve_equipment_return_to_service(aid,'Verified full sterilisation cycle and test strip');
  if (select status from public.equipment_assets where id=aid) <> 'ACTIVE' then raise exception 'approval did not restore'; end if;
  -- after a recorded approval, ordinary maintenance transitions still work
  update public.equipment_assets set status='UNDER_MAINTENANCE' where id=aid;
  update public.equipment_assets set status='ACTIVE' where id=aid;
end $$;
rollback;
