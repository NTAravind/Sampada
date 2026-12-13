-- Phase 3: Shooting workflow (Shots, Takes, Approvals)
-- Dependencies: public.productions, public.scenes

-- Enums
create type public.shooting_status as enum ('YET_TO_SHOOT', 'ONGOING', 'FINAL_OK', 'RETAKE');
create type public.production_method as enum ('PRACTICAL', 'HYBRID', 'FULL_VFX');

-- Tables
create table public.shots (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete restrict,
  shot_number text not null check (char_length(btrim(shot_number)) between 1 and 40),
  description text not null check (char_length(btrim(description)) between 1 and 500),
  framing text check (framing is null or char_length(framing) <= 100),
  lens_rig text check (lens_rig is null or char_length(lens_rig) <= 100),
  production_method public.production_method not null default 'PRACTICAL',
  camera_roll_card text check (camera_roll_card is null or char_length(camera_roll_card) <= 100),
  continuity_notes text check (continuity_notes is null or char_length(continuity_notes) <= 5000),
  shooting_status public.shooting_status not null default 'YET_TO_SHOOT',
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, scene_id, shot_number),
  unique (id, production_id)
);

create table public.takes (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  shot_id uuid not null references public.shots (id) on delete cascade,
  take_number integer not null check (take_number > 0),
  clip_filename text not null check (char_length(btrim(clip_filename)) between 1 and 255),
  camera_identifier text check (camera_identifier is null or char_length(camera_identifier) <= 100),
  recording_metadata jsonb,
  take_notes text check (take_notes is null or char_length(take_notes) <= 2000),
  is_final boolean not null default false,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shot_id, take_number),
  unique (id, production_id)
);

-- Indexes
create index shots_production_scene_idx on public.shots (production_id, scene_id);
create index shots_production_status_idx on public.shots (production_id, shooting_status);
create index takes_shot_idx on public.takes (shot_id);

-- Triggers
create trigger shots_set_updated_at before update on public.shots for each row execute function private.set_updated_at();
create trigger takes_set_updated_at before update on public.takes for each row execute function private.set_updated_at();

-- RLS & Grants (to be handled in final grant block)
alter table public.shots enable row level security;
alter table public.takes enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
-- Shooting rows must be removed before scenes: shots.scene_id is ON DELETE
-- RESTRICT, so the Phase 3 rows are deleted first inside the single
-- production cleanup path. The Phase 2 trigger already owns that path, so its
-- function is extended here instead of adding a second trigger (trigger order
-- is alphabetical and would otherwise delete scenes while shots still exist).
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

