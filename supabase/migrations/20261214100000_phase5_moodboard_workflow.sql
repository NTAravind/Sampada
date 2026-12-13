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
create type public.moodboard_card_type as enum (
  'IMAGE',
  'TEXT',
  'COLOUR_SWATCH'
);

-- The boards of a production. A production can hold several boards: one per
-- department, one per sequence, or one per look.
create table public.moodboards (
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
create table public.moodboard_cards (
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
create index moodboards_production_updated_idx
  on public.moodboards (production_id, updated_at desc);
create index moodboard_cards_moodboard_z_index
  on public.moodboard_cards (moodboard_id, z_index);
create index moodboard_cards_production_idx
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

create trigger moodboards_set_updated_at
  before update on public.moodboards
  for each row execute function private.set_moodboard_updated_at();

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
