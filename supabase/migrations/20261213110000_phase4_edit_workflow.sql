-- Phase 4: Edit workflow (editor cut list)
-- Dependencies: public.productions, public.shots, public.takes

-- Enums
create type public.edit_entry_status as enum ('PENDING', 'SELECTED', 'REJECTED', 'ARCHIVED');

-- Tables
create table public.edit_entries (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  shot_id uuid not null references public.shots (id) on delete cascade,
  take_id uuid references public.takes (id) on delete set null,
  status public.edit_entry_status not null default 'PENDING',
  notes text check (notes is null or char_length(notes) <= 5000),
  sort_order integer not null default 0,
  reel text check (reel is null or char_length(btrim(reel)) between 1 and 8),
  transition text check (transition is null or char_length(btrim(transition)) between 1 and 20),
  source_in text check (source_in is null or source_in ~ '^\d{2}:\d{2}:\d{2}:\d{2}$'),
  source_out text check (source_out is null or source_out ~ '^\d{2}:\d{2}:\d{2}:\d{2}$'),
  record_in text check (record_in is null or record_in ~ '^\d{2}:\d{2}:\d{2}:\d{2}$'),
  record_out text check (record_out is null or record_out ~ '^\d{2}:\d{2}:\d{2}:\d{2}$'),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, shot_id),
  unique (id, production_id)
);

-- Indexes
create index edit_entries_production_status_idx on public.edit_entries (production_id, status);
create index edit_entries_production_sort_idx on public.edit_entries (production_id, sort_order);
create index edit_entries_shot_idx on public.edit_entries (shot_id);

-- Triggers
create trigger edit_entries_set_updated_at
  before update on public.edit_entries
  for each row execute function private.set_updated_at();

-- RLS & Grants (to be handled in final grant block)
alter table public.edit_entries enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
-- Edit entries reference shots and takes, so they are removed before the
-- shooting rows inside the single production cleanup path. The Phase 2
-- trigger already owns that path, so its function is extended here instead
-- of adding a second trigger (trigger order is alphabetical and would
-- otherwise delete scenes while shots still exist).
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

-- Capability matrix (mirror of packages/types)
-- The cut list is managed by editors, directors, producers, and owners. The
-- first assistant director and the DIT read the cut list; every other role
-- keeps its existing access.
create or replace function private.role_has_capability(
  member_role public.production_role,
  capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case member_role
    when 'OWNER' then true
    when 'PRODUCER' then capability <> 'production.delete'
    when 'DIRECTOR' then capability in (
      'production.read', 'production.update', 'members.read', 'channels.read',
      'crew.read', 'casting.read', 'casting.manage',
      'tasks.read', 'tasks.manage', 'tasks.assigned.read',
      'scenes.read', 'scenes.manage', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage', 'shots.approve',
      'edit.read', 'edit.manage',
      'moodboards.read', 'moodboards.manage'
    )
    when 'FIRST_ASSISTANT_DIRECTOR' then capability in (
      'production.read', 'production.update', 'members.read', 'channels.read',
      'crew.read', 'crew.manage', 'crew.availability.manage',
      'casting.read', 'tasks.read', 'tasks.manage', 'tasks.assigned.read',
      'scenes.read', 'scenes.manage', 'schedules.read', 'schedules.manage', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage', 'shots.approve',
      'edit.read'
    )
    when 'EDITOR' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'casting.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'edit.read', 'edit.manage'
    )
    when 'DOP' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage'
    )
    when 'CAMERA' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage'
    )
    when 'DIT' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage',
      'edit.read'
    )
    when 'LINE_PRODUCER' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'budgets.manage', 'expenses.review'
    )
    when 'CREW_MEMBER' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.self.read', 'crew.availability.manage',
      'tasks.assigned.read', 'schedules.assigned.read', 'expenses.submit'
    )
    else false
  end;
$$;
