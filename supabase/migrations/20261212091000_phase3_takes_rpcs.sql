-- Takes
create or replace function private.create_take(
  target_production_id uuid,
  target_shot_id uuid,
  take_number integer,
  clip_filename text,
  camera_identifier text default null,
  recording_metadata jsonb default null,
  take_notes text default null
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
  take_notes text default null
)
returns public.takes
language sql
security invoker
set search_path = ''
as $$
  select private.create_take(target_production_id, target_shot_id, take_number, clip_filename, camera_identifier, recording_metadata, take_notes);
$$;
