-- Phase 5B hosted catch-up
--
-- The hosted project (musvexzjhqhbjvanpaus) has not received Phase 5B yet, so
-- this migration replays the complete Phase 5B schema, RPCs, grants, and
-- storage policies. Every statement is idempotent (a `do` block for the
-- enum, `if not exists` for the tables and indexes, `create or replace` for
-- the functions, drop/create for the policies), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261214100000_phase5_moodboard_workflow.sql
--   20261214100500_phase5_moodboard_rpcs.sql
--   20261214101000_phase5_moodboard_grants.sql
--
-- The function bodies are byte-identical to the source migrations.

-- ---------------------------------------------------------------------------
-- Replay 1/3: 20261214100000_phase5_moodboard_workflow.sql
-- ---------------------------------------------------------------------------
-- Phase 5B: Moodboard canvas (boards, cards, persisted layout)
-- Dependencies: public.productions
--
-- A moodboard is a Milanote-style 2D canvas. The board and its cards are
-- stored in PostgreSQL; the images of image cards live in a private
-- Supabase Storage bucket.
--
-- The canvas itself is infinite: the positions of a card are stored in
-- canvas units, not pixels, so the same layout renders correctly at every
-- zoom level. The client renders a card at `position * zoom`, and the
-- server snaps a position to the shared grid so the persisted layout stays
-- canonical no matter which client moved the card.

-- Enums
do $$
begin
  create type public.moodboard_card_type as enum (
  'IMAGE',
  'TEXT',
  'COLOUR_SWATCH'
  );
exception
  when duplicate_object then null;
end;
$$;

-- The boards of a production. A production can hold several boards: one per
-- department, one per sequence, or one per look.
create table if not exists public.moodboards (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text check (
    description is null or char_length(btrim(description)) <= 2000
  ),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id)
);

-- The cards of a board. The position and the size are canvas units, and the
-- z-index orders overlapping cards.
--
-- The `version` column is the optimistic-concurrency token of a card. Every
-- update increments it, and an update that carries a stale `expected_version`
-- is rejected, so two people cannot silently overwrite each other's drag.
create table if not exists public.moodboard_cards (
  id uuid primary key default gen_random_uuid(),
  moodboard_id uuid not null,
  production_id uuid not null references public.productions (id) on delete cascade,
  card_type public.moodboard_card_type not null,
  position_x numeric(12, 2) not null default 0
    check (position_x between -100000 and 100000),
  position_y numeric(12, 2) not null default 0
    check (position_y between -100000 and 100000),
  width numeric(10, 2) not null default 240 check (width > 0 and width <= 5000),
  height numeric(10, 2) not null default 180 check (height > 0 and height <= 5000),
  z_index integer not null default 0,
  content text check (content is null or char_length(content) <= 5000),
  image_path text,
  image_filename text,
  image_mime_type text,
  image_size_bytes integer check (image_size_bytes is null or image_size_bytes >= 0),
  colour_value text check (colour_value is null or colour_value ~ '^#[0-9A-Fa-f]{6}$'),
  version integer not null default 1 check (version >= 1),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id),
  foreign key (moodboard_id, production_id)
    references public.moodboards (id, production_id) on delete cascade,
  -- A text card always carries text, and a colour swatch always carries a
  -- colour. An image card may start without an image: the card is created
  -- first and the image is attached afterwards.
  check (
    card_type <> 'TEXT'
    or (content is not null and char_length(btrim(content)) > 0)
  ),
  check (
    card_type <> 'COLOUR_SWATCH'
    or colour_value is not null
  )
);

-- Indexes
create index if not exists moodboards_production_updated_idx
  on public.moodboards (production_id, updated_at desc);
create index if not exists moodboard_cards_moodboard_z_index
  on public.moodboard_cards (moodboard_id, z_index);
create index if not exists moodboard_cards_production_idx
  on public.moodboard_cards (production_id);

-- Triggers
-- The shared `private.set_updated_at` trigger uses `now()`, which is the
-- transaction start time. A moodboard card is updated by short, frequent
-- drag requests, so the timestamp has to reflect the moment of the update
-- rather than the moment the transaction began.
create or replace function private.set_moodboard_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

drop trigger if exists moodboards_set_updated_at on public.moodboards;
create trigger moodboards_set_updated_at
  before update on public.moodboards
  for each row execute function private.set_moodboard_updated_at();

drop trigger if exists moodboard_cards_set_updated_at on public.moodboard_cards;
create trigger moodboard_cards_set_updated_at
  before update on public.moodboard_cards
  for each row execute function private.set_moodboard_updated_at();

-- RLS & Grants (to be handled in the final grant block)
alter table public.moodboards enable row level security;
alter table public.moodboard_cards enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
-- The cards cascade from their board, but the cleanup path deletes the
-- operational rows explicitly so the order stays readable and does not
-- depend on the cascade timing.
create or replace function private.cleanup_phase2_on_production_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Delete edit entries first (FK constraints: edit_entries.shot_id -> shots.id)
  delete from public.edit_entries where production_id = old.id;
  -- Delete takes first (FK constraint: takes.shot_id -> shots.id)
  delete from public.takes where production_id = old.id;
  -- Then shots, before the Phase 2 cleanup removes scenes
  delete from public.shots where production_id = old.id;

  -- Expense claims reference departments, so they are removed first
  delete from public.expense_claims where production_id = old.id;
  delete from public.departments where production_id = old.id;
  delete from public.production_budgets where production_id = old.id;

  -- Moodboard cards reference their board, so they are removed first
  delete from public.moodboard_cards where production_id = old.id;
  delete from public.moodboards where production_id = old.id;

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

-- ---------------------------------------------------------------------------
-- Replay 2/3: 20261214100500_phase5_moodboard_rpcs.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Replay 3/3: 20261214101000_phase5_moodboard_grants.sql
-- ---------------------------------------------------------------------------
-- Phase 5B: Moodboard grants, RLS, and private image storage
--
-- RLS -----------------------------------------------------------------------

-- Moodboards are readable with `moodboards.read` and every mutation goes
-- through the Phase 5B RPCs.
drop policy if exists moodboards_select_authorized on public.moodboards;
create policy moodboards_select_authorized
  on public.moodboards
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'moodboards.read')));

drop policy if exists moodboard_cards_select_authorized on public.moodboard_cards;
create policy moodboard_cards_select_authorized
  on public.moodboard_cards
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'moodboards.read')));

revoke all on table public.moodboards from anon, authenticated;
revoke all on table public.moodboard_cards from anon, authenticated;

grant select on table public.moodboards to authenticated;
grant select on table public.moodboard_cards to authenticated;

-- Private image bucket ------------------------------------------------------
-- The images of the image cards live in a private bucket. The object path is
-- `{productionId}/{moodboardId}/{cardId}/{uuid}.{ext}`, so the storage
-- policies can resolve both the production and the card from the path.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'moodboard-images',
  'moodboard-images',
  false,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_path_moodboard_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.storage_path_moodboard_card_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 3)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.can_access_moodboard_storage(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_production_capability(
           private.storage_path_production_id(object_name),
           'moodboards.read'
         );
$$;

drop policy if exists moodboard_images_insert_authorized on storage.objects;
create policy moodboard_images_insert_authorized
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'moodboard-images'
    and (select private.has_production_capability(
      private.storage_path_production_id(name),
      'moodboards.manage'
    ))
  );

drop policy if exists moodboard_images_select_authorized on storage.objects;
create policy moodboard_images_select_authorized
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

drop policy if exists moodboard_images_update_authorized on storage.objects;
create policy moodboard_images_update_authorized
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  )
  with check (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

drop policy if exists moodboard_images_delete_authorized on storage.objects;
create policy moodboard_images_delete_authorized
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

-- Function grants -----------------------------------------------------------
-- The public wrappers are security invoker, so `authenticated` also needs
-- EXECUTE on the private implementations they call.

revoke all on function private.snap_to_moodboard_grid(numeric) from public, anon;
revoke all on function private.storage_path_moodboard_id(text) from public, anon;
revoke all on function private.storage_path_moodboard_card_id(text) from public, anon;
revoke all on function private.can_access_moodboard_storage(text) from public, anon;

revoke all on function private.create_moodboard(uuid, text, text) from public, anon;
revoke all on function private.update_moodboard(uuid, uuid, text, text) from public, anon;
revoke all on function private.delete_moodboard(uuid, uuid) from public, anon;
revoke all on function private.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) from public, anon;
revoke all on function private.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) from public, anon;
revoke all on function private.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) from public, anon;
revoke all on function private.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function private.delete_moodboard_card(uuid, uuid, uuid) from public, anon;

revoke all on function public.create_moodboard(uuid, text, text) from public, anon;
revoke all on function public.update_moodboard(uuid, uuid, text, text) from public, anon;
revoke all on function public.delete_moodboard(uuid, uuid) from public, anon;
revoke all on function public.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) from public, anon;
revoke all on function public.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) from public, anon;
revoke all on function public.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) from public, anon;
revoke all on function public.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function public.delete_moodboard_card(uuid, uuid, uuid) from public, anon;

grant execute on function private.can_access_moodboard_storage(text) to authenticated;

grant execute on function private.create_moodboard(uuid, text, text) to authenticated;
grant execute on function private.update_moodboard(uuid, uuid, text, text) to authenticated;
grant execute on function private.delete_moodboard(uuid, uuid) to authenticated;
grant execute on function private.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) to authenticated;
grant execute on function private.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) to authenticated;
grant execute on function private.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) to authenticated;
grant execute on function private.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function private.delete_moodboard_card(uuid, uuid, uuid) to authenticated;

grant execute on function public.create_moodboard(uuid, text, text) to authenticated;
grant execute on function public.update_moodboard(uuid, uuid, text, text) to authenticated;
grant execute on function public.delete_moodboard(uuid, uuid) to authenticated;
grant execute on function public.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) to authenticated;
grant execute on function public.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) to authenticated;
grant execute on function public.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) to authenticated;
grant execute on function public.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function public.delete_moodboard_card(uuid, uuid, uuid) to authenticated;

-- Realtime publication ------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'moodboards'
  ) then
    alter publication supabase_realtime add table public.moodboards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'moodboard_cards'
  ) then
    alter publication supabase_realtime add table public.moodboard_cards;
  end if;
end;
$$;
