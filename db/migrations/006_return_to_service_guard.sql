-- 006_return_to_service_guard.sql  (run AFTER 005)
-- Fixes a bypass in 004: equipment marked OUT_OF_SERVICE could return to ACTIVE without approval
-- by passing through UNDER_MAINTENANCE or RETIRED first.
-- Replaces one trigger function only. No table or row is changed. Safe to re-run.
-- NOTE: re-running 004 afterwards restores the old function, so run this file again if you do.
-- Rollback: re-run 004_equipment_operations.sql.

create or replace function public.equipment_record_asset_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'ACTIVE' and (
      (old.status = 'OUT_OF_SERVICE' and not exists (
        select 1 from public.equipment_return_to_service_approvals a
        where a.clinic_id = old.clinic_id and a.equipment_id = old.id
          and a.approved_at > old.updated_at
      ))
      or
      -- left OUT_OF_SERVICE through another status and never approved since
      (old.status <> 'OUT_OF_SERVICE' and exists (
        select 1 from public.equipment_status_history h
        where h.clinic_id = old.clinic_id and h.equipment_id = old.id
          and h.old_status = 'OUT_OF_SERVICE'
          and not exists (
            select 1 from public.equipment_return_to_service_approvals a
            where a.clinic_id = h.clinic_id and a.equipment_id = h.equipment_id
              and a.approved_at >= h.changed_at
          )
      ))
    ) then
      raise exception 'Return to service requires an owner approval with documented verification. Mark the equipment out of service, then approve it in Breakdowns.';
    end if;
    insert into public.equipment_status_history(clinic_id,equipment_id,old_status,new_status,changed_by,reason)
    values (new.clinic_id,new.id,old.status,new.status,auth.uid(),coalesce(new.notes,''));
    insert into public.equipment_activity_log(clinic_id,equipment_id,actor,action,details)
    values (new.clinic_id,new.id,auth.uid(),'ASSET_STATUS_CHANGED',
      jsonb_build_object('from',old.status,'to',new.status));
  end if;
  return new;
end $$;

insert into public.schema_migrations(version) values ('006_return_to_service_guard') on conflict do nothing;
