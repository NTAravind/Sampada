-- Phase 4 hosted catch-up
--
-- The hosted project (musvexzjhqhbjvanpaus) has not received Phase 4 yet, so
-- this migration replays the complete Phase 4 schema, RPCs, grants, and
-- capability matrix. Every statement is idempotent (a `do` block for the
-- enum, `if not exists` for the table and indexes, `create or replace` for
-- the functions, revoke/grant for the privileges), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261213110000_phase4_edit_workflow.sql
--   20261213110500_phase4_edit_rpcs.sql
--   20261213111000_phase4_grants.sql

-- 1. Enum
do $$
begin
  create type public.edit_entry_status as enum (
    'PENDING',
    'SELECTED',
    'REJECTED',
    'ARCHIVED'
  );
exception
  when duplicate_object then null;
end;
$$;

-- 2. Table
create table if not exists public.edit_entries (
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

-- 3. Indexes
create index if not exists edit_entries_production_status_idx
  on public.edit_entries (production_id, status);
create index if not exists edit_entries_production_sort_idx
  on public.edit_entries (production_id, sort_order);
create index if not exists edit_entries_shot_idx
  on public.edit_entries (shot_id);

-- 4. Triggers
drop trigger if exists edit_entries_set_updated_at on public.edit_entries;
create trigger edit_entries_set_updated_at
  before update on public.edit_entries
  for each row execute function private.set_updated_at();

-- 5. Cleanup trigger extension
-- Edit entries reference shots and takes, so they are removed before the
-- shooting rows inside the single production cleanup path.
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

-- 6. Capability matrix (mirror of packages/types)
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

-- 7. RPCs
-- Phase 4: RPCs for the edit workflow (editor cut list)
-- Follows the Phase 3 convention: private security-definer implementations
-- behind public security-invoker wrappers, complete-replacement updates where
-- the API service merges a partial payload with the persisted row, and
-- SQL NULL / empty-string sentinels clear nullable columns.

create or replace function private.create_edit_entry(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid default null,
  entry_status public.edit_entry_status default 'PENDING',
  entry_notes text default null,
  entry_sort_order integer default 0,
  entry_reel text default null,
  entry_transition text default null,
  entry_source_in text default null,
  entry_source_out text default null,
  entry_record_in text default null,
  entry_record_out text default null
)
returns public.edit_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_entry public.edit_entries;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  if target_take_id is not null and not exists (
    select 1 from public.takes take
    where take.id = target_take_id
      and take.shot_id = target_shot_id
      and take.production_id = target_production_id
  ) then
    raise exception 'The selected take does not belong to this shot.'
      using errcode = 'foreign_key_violation';
  end if;

  -- The insert is wrapped in its own block so the constraint violations it
  -- raises are reported with the right message, while the checks above keep
  -- their own (more specific) errors.
  begin
    insert into public.edit_entries (
      production_id,
      shot_id,
      take_id,
      status,
      notes,
      sort_order,
      reel,
      transition,
      source_in,
      source_out,
      record_in,
      record_out,
      created_by
    )
    values (
      target_production_id,
      target_shot_id,
      target_take_id,
      coalesce(entry_status, 'PENDING'),
      nullif(entry_notes, ''),
      coalesce(entry_sort_order, 0),
      nullif(btrim(entry_reel), ''),
      nullif(btrim(entry_transition), ''),
      nullif(btrim(entry_source_in), ''),
      nullif(btrim(entry_source_out), ''),
      nullif(btrim(entry_record_in), ''),
      nullif(btrim(entry_record_out), ''),
      current_user_id
    )
    returning * into created_entry;
  exception
    when unique_violation then
      raise exception 'This shot already has a cut list entry.'
        using errcode = 'unique_violation';
    when foreign_key_violation then
      raise exception 'The target shot does not exist in this production.'
        using errcode = 'foreign_key_violation';
    when check_violation then
      raise exception 'One or more cut list values are invalid.'
        using errcode = 'check_violation';
  end;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.created',
    'edit_entry',
    created_entry.id,
    jsonb_build_object('status', created_entry.status)
  );

  return created_entry;
end;
$$;

create or replace function public.create_edit_entry(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid default null,
  entry_status public.edit_entry_status default 'PENDING',
  entry_notes text default null,
  entry_sort_order integer default 0,
  entry_reel text default null,
  entry_transition text default null,
  entry_source_in text default null,
  entry_source_out text default null,
  entry_record_in text default null,
  entry_record_out text default null
)
returns public.edit_entries
language sql
security invoker
set search_path = ''
as $$
  select private.create_edit_entry(target_production_id, target_shot_id, target_take_id, entry_status, entry_notes, entry_sort_order, entry_reel, entry_transition, entry_source_in, entry_source_out, entry_record_in, entry_record_out);
$$;

create or replace function private.update_edit_entry(
  target_production_id uuid,
  target_entry_id uuid,
  new_shot_id uuid,
  new_take_id uuid,
  new_status public.edit_entry_status,
  new_notes text,
  new_sort_order integer,
  new_reel text,
  new_transition text,
  new_source_in text,
  new_source_out text,
  new_record_in text,
  new_record_out text
)
returns public.edit_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_entry public.edit_entries;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_take_id is not null and not exists (
    select 1 from public.takes take
    where take.id = new_take_id
      and take.shot_id = new_shot_id
      and take.production_id = target_production_id
  ) then
    raise exception 'The selected take does not belong to this shot.'
      using errcode = 'foreign_key_violation';
  end if;

  -- The update is wrapped in its own block so the constraint violations it
  -- raises are reported with the right message, while the checks above keep
  -- their own (more specific) errors.
  begin
    update public.edit_entries
    set shot_id = new_shot_id,
        take_id = new_take_id,
        status = coalesce(new_status, 'PENDING'),
        notes = nullif(new_notes, ''),
        sort_order = coalesce(new_sort_order, 0),
        reel = nullif(btrim(new_reel), ''),
        transition = nullif(btrim(new_transition), ''),
        source_in = nullif(btrim(new_source_in), ''),
        source_out = nullif(btrim(new_source_out), ''),
        record_in = nullif(btrim(new_record_in), ''),
        record_out = nullif(btrim(new_record_out), '')
    where id = target_entry_id
      and production_id = target_production_id
    returning * into updated_entry;
  exception
    when unique_violation then
      raise exception 'This shot already has a cut list entry.'
        using errcode = 'unique_violation';
    when foreign_key_violation then
      raise exception 'The target shot does not exist in this production.'
        using errcode = 'foreign_key_violation';
    when check_violation then
      raise exception 'One or more cut list values are invalid.'
        using errcode = 'check_violation';
  end;

  if updated_entry.id is null then
    raise exception 'Cut list entry was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.updated',
    'edit_entry',
    updated_entry.id,
    jsonb_build_object('status', updated_entry.status)
  );

  return updated_entry;
end;
$$;

create or replace function public.update_edit_entry(
  target_production_id uuid,
  target_entry_id uuid,
  new_shot_id uuid,
  new_take_id uuid,
  new_status public.edit_entry_status,
  new_notes text,
  new_sort_order integer,
  new_reel text,
  new_transition text,
  new_source_in text,
  new_source_out text,
  new_record_in text,
  new_record_out text
)
returns public.edit_entries
language sql
security invoker
set search_path = ''
as $$
  select private.update_edit_entry(target_production_id, target_entry_id, new_shot_id, new_take_id, new_status, new_notes, new_sort_order, new_reel, new_transition, new_source_in, new_source_out, new_record_in, new_record_out);
$$;

create or replace function private.delete_edit_entry(
  target_production_id uuid,
  target_entry_id uuid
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
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.edit_entries
  where id = target_entry_id
    and production_id = target_production_id
  returning id into deleted_id;

  if deleted_id is null then
    raise exception 'Cut list entry was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.deleted',
    'edit_entry',
    deleted_id,
    jsonb_build_object('shot_id', target_entry_id)
  );

  return deleted_id;
end;
$$;

create or replace function public.delete_edit_entry(
  target_production_id uuid,
  target_entry_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_edit_entry(target_production_id, target_entry_id);
$$;

-- 8. Grants and RLS
alter table public.edit_entries enable row level security;

revoke all on table public.edit_entries from anon, authenticated;

grant select on table public.edit_entries to authenticated;

drop policy if exists edit_entries_select_authorized on public.edit_entries;
create policy edit_entries_select_authorized
  on public.edit_entries
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'edit.read')));

revoke all on function public.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function public.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function public.delete_edit_entry(uuid, uuid) from public, anon;

grant execute on function public.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function public.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function public.delete_edit_entry(uuid, uuid) to authenticated;

-- The private implementations are called through the public wrappers, but the
-- wrappers are security invoker, so the authenticated role also needs execute
-- on the private functions.
revoke all on function private.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function private.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function private.delete_edit_entry(uuid, uuid) from public, anon;

grant execute on function private.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function private.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function private.delete_edit_entry(uuid, uuid) to authenticated;

-- 9. Realtime publication
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'edit_entries'
  ) then
    alter publication supabase_realtime add table public.edit_entries;
  end if;
end;
$$;
