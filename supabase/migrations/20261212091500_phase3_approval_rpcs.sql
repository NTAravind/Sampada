-- Approval and selection
create or replace function private.approve_shot(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid
)
returns public.shots
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  shot_record public.shots;
  take_record public.takes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shots.approve') then
    raise exception 'You do not have permission to approve shots.'
      using errcode = 'insufficient_privilege';
  end if;

  select * into shot_record from public.shots where id = target_shot_id and production_id = target_production_id;
  if not found then raise exception 'Shot was not found.' using errcode = 'no_data_found'; end if;

  select * into take_record from public.takes where id = target_take_id and shot_id = target_shot_id and production_id = target_production_id;
  if not found then raise exception 'Take does not belong to the shot.' using errcode = 'foreign_key_violation'; end if;

  -- Re-approving a shot that is already approved with its final take is a
  -- no-op, so repeated approvals never duplicate audit or event records.
  if shot_record.shooting_status = 'FINAL_OK' and take_record.is_final then
    return shot_record;
  end if;

  -- 1. Set current final takes to false, then set the selected take as final
  update public.takes set is_final = false where shot_id = target_shot_id and is_final = true;
  update public.takes set is_final = true where id = target_take_id;

  -- 2. Approve shot
  update public.shots
  set shooting_status = 'FINAL_OK',
      approved_by = current_user_id,
      approved_at = now()
  where id = target_shot_id
  returning * into shot_record;

  -- 3. Audit
  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'shot.approved',
    'shot',
    shot_record.id,
    jsonb_build_object('shot_number', shot_record.shot_number, 'take_id', target_take_id)
  );

  return shot_record;
end;
$$;

create or replace function public.approve_shot(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid
)
returns public.shots
language sql
security invoker
set search_path = ''
as $$
  select private.approve_shot(target_production_id, target_shot_id, target_take_id);
$$;
