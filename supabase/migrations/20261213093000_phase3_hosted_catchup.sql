-- Phase 3 hosted catch-up
--
-- The hosted project (musvexzjhqhbjvanpaus) received Phase 3 before several
-- later edits landed in the migration history, so it is missing:
--   1. the idempotency guard in approve_shot,
--   2. the consolidated production cleanup (it still runs the removed
--      productions_cleanup_phase3 trigger),
--   3. the update/delete RPCs for shots and takes,
--   4. the create_take signature that accepts take_is_final.
--
-- This migration replays exactly those deltas. Every statement is idempotent
-- (create or replace, drop ... if exists, revoke/grant), so it is safe to run
-- on an up-to-date database and on a fresh `supabase db reset` alike.


-- 1. Approval guard (replay of 20261212091500_phase3_approval_rpcs.sql)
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

-- 2. Production cleanup consolidation
-- Production cleanup consolidation (Phase 3).
-- The hosted project was provisioned with the earlier form of this migration,
-- which installed a second before-delete trigger (productions_cleanup_phase3).
-- Trigger order is alphabetical, so that trigger ran after the Phase 2 cleanup
-- had already deleted scenes while shots still referenced them (shots.scene_id
-- is ON DELETE RESTRICT). Shooting rows are now deleted inside the single
-- Phase 2 cleanup path, and the duplicate trigger is removed.
drop trigger if exists productions_cleanup_phase3 on public.productions;
drop function if exists private.cleanup_phase3_on_production_delete();

create or replace function private.cleanup_phase2_on_production_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Delete takes first (FK constraint: takes.shot_id -> shots.id)
  delete from public.takes where production_id = old.id;
  -- Then shots, before the Phase 2 cleanup removes scenes
  delete from public.shots where production_id = old.id;

  delete from public.call_sheet_scenes where production_id = old.id;
  delete from public.call_sheet_crew where production_id = old.id;
  delete from public.call_sheet_cast where production_id = old.id;
  delete from public.call_sheets where production_id = old.id;
  delete from public.tasks where production_id = old.id;
  delete from public.casting_actors where production_id = old.id;
  delete from public.crew_members where production_id = old.id;
  delete from public.scenes where production_id = old.id;
  delete from public.task_categories where production_id = old.id;
  return old;
end;
$$;

-- 3. Update/delete RPCs, create_take signature, grants
--    (replay of 20261212092500_phase3_update_delete_rpcs.sql)
-- Phase 3: update/delete RPCs for shots and takes
-- Follows the Phase 2 convention: complete-replacement updates where the API
-- service merges a partial payload with the existing record first, and
-- SQL NULL / empty-string sentinels clear nullable columns.

create or replace function private.update_shot(
  target_production_id uuid,
  target_shot_id uuid,
  new_scene_id uuid,
  new_shot_number text,
  new_description text,
  new_framing text,
  new_lens_rig text,
  new_production_method public.production_method,
  new_camera_roll_card text,
  new_continuity_notes text,
  new_shooting_status public.shooting_status,
  new_approved_by uuid,
  new_approved_at timestamptz
)
returns public.shots
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_shot public.shots;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shooting.manage') then
    raise exception 'You do not have permission to manage shots.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.shots
  set scene_id = new_scene_id,
      shot_number = btrim(new_shot_number),
      description = btrim(new_description),
      framing = nullif(btrim(new_framing), ''),
      lens_rig = nullif(btrim(new_lens_rig), ''),
      production_method = coalesce(new_production_method, 'PRACTICAL'),
      camera_roll_card = nullif(btrim(new_camera_roll_card), ''),
      continuity_notes = nullif(new_continuity_notes, ''),
      shooting_status = coalesce(new_shooting_status, 'YET_TO_SHOOT'),
      approved_by = new_approved_by,
      approved_at = new_approved_at
  where id = target_shot_id
    and production_id = target_production_id
  returning * into updated_shot;

  if not found then
    raise exception 'Shot was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'shot.updated',
    'shot',
    updated_shot.id,
    jsonb_build_object('shot_number', updated_shot.shot_number)
  );

  return updated_shot;
exception
  when unique_violation then
    raise exception 'A shot with this shot number already exists.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more shot values are invalid.'
      using errcode = 'check_violation';
  when foreign_key_violation then
    raise exception 'The target scene does not exist in this production.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.update_shot(
  target_production_id uuid,
  target_shot_id uuid,
  new_scene_id uuid,
  new_shot_number text,
  new_description text,
  new_framing text,
  new_lens_rig text,
  new_production_method public.production_method,
  new_camera_roll_card text,
  new_continuity_notes text,
  new_shooting_status public.shooting_status,
  new_approved_by uuid,
  new_approved_at timestamptz
)
returns public.shots
language sql
security invoker
set search_path = ''
as $$
  select private.update_shot(
    target_production_id,
    target_shot_id,
    new_scene_id,
    new_shot_number,
    new_description,
    new_framing,
    new_lens_rig,
    new_production_method,
    new_camera_roll_card,
    new_continuity_notes,
    new_shooting_status,
    new_approved_by,
    new_approved_at
  );
$$;

create or replace function private.delete_shot(
  target_production_id uuid,
  target_shot_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_shot public.shots;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shooting.manage') then
    raise exception 'You do not have permission to manage shots.'
      using errcode = 'insufficient_privilege';
  end if;

  select shot.* into existing_shot
  from public.shots shot
  where shot.id = target_shot_id
    and shot.production_id = target_production_id;

  if not found then
    raise exception 'Shot was not found.' using errcode = 'no_data_found';
  end if;

  -- Takes cascade from the shot FK.
  delete from public.shots
  where id = target_shot_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'shot.deleted',
    'shot',
    target_shot_id,
    jsonb_build_object('shot_number', existing_shot.shot_number)
  );

  return target_shot_id;
end;
$$;

create or replace function public.delete_shot(
  target_production_id uuid,
  target_shot_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_shot(target_production_id, target_shot_id);
$$;

create or replace function private.update_take(
  target_production_id uuid,
  target_take_id uuid,
  new_shot_id uuid,
  new_take_number integer,
  new_clip_filename text,
  new_camera_identifier text,
  new_recording_metadata jsonb,
  new_take_notes text,
  new_is_final boolean
)
returns public.takes
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_take public.takes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shooting.manage') then
    raise exception 'You do not have permission to manage takes.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.takes
  set shot_id = new_shot_id,
      take_number = new_take_number,
      clip_filename = btrim(new_clip_filename),
      camera_identifier = nullif(btrim(new_camera_identifier), ''),
      recording_metadata = new_recording_metadata,
      take_notes = nullif(new_take_notes, ''),
      is_final = coalesce(new_is_final, false)
  where id = target_take_id
    and production_id = target_production_id
  returning * into updated_take;

  if not found then
    raise exception 'Take was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'take.updated',
    'take',
    updated_take.id,
    jsonb_build_object('take_number', updated_take.take_number)
  );

  return updated_take;
exception
  when unique_violation then
    raise exception 'A take with this take number already exists for the shot.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more take values are invalid.'
      using errcode = 'check_violation';
  when foreign_key_violation then
    raise exception 'The target shot does not exist in this production.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.update_take(
  target_production_id uuid,
  target_take_id uuid,
  new_shot_id uuid,
  new_take_number integer,
  new_clip_filename text,
  new_camera_identifier text,
  new_recording_metadata jsonb,
  new_take_notes text,
  new_is_final boolean
)
returns public.takes
language sql
security invoker
set search_path = ''
as $$
  select private.update_take(
    target_production_id,
    target_take_id,
    new_shot_id,
    new_take_number,
    new_clip_filename,
    new_camera_identifier,
    new_recording_metadata,
    new_take_notes,
    new_is_final
  );
$$;

create or replace function private.delete_take(
  target_production_id uuid,
  target_take_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_take public.takes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shooting.manage') then
    raise exception 'You do not have permission to manage takes.'
      using errcode = 'insufficient_privilege';
  end if;

  select take.* into existing_take
  from public.takes take
  where take.id = target_take_id
    and take.production_id = target_production_id;

  if not found then
    raise exception 'Take was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.takes
  where id = target_take_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'take.deleted',
    'take',
    target_take_id,
    jsonb_build_object('take_number', existing_take.take_number)
  );

  return target_take_id;
end;
$$;

create or replace function public.delete_take(
  target_production_id uuid,
  target_take_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_take(target_production_id, target_take_id);
$$;

-- create_take originally shipped without an is_final input; replace the
-- signature so a take can be created as final in the same transaction.
drop function if exists public.create_take(uuid, uuid, integer, text, text, jsonb, text);
drop function if exists private.create_take(uuid, uuid, integer, text, text, jsonb, text);

create or replace function private.create_take(
  target_production_id uuid,
  target_shot_id uuid,
  take_number integer,
  clip_filename text,
  camera_identifier text default null,
  recording_metadata jsonb default null,
  take_notes text default null,
  take_is_final boolean default null
)
returns public.takes
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_take public.takes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'shooting.manage') then
    raise exception 'You do not have permission to manage shots/takes.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.takes (
    production_id,
    shot_id,
    take_number,
    clip_filename,
    camera_identifier,
    recording_metadata,
    take_notes,
    is_final,
    created_by
  )
  values (
    target_production_id,
    target_shot_id,
    take_number,
    btrim(clip_filename),
    nullif(btrim(camera_identifier), ''),
    recording_metadata,
    nullif(take_notes, ''),
    coalesce(take_is_final, false),
    current_user_id
  )
  returning * into created_take;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'take.created',
    'take',
    created_take.id,
    jsonb_build_object('take_number', created_take.take_number)
  );

  return created_take;
exception
  when unique_violation then
    raise exception 'A take with this take number already exists for the shot.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function public.create_take(
  target_production_id uuid,
  target_shot_id uuid,
  take_number integer,
  clip_filename text,
  camera_identifier text default null,
  recording_metadata jsonb default null,
  take_notes text default null,
  take_is_final boolean default null
)
returns public.takes
language sql
security invoker
set search_path = ''
as $$
  select private.create_take(
    target_production_id,
    target_shot_id,
    take_number,
    clip_filename,
    camera_identifier,
    recording_metadata,
    take_notes,
    take_is_final
  );
$$;

-- Grants
revoke all on function public.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean) from public, anon;
revoke all on function private.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean) from public, anon;
revoke all on function public.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz) from public, anon;
revoke all on function public.delete_shot(uuid, uuid) from public, anon;
revoke all on function public.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean) from public, anon;
revoke all on function public.delete_take(uuid, uuid) from public, anon;

revoke all on function private.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz) from public, anon;
revoke all on function private.delete_shot(uuid, uuid) from public, anon;
revoke all on function private.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean) from public, anon;
revoke all on function private.delete_take(uuid, uuid) from public, anon;

grant execute on function public.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function public.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz) to authenticated;
grant execute on function public.delete_shot(uuid, uuid) to authenticated;
grant execute on function public.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function public.delete_take(uuid, uuid) to authenticated;

-- The revoked private functions must be executable by `authenticated`: the
-- public wrappers are `security invoker` and call them as the caller.
grant execute on function private.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function private.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz) to authenticated;
grant execute on function private.delete_shot(uuid, uuid) to authenticated;
grant execute on function private.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function private.delete_take(uuid, uuid) to authenticated;
