-- Phase 5B: Moodboard RPCs
--
-- Every mutation is a private `security definer` implementation behind a
-- public `security invoker` wrapper. The implementations re-resolve the
-- actor from `auth.uid()`, re-check the membership and the capability, and
-- write the audit and event rows in the same transaction as the state
-- change.
--
-- The grid size is the shared snap-to-grid step, in canvas units. It
-- matches `MOODBOARD_GRID_SIZE` in `@sampada/types`.

-- Grid snapping -------------------------------------------------------------

-- The snap-to-grid step, in canvas units. It matches
-- `MOODBOARD_GRID_SIZE` in `@sampada/types`, so the client and the server
-- agree on where a card lands.
create or replace function private.snap_to_moodboard_grid(value numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when value is null then null
    else round(value / 8) * 8
  end;
$$;

-- Boards -------------------------------------------------------------------

create or replace function private.create_moodboard(
  target_production_id uuid,
  new_title text,
  new_description text
)
returns public.moodboards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_board public.moodboards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_title is null or char_length(btrim(new_title)) < 2 then
    raise exception 'The moodboard title must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is not null and char_length(btrim(new_description)) > 2000 then
    raise exception 'The moodboard description must be 2000 characters or less.'
      using errcode = 'check_violation';
  end if;

  insert into public.moodboards (
    production_id,
    title,
    description,
    created_by
  )
  values (
    target_production_id,
    btrim(new_title),
    nullif(btrim(new_description), ''),
    current_user_id
  )
  returning * into created_board;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard.created',
    'moodboard',
    created_board.id,
    jsonb_build_object('title', created_board.title)
  );

  return created_board;
end;
$$;

create or replace function public.create_moodboard(
  target_production_id uuid,
  new_title text,
  new_description text
)
returns public.moodboards
language sql
security invoker
set search_path = ''
as $$
  select private.create_moodboard(
    target_production_id,
    new_title,
    new_description
  );
$$;

create or replace function private.update_moodboard(
  target_production_id uuid,
  target_moodboard_id uuid,
  new_title text,
  new_description text
)
returns public.moodboards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_board public.moodboards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_title is null or char_length(btrim(new_title)) < 2 then
    raise exception 'The moodboard title must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is not null and char_length(btrim(new_description)) > 2000 then
    raise exception 'The moodboard description must be 2000 characters or less.'
      using errcode = 'check_violation';
  end if;

  update public.moodboards
  set title = btrim(new_title),
      description = nullif(btrim(new_description), '')
  where id = target_moodboard_id
    and production_id = target_production_id
  returning * into updated_board;

  if updated_board.id is null then
    raise exception 'The moodboard was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard.updated',
    'moodboard',
    updated_board.id,
    jsonb_build_object('title', updated_board.title)
  );

  return updated_board;
end;
$$;

create or replace function public.update_moodboard(
  target_production_id uuid,
  target_moodboard_id uuid,
  new_title text,
  new_description text
)
returns public.moodboards
language sql
security invoker
set search_path = ''
as $$
  select private.update_moodboard(
    target_production_id,
    target_moodboard_id,
    new_title,
    new_description
  );
$$;

create or replace function private.delete_moodboard(
  target_production_id uuid,
  target_moodboard_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.moodboards
  where id = target_moodboard_id
    and production_id = target_production_id
  returning id into deleted_id;

  if deleted_id is null then
    raise exception 'The moodboard was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard.deleted',
    'moodboard',
    deleted_id,
    jsonb_build_object('moodboard_id', deleted_id)
  );

  return deleted_id;
end;
$$;

create or replace function public.delete_moodboard(
  target_production_id uuid,
  target_moodboard_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_moodboard(target_production_id, target_moodboard_id);
$$;

-- Cards --------------------------------------------------------------------

create or replace function private.create_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  new_card_type public.moodboard_card_type,
  new_position_x numeric,
  new_position_y numeric,
  new_width numeric,
  new_height numeric,
  new_z_index integer,
  new_content text,
  new_colour_value text
)
returns public.moodboard_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_board public.moodboards;
  created_card public.moodboard_cards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  select board.* into existing_board
  from public.moodboards board
  where board.id = target_moodboard_id
    and board.production_id = target_production_id;

  if existing_board.id is null then
    raise exception 'The moodboard was not found.' using errcode = 'no_data_found';
  end if;

  if new_card_type is null then
    raise exception 'The moodboard card type is required.'
      using errcode = 'check_violation';
  end if;

  if new_card_type = 'TEXT'
    and (new_content is null or char_length(btrim(new_content)) = 0) then
    raise exception 'A text card requires text.'
      using errcode = 'check_violation';
  end if;

  if new_card_type = 'COLOUR_SWATCH' and new_colour_value is null then
    raise exception 'A colour swatch card requires a colour.'
      using errcode = 'check_violation';
  end if;

  insert into public.moodboard_cards (
    moodboard_id,
    production_id,
    card_type,
    position_x,
    position_y,
    width,
    height,
    z_index,
    content,
    colour_value,
    created_by
  )
  values (
    target_moodboard_id,
    target_production_id,
    new_card_type,
    coalesce(private.snap_to_moodboard_grid(new_position_x), 0),
    coalesce(private.snap_to_moodboard_grid(new_position_y), 0),
    coalesce(new_width, 240),
    coalesce(new_height, 180),
    coalesce(new_z_index, 0),
    nullif(btrim(new_content), ''),
    nullif(btrim(new_colour_value), ''),
    current_user_id
  )
  returning * into created_card;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard_card.created',
    'moodboard_card',
    created_card.id,
    jsonb_build_object(
      'moodboard_id', created_card.moodboard_id,
      'card_type', created_card.card_type
    )
  );

  return created_card;
end;
$$;

create or replace function public.create_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  new_card_type public.moodboard_card_type,
  new_position_x numeric,
  new_position_y numeric,
  new_width numeric,
  new_height numeric,
  new_z_index integer,
  new_content text,
  new_colour_value text
)
returns public.moodboard_cards
language sql
security invoker
set search_path = ''
as $$
  select private.create_moodboard_card(
    target_production_id,
    target_moodboard_id,
    new_card_type,
    new_position_x,
    new_position_y,
    new_width,
    new_height,
    new_z_index,
    new_content,
    new_colour_value
  );
$$;

create or replace function private.update_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_position_x numeric,
  new_position_y numeric,
  new_width numeric,
  new_height numeric,
  new_z_index integer,
  new_content text,
  new_colour_value text,
  expected_version integer
)
returns public.moodboard_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_card public.moodboard_cards;
  updated_card public.moodboard_cards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  select card.* into existing_card
  from public.moodboard_cards card
  where card.id = target_card_id
    and card.moodboard_id = target_moodboard_id
    and card.production_id = target_production_id;

  if existing_card.id is null then
    raise exception 'The moodboard card was not found.' using errcode = 'no_data_found';
  end if;

  -- Optimistic concurrency: a client that loaded version 3 cannot overwrite
  -- a card that has already moved on to version 4. The state code matches the
  -- expense-claim transitions, so the API maps it to a conflict.
  if expected_version is not null and existing_card.version <> expected_version then
    raise exception 'The moodboard card was changed by someone else. Reload the board and try again.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if new_content is not null
    and existing_card.card_type = 'TEXT'
    and char_length(btrim(new_content)) = 0 then
    raise exception 'A text card requires text.' using errcode = 'check_violation';
  end if;

  if new_colour_value is not null and new_colour_value !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'The colour must be a six-digit hex value.'
      using errcode = 'check_violation';
  end if;

  update public.moodboard_cards
  set position_x = coalesce(
        private.snap_to_moodboard_grid(new_position_x),
        existing_card.position_x
      ),
      position_y = coalesce(
        private.snap_to_moodboard_grid(new_position_y),
        existing_card.position_y
      ),
      width = coalesce(new_width, existing_card.width),
      height = coalesce(new_height, existing_card.height),
      z_index = coalesce(new_z_index, existing_card.z_index),
      content = case
        when new_content is null then existing_card.content
        else nullif(btrim(new_content), '')
      end,
      colour_value = case
        when new_colour_value is null then existing_card.colour_value
        else nullif(btrim(new_colour_value), '')
      end,
      version = existing_card.version + 1
  where id = target_card_id
    and moodboard_id = target_moodboard_id
    and production_id = target_production_id
  returning * into updated_card;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard_card.updated',
    'moodboard_card',
    updated_card.id,
    jsonb_build_object(
      'moodboard_id', updated_card.moodboard_id,
      'version', updated_card.version
    )
  );

  return updated_card;
end;
$$;

create or replace function public.update_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_position_x numeric,
  new_position_y numeric,
  new_width numeric,
  new_height numeric,
  new_z_index integer,
  new_content text,
  new_colour_value text,
  expected_version integer
)
returns public.moodboard_cards
language sql
security invoker
set search_path = ''
as $$
  select private.update_moodboard_card(
    target_production_id,
    target_moodboard_id,
    target_card_id,
    new_position_x,
    new_position_y,
    new_width,
    new_height,
    new_z_index,
    new_content,
    new_colour_value,
    expected_version
  );
$$;

-- The drag path. A move only touches the position, the z-index, and the
-- version, so a drag does not rewrite the content of the card.
create or replace function private.move_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_position_x numeric,
  new_position_y numeric,
  new_z_index integer,
  expected_version integer
)
returns public.moodboard_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_card public.moodboard_cards;
  updated_card public.moodboard_cards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  select card.* into existing_card
  from public.moodboard_cards card
  where card.id = target_card_id
    and card.moodboard_id = target_moodboard_id
    and card.production_id = target_production_id;

  if existing_card.id is null then
    raise exception 'The moodboard card was not found.' using errcode = 'no_data_found';
  end if;

  if expected_version is not null and existing_card.version <> expected_version then
    raise exception 'The moodboard card was changed by someone else. Reload the board and try again.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  update public.moodboard_cards
  set position_x = coalesce(
        private.snap_to_moodboard_grid(new_position_x),
        existing_card.position_x
      ),
      position_y = coalesce(
        private.snap_to_moodboard_grid(new_position_y),
        existing_card.position_y
      ),
      z_index = coalesce(new_z_index, existing_card.z_index),
      version = existing_card.version + 1
  where id = target_card_id
    and moodboard_id = target_moodboard_id
    and production_id = target_production_id
  returning * into updated_card;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard_card.updated',
    'moodboard_card',
    updated_card.id,
    jsonb_build_object(
      'moodboard_id', updated_card.moodboard_id,
      'version', updated_card.version
    )
  );

  return updated_card;
end;
$$;

create or replace function public.move_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_position_x numeric,
  new_position_y numeric,
  new_z_index integer,
  expected_version integer
)
returns public.moodboard_cards
language sql
security invoker
set search_path = ''
as $$
  select private.move_moodboard_card(
    target_production_id,
    target_moodboard_id,
    target_card_id,
    new_position_x,
    new_position_y,
    new_z_index,
    expected_version
  );
$$;

-- The image of an image card. The image is uploaded to the private bucket
-- first and then attached to the card, so the card row never points at an
-- object that does not exist.
create or replace function private.attach_moodboard_card_image(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_image_path text,
  new_image_filename text,
  new_image_mime_type text,
  new_image_size_bytes integer
)
returns public.moodboard_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_card public.moodboard_cards;
  updated_card public.moodboard_cards;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  select card.* into existing_card
  from public.moodboard_cards card
  where card.id = target_card_id
    and card.moodboard_id = target_moodboard_id
    and card.production_id = target_production_id;

  if existing_card.id is null then
    raise exception 'The moodboard card was not found.' using errcode = 'no_data_found';
  end if;

  if existing_card.card_type <> 'IMAGE' then
    raise exception 'Only image cards can carry an image.'
      using errcode = 'check_violation';
  end if;

  if new_image_path is null or char_length(btrim(new_image_path)) = 0 then
    raise exception 'The image path is required.' using errcode = 'check_violation';
  end if;

  update public.moodboard_cards
  set image_path = btrim(new_image_path),
      image_filename = nullif(btrim(new_image_filename), ''),
      image_mime_type = nullif(btrim(new_image_mime_type), ''),
      image_size_bytes = new_image_size_bytes,
      version = existing_card.version + 1
  where id = target_card_id
    and moodboard_id = target_moodboard_id
    and production_id = target_production_id
  returning * into updated_card;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard_card.image_updated',
    'moodboard_card',
    updated_card.id,
    jsonb_build_object('image_filename', updated_card.image_filename)
  );

  return updated_card;
end;
$$;

create or replace function public.attach_moodboard_card_image(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid,
  new_image_path text,
  new_image_filename text,
  new_image_mime_type text,
  new_image_size_bytes integer
)
returns public.moodboard_cards
language sql
security invoker
set search_path = ''
as $$
  select private.attach_moodboard_card_image(
    target_production_id,
    target_moodboard_id,
    target_card_id,
    new_image_path,
    new_image_filename,
    new_image_mime_type,
    new_image_size_bytes
  );
$$;

create or replace function private.delete_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'moodboards.manage') then
    raise exception 'You do not have permission to manage the moodboards.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.moodboard_cards
  where id = target_card_id
    and moodboard_id = target_moodboard_id
    and production_id = target_production_id
  returning id into deleted_id;

  if deleted_id is null then
    raise exception 'The moodboard card was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'moodboard_card.deleted',
    'moodboard_card',
    deleted_id,
    jsonb_build_object('moodboard_card_id', deleted_id)
  );

  return deleted_id;
end;
$$;

create or replace function public.delete_moodboard_card(
  target_production_id uuid,
  target_moodboard_id uuid,
  target_card_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_moodboard_card(
    target_production_id,
    target_moodboard_id,
    target_card_id
  );
$$;
