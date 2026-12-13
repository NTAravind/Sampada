-- RPCs for Shooting workflow
-- Shots
create or replace function private.create_shot(
  target_production_id uuid,
  target_scene_id uuid,
  shot_number text,
  description text,
  framing text default null,
  lens_rig text default null,
  production_method public.production_method default 'PRACTICAL',
  camera_roll_card text default null,
  continuity_notes text default null
)
returns public.shots
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_shot public.shots;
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

  insert into public.shots (
    production_id,
    scene_id,
    shot_number,
    description,
    framing,
    lens_rig,
    production_method,
    camera_roll_card,
    continuity_notes,
    created_by
  )
  values (
    target_production_id,
    target_scene_id,
    btrim(shot_number),
    btrim(description),
    nullif(btrim(framing), ''),
    nullif(btrim(lens_rig), ''),
    coalesce(production_method, 'PRACTICAL'),
    nullif(btrim(camera_roll_card), ''),
    nullif(continuity_notes, ''),
    current_user_id
  )
  returning * into created_shot;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'shot.created',
    'shot',
    created_shot.id,
    jsonb_build_object('shot_number', created_shot.shot_number)
  );

  return created_shot;
exception
  when unique_violation then
    raise exception 'A shot with this shot number already exists.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function public.create_shot(
  target_production_id uuid,
  target_scene_id uuid,
  shot_number text,
  description text,
  framing text default null,
  lens_rig text default null,
  production_method public.production_method default 'PRACTICAL',
  camera_roll_card text default null,
  continuity_notes text default null
)
returns public.shots
language sql
security invoker
set search_path = ''
as $$
  select private.create_shot(target_production_id, target_scene_id, shot_number, description, framing, lens_rig, production_method, camera_roll_card, continuity_notes);
$$;
