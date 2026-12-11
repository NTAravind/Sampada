-- Phase 2: production management (crew, tasks, casting, planning scenes, call sheets).
-- All domain writes are exposed only through audited, transactional RPCs.

create type public.crew_department as enum (
  'DIRECTION',
  'CAMERA',
  'LIGHTING',
  'SOUND',
  'MAKEUP',
  'COSTUME',
  'ART_DIRECTION',
  'EDITING',
  'VFX',
  'PRODUCTION',
  'MARKETING'
);

create type public.crew_availability as enum (
  'AVAILABLE',
  'LIMITED',
  'UNAVAILABLE'
);

create type public.task_status as enum (
  'TODO',
  'IN_PROGRESS',
  'BLOCKED',
  'COMPLETED',
  'CANCELLED'
);

create type public.casting_status as enum (
  'NOT_REACHED_OUT',
  'REACHED_OUT',
  'AVAILABLE',
  'IN_CONSIDERATION',
  'SELECTED',
  'REJECTED'
);

create type public.call_sheet_status as enum (
  'DRAFT',
  'PUBLISHED',
  'COMPLETED',
  'CANCELLED'
);

create type public.call_sheet_completion_status as enum (
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED'
);

create type public.call_sheet_confirmation_status as enum (
  'PENDING',
  'CONFIRMED',
  'DECLINED'
);

-- Composite production scoping is required by the Phase 2 foreign keys.
alter table public.production_members
  add constraint production_members_id_production_id_key
  unique (id, production_id);

create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  production_member_id uuid,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  role_title text not null check (char_length(btrim(role_title)) between 2 and 120),
  department public.crew_department not null,
  contact_email text check (
    contact_email is null
    or (contact_email = lower(contact_email) and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  contact_phone text check (
    contact_phone is null
    or char_length(btrim(contact_phone)) between 7 and 30
  ),
  day_rate numeric(12, 2) check (day_rate is null or day_rate >= 0),
  project_rate numeric(12, 2) check (project_rate is null or project_rate >= 0),
  currency text check (
    currency is null
    or (currency = upper(currency) and char_length(currency) = 3)
  ),
  availability public.crew_availability not null default 'AVAILABLE',
  notes text check (notes is null or char_length(notes) <= 2000),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 1024),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id),
  unique (production_member_id, production_id),
  foreign key (production_member_id, production_id)
    references public.production_members (id, production_id)
    on delete set null (production_member_id)
);

create table public.task_categories (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  is_default boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, name),
  unique (id, production_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  category_id uuid not null,
  title text not null check (char_length(btrim(title)) between 2 and 200),
  description text check (description is null or char_length(description) <= 5000),
  due_date date,
  status public.task_status not null default 'TODO',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id),
  foreign key (category_id, production_id)
    references public.task_categories (id, production_id)
    on delete restrict
);

create table public.task_assignees (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  task_id uuid not null,
  crew_member_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, crew_member_id),
  unique (id, production_id),
  foreign key (task_id, production_id)
    references public.tasks (id, production_id)
    on delete cascade,
  foreign key (crew_member_id, production_id)
    references public.crew_members (id, production_id)
    on delete restrict
);

create table public.task_steps (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  task_id uuid not null,
  label text not null check (char_length(btrim(label)) between 1 and 200),
  position integer not null check (position >= 0),
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, position),
  unique (id, production_id),
  foreign key (task_id, production_id)
    references public.tasks (id, production_id)
    on delete cascade
);

create table public.casting_actors (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  age integer check (age is null or age between 0 and 120),
  character_role text check (
    character_role is null
    or char_length(btrim(character_role)) between 1 and 120
  ),
  languages text[] not null default '{}',
  contact_email text check (
    contact_email is null
    or (contact_email = lower(contact_email) and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  contact_phone text check (
    contact_phone is null
    or char_length(btrim(contact_phone)) between 7 and 30
  ),
  instagram_url text check (
    instagram_url is null
    or char_length(instagram_url) between 1 and 500
  ),
  photo_path text check (photo_path is null or char_length(photo_path) <= 1024),
  photo_mime_type text check (
    photo_mime_type is null
    or photo_mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ),
  photo_size_bytes bigint check (photo_size_bytes is null or photo_size_bytes between 1 and 5242880),
  photo_uploaded_at timestamptz,
  audition_notes text check (audition_notes is null or char_length(audition_notes) <= 5000),
  status public.casting_status not null default 'NOT_REACHED_OUT',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id),
  check (
    (photo_path is null and photo_mime_type is null and photo_size_bytes is null and photo_uploaded_at is null)
    or (photo_path is not null and photo_mime_type is not null and photo_size_bytes is not null and photo_uploaded_at is not null)
  )
);

create table public.scenes (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  scene_number text not null check (char_length(btrim(scene_number)) between 1 and 40),
  slugline text not null check (char_length(btrim(slugline)) between 1 and 500),
  location text check (location is null or char_length(location) <= 240),
  script_notes text check (script_notes is null or char_length(script_notes) <= 5000),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, scene_number),
  unique (id, production_id)
);

create table public.call_sheets (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  day_label text not null check (char_length(btrim(day_label)) between 1 and 80),
  shooting_date date not null,
  crew_call time not null,
  first_shot time,
  estimated_wrap time,
  basecamp_location text check (
    basecamp_location is null
    or char_length(basecamp_location) between 2 and 240
  ),
  weather text check (weather is null or char_length(weather) <= 240),
  sunset time,
  nearest_hospital text check (
    nearest_hospital is null
    or char_length(nearest_hospital) between 2 and 240
  ),
  first_ad_notes text check (first_ad_notes is null or char_length(first_ad_notes) <= 10000),
  status public.call_sheet_status not null default 'DRAFT',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, day_label),
  unique (id, production_id)
);

create table public.call_sheet_scenes (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  call_sheet_id uuid not null,
  scene_id uuid not null,
  description text check (description is null or char_length(description) <= 500),
  scheduled_time time,
  cast_requirements text[] not null default '{}',
  crew_requirements text[] not null default '{}',
  completion_status public.call_sheet_completion_status not null default 'NOT_STARTED',
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (call_sheet_id, scene_id),
  unique (call_sheet_id, position),
  unique (id, production_id),
  foreign key (call_sheet_id, production_id)
    references public.call_sheets (id, production_id)
    on delete cascade,
  foreign key (scene_id, production_id)
    references public.scenes (id, production_id)
    on delete restrict
);

create table public.call_sheet_crew (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  call_sheet_id uuid not null,
  crew_member_id uuid not null,
  call_time time not null,
  hair_makeup_wardrobe_time time,
  on_set_time time,
  confirmation_status public.call_sheet_confirmation_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (call_sheet_id, crew_member_id),
  unique (id, production_id),
  foreign key (call_sheet_id, production_id)
    references public.call_sheets (id, production_id)
    on delete cascade,
  foreign key (crew_member_id, production_id)
    references public.crew_members (id, production_id)
    on delete restrict
);

create table public.call_sheet_cast (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  call_sheet_id uuid not null,
  casting_actor_id uuid not null,
  call_time time not null,
  hair_makeup_wardrobe_time time,
  on_set_time time,
  confirmation_status public.call_sheet_confirmation_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (call_sheet_id, casting_actor_id),
  unique (id, production_id),
  foreign key (call_sheet_id, production_id)
    references public.call_sheets (id, production_id)
    on delete cascade,
  foreign key (casting_actor_id, production_id)
    references public.casting_actors (id, production_id)
    on delete restrict
);

create index crew_members_production_department_idx
  on public.crew_members (production_id, department);
create index crew_members_production_availability_idx
  on public.crew_members (production_id, availability);
create index crew_members_production_name_idx
  on public.crew_members (production_id, lower(name));
create index crew_members_production_member_idx
  on public.crew_members (production_id, production_member_id)
  where production_member_id is not null;
create index task_categories_production_sort_idx
  on public.task_categories (production_id, sort_order, name);
create index tasks_production_status_idx
  on public.tasks (production_id, status);
create index tasks_production_category_idx
  on public.tasks (production_id, category_id);
create index tasks_production_due_date_idx
  on public.tasks (production_id, due_date)
  where due_date is not null;
create index task_assignees_task_idx
  on public.task_assignees (task_id);
create index task_assignees_crew_scope_idx
  on public.task_assignees (production_id, crew_member_id, task_id);
create index task_steps_task_position_idx
  on public.task_steps (task_id, position);
create index casting_actors_production_status_idx
  on public.casting_actors (production_id, status);
create index casting_actors_production_name_idx
  on public.casting_actors (production_id, lower(full_name));
create index scenes_production_sort_order_idx
  on public.scenes (production_id, sort_order, scene_number);
create index scenes_production_scene_number_idx
  on public.scenes (production_id, lower(scene_number));
create index call_sheets_production_date_idx
  on public.call_sheets (production_id, shooting_date desc);
create index call_sheets_production_status_idx
  on public.call_sheets (production_id, status);
create index call_sheet_scenes_call_sheet_position_idx
  on public.call_sheet_scenes (call_sheet_id, position);
create index call_sheet_scenes_scene_idx
  on public.call_sheet_scenes (production_id, scene_id);
create index call_sheet_crew_call_sheet_idx
  on public.call_sheet_crew (call_sheet_id);
create index call_sheet_crew_crew_scope_idx
  on public.call_sheet_crew (production_id, crew_member_id, call_sheet_id);
create index call_sheet_cast_call_sheet_idx
  on public.call_sheet_cast (call_sheet_id);
create index call_sheet_cast_actor_idx
  on public.call_sheet_cast (production_id, casting_actor_id);

create trigger crew_members_set_updated_at
  before update on public.crew_members
  for each row execute function private.set_updated_at();
create trigger task_categories_set_updated_at
  before update on public.task_categories
  for each row execute function private.set_updated_at();
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function private.set_updated_at();
create trigger task_assignees_set_updated_at
  before update on public.task_assignees
  for each row execute function private.set_updated_at();
create trigger task_steps_set_updated_at
  before update on public.task_steps
  for each row execute function private.set_updated_at();
create trigger casting_actors_set_updated_at
  before update on public.casting_actors
  for each row execute function private.set_updated_at();
create trigger scenes_set_updated_at
  before update on public.scenes
  for each row execute function private.set_updated_at();
create trigger call_sheets_set_updated_at
  before update on public.call_sheets
  for each row execute function private.set_updated_at();
create trigger call_sheet_scenes_set_updated_at
  before update on public.call_sheet_scenes
  for each row execute function private.set_updated_at();
create trigger call_sheet_crew_set_updated_at
  before update on public.call_sheet_crew
  for each row execute function private.set_updated_at();
create trigger call_sheet_cast_set_updated_at
  before update on public.call_sheet_cast
  for each row execute function private.set_updated_at();

-- Remove operational rows in dependency order before a production is deleted.
-- This preserves RESTRICT semantics for normal entity deletion while still
-- allowing the production itself to cascade cleanly.
create or replace function private.cleanup_phase2_on_production_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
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

create trigger productions_cleanup_phase2
  before delete on public.productions
  for each row execute function private.cleanup_phase2_on_production_delete();

-- Stable, centralized capability matrix. Assigned-scope capabilities are kept
-- separate from broad read capabilities. The explicit lists are the authority:
-- a role must never gain broad task or schedule reads merely because it has
-- the corresponding assigned-scope capability.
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
      'moodboards.read', 'moodboards.manage'
    )
    when 'FIRST_ASSISTANT_DIRECTOR' then capability in (
      'production.read', 'production.update', 'members.read', 'channels.read',
      'crew.read', 'crew.manage', 'crew.availability.manage',
      'casting.read', 'tasks.read', 'tasks.manage', 'tasks.assigned.read',
      'scenes.read', 'scenes.manage', 'schedules.read', 'schedules.manage', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage', 'shots.approve'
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
      'shooting.read', 'shooting.manage'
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

-- Seed exactly the four approved defaults for every existing and future production.
create or replace function private.seed_default_task_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.task_categories (
    production_id,
    name,
    is_default,
    sort_order,
    created_by
  )
  values
    (new.id, 'Script & Development', true, 10, new.created_by),
    (new.id, 'Casting & Talent', true, 20, new.created_by),
    (new.id, 'Locations & Art Direction', true, 30, new.created_by),
    (new.id, 'Tech, Crew & Logistics', true, 40, new.created_by)
  on conflict (production_id, name) do update
  set is_default = true,
      sort_order = excluded.sort_order;

  return new;
end;
$$;

create trigger productions_seed_task_categories
  after insert on public.productions
  for each row execute function private.seed_default_task_categories();

insert into public.task_categories (
  production_id,
  name,
  is_default,
  sort_order,
  created_by
)
select
  production.id,
  seed.name,
  true,
  seed.sort_order,
  production.created_by
from public.productions production
cross join (
  values
    ('Script & Development', 10),
    ('Casting & Talent', 20),
    ('Locations & Art Direction', 30),
    ('Tech, Crew & Logistics', 40)
) as seed(name, sort_order)
on conflict (production_id, name) do update
set is_default = true,
    sort_order = excluded.sort_order;

-- Assigned-scope helpers. These security-definer functions intentionally read
-- source tables directly so RLS policies do not recurse through each other.
create or replace function private.linked_crew_ids(target_production_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select crew.id
  from public.crew_members crew
  join public.production_members member
    on member.id = crew.production_member_id
   and member.production_id = crew.production_id
  where crew.production_id = target_production_id
    and member.user_id = (select auth.uid());
$$;

create or replace function private.can_read_task(target_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks task
    where task.id = target_task_id
      and (
        private.has_production_capability(task.production_id, 'tasks.read')
        or (
          private.has_production_capability(task.production_id, 'tasks.assigned.read')
          and exists (
            select 1
            from public.task_assignees assignee
            where assignee.task_id = task.id
              and assignee.crew_member_id in (
                select private.linked_crew_ids(task.production_id)
              )
          )
        )
      )
  );
$$;

create or replace function private.can_read_task_category(target_category_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.task_categories category
    where category.id = target_category_id
      and (
        private.has_production_capability(category.production_id, 'tasks.read')
        or (
          private.has_production_capability(category.production_id, 'tasks.assigned.read')
          and exists (
            select 1
            from public.tasks task
            join public.task_assignees assignee on assignee.task_id = task.id
            where task.category_id = category.id
              and assignee.crew_member_id in (
                select private.linked_crew_ids(category.production_id)
              )
          )
        )
      )
  );
$$;

create or replace function private.can_read_call_sheet(target_call_sheet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.call_sheets call_sheet
    where call_sheet.id = target_call_sheet_id
      and (
        private.has_production_capability(call_sheet.production_id, 'schedules.read')
        or (
          private.has_production_capability(call_sheet.production_id, 'schedules.assigned.read')
          and exists (
            select 1
            from public.call_sheet_crew assignment
            where assignment.call_sheet_id = call_sheet.id
              and assignment.crew_member_id in (
                select private.linked_crew_ids(call_sheet.production_id)
              )
          )
        )
      )
  );
$$;

-- Assigned-scope crew hydration. Crew-member roles do not receive the broad
-- crew directory, but task assignees still need display labels. Permit the
-- caller's linked crew record and crew records attached to a task the caller
-- can read, without exposing the full production directory.
create or replace function private.can_read_crew_member(target_crew_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.crew_members crew
    where crew.id = target_crew_member_id
      and (
        private.has_production_capability(crew.production_id, 'crew.read')
        or crew.id in (
          select private.linked_crew_ids(crew.production_id)
        )
        or exists (
          select 1
          from public.task_assignees assignee
          join public.tasks task on task.id = assignee.task_id
          where assignee.crew_member_id = crew.id
            and task.production_id = crew.production_id
            and private.can_read_task(task.id)
        )
        or exists (
          select 1
          from public.call_sheet_crew assignment
          where assignment.crew_member_id = crew.id
            and assignment.production_id = crew.production_id
            and private.can_read_call_sheet(assignment.call_sheet_id)
        )
      )
  );
$$;

-- Shared audit/event writer. It is called in the same transaction as each
-- domain mutation by the private write implementation.
create or replace function private.write_phase2_audit(
  target_production_id uuid,
  actor_id uuid,
  action text,
  entity_type text,
  entity_id uuid,
  metadata jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (
    production_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    target_production_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    coalesce(metadata, '{}'::jsonb)
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    actor_id,
    action,
    coalesce(metadata, '{}'::jsonb) || jsonb_build_object('entity_id', entity_id)
  );
end;
$$;

-- Task child replacement helpers.
create or replace function private.replace_task_assignees(
  target_task_id uuid,
  target_production_id uuid,
  assignee_crew_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_ids uuid[];
  matched_count integer;
begin
  normalized_ids := coalesce(
    (select array_agg(distinct crew_id order by crew_id)
     from unnest(coalesce(assignee_crew_ids, '{}'::uuid[])) crew_id),
    '{}'::uuid[]
  );

  select count(*)
  into matched_count
  from public.crew_members crew
  where crew.production_id = target_production_id
    and crew.id = any(normalized_ids);

  if matched_count <> cardinality(normalized_ids) then
    raise exception 'Every assigned crew member must belong to the target production.'
      using errcode = 'foreign_key_violation';
  end if;

  delete from public.task_assignees
  where task_id = target_task_id
    and production_id = target_production_id;

  insert into public.task_assignees (
    production_id,
    task_id,
    crew_member_id
  )
  select
    target_production_id,
    target_task_id,
    crew_id
  from unnest(normalized_ids) crew_id;

  return cardinality(normalized_ids);
exception
  when unique_violation then
    raise exception 'A task cannot assign the same crew member more than once.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function private.replace_task_steps(
  target_task_id uuid,
  target_production_id uuid,
  steps jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  step_item jsonb;
  step_position integer := 0;
  step_requested_position integer;
  step_label text;
  step_completed boolean;
begin
  if steps is null or jsonb_typeof(steps) <> 'array' then
    raise exception 'Task steps must be a JSON array.'
      using errcode = 'invalid_parameter_value';
  end if;

  delete from public.task_steps
  where task_id = target_task_id
    and production_id = target_production_id;

  for step_item in select value from jsonb_array_elements(steps)
  loop
    if jsonb_typeof(step_item) <> 'object' then
      raise exception 'Each task step must be a JSON object.'
        using errcode = 'invalid_parameter_value';
    end if;

    step_label := btrim(step_item ->> 'label');
    if step_label is null or char_length(step_label) not between 1 and 200 then
      raise exception 'Task step labels must contain between 1 and 200 characters.'
        using errcode = 'invalid_parameter_value';
    end if;

    if step_item ? 'is_completed'
      and jsonb_typeof(step_item -> 'is_completed') <> 'boolean' then
      raise exception 'Task step is_completed must be boolean.'
        using errcode = 'invalid_parameter_value';
    end if;
    step_completed := coalesce((step_item ->> 'is_completed')::boolean, false);

    if step_item ? 'position' then
      step_requested_position := (step_item ->> 'position')::integer;
      if step_requested_position < 0 then
        raise exception 'Task step positions must be non-negative.'
          using errcode = 'invalid_parameter_value';
      end if;
    else
      step_requested_position := step_position;
    end if;

    insert into public.task_steps (
      production_id,
      task_id,
      label,
      position,
      is_completed
    )
    values (
      target_production_id,
      target_task_id,
      step_label,
      step_requested_position,
      step_completed
    );

    step_position := step_position + 1;
  end loop;

  return step_position;
exception
  when invalid_text_representation then
    raise exception 'One or more task steps are invalid.'
      using errcode = 'invalid_parameter_value';
  when unique_violation then
    raise exception 'Task step positions must be unique.'
      using errcode = 'invalid_parameter_value';
end;
$$;

-- Call-sheet child replacement helpers.
create or replace function private.replace_call_sheet_scenes(
  target_call_sheet_id uuid,
  target_production_id uuid,
  scene_items jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  scene_item jsonb;
  item_position integer := 0;
  item_requested_position integer;
  item_scene_id uuid;
  item_completion_status public.call_sheet_completion_status;
  requirement_value jsonb;
  cast_requirements text[];
  crew_requirements text[];
begin
  if scene_items is null or jsonb_typeof(scene_items) <> 'array' then
    raise exception 'Call sheet scenes must be a JSON array.'
      using errcode = 'invalid_parameter_value';
  end if;

  delete from public.call_sheet_scenes
  where call_sheet_id = target_call_sheet_id
    and production_id = target_production_id;

  for scene_item in select value from jsonb_array_elements(scene_items)
  loop
    if jsonb_typeof(scene_item) <> 'object' then
      raise exception 'Each call sheet scene must be a JSON object.'
        using errcode = 'invalid_parameter_value';
    end if;

    item_scene_id := (scene_item ->> 'scene_id')::uuid;

    if scene_item ? 'position' then
      item_requested_position := (scene_item ->> 'position')::integer;
      if item_requested_position < 0 then
        raise exception 'Call sheet scene positions must be non-negative.'
          using errcode = 'invalid_parameter_value';
      end if;
    else
      item_requested_position := item_position;
    end if;

    if scene_item ? 'completion_status'
      and scene_item ->> 'completion_status' not in (
        'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'
      ) then
      raise exception 'Call sheet scene completion status is invalid.'
        using errcode = 'invalid_parameter_value';
    end if;
    item_completion_status := coalesce(
      (scene_item ->> 'completion_status')::public.call_sheet_completion_status,
      'NOT_STARTED'::public.call_sheet_completion_status
    );

    cast_requirements := '{}';
    crew_requirements := '{}';
    if scene_item ? 'cast_requirements' then
      if jsonb_typeof(scene_item -> 'cast_requirements') <> 'array' then
        raise exception 'Cast requirements must be a JSON array.'
          using errcode = 'invalid_parameter_value';
      end if;
      for requirement_value in
        select value from jsonb_array_elements(scene_item -> 'cast_requirements')
      loop
        if jsonb_typeof(requirement_value) <> 'string' then
          raise exception 'Cast requirements must contain only strings.'
            using errcode = 'invalid_parameter_value';
        end if;
      end loop;
      cast_requirements := array(
        select jsonb_array_elements_text(scene_item -> 'cast_requirements')
      );
    end if;

    if scene_item ? 'crew_requirements' then
      if jsonb_typeof(scene_item -> 'crew_requirements') <> 'array' then
        raise exception 'Crew requirements must be a JSON array.'
          using errcode = 'invalid_parameter_value';
      end if;
      for requirement_value in
        select value from jsonb_array_elements(scene_item -> 'crew_requirements')
      loop
        if jsonb_typeof(requirement_value) <> 'string' then
          raise exception 'Crew requirements must contain only strings.'
            using errcode = 'invalid_parameter_value';
        end if;
      end loop;
      crew_requirements := array(
        select jsonb_array_elements_text(scene_item -> 'crew_requirements')
      );
    end if;

    insert into public.call_sheet_scenes (
      production_id,
      call_sheet_id,
      scene_id,
      description,
      scheduled_time,
      cast_requirements,
      crew_requirements,
      completion_status,
      position
    )
    values (
      target_production_id,
      target_call_sheet_id,
      item_scene_id,
      nullif(btrim(scene_item ->> 'description'), ''),
      nullif(scene_item ->> 'scheduled_time', '')::time,
      cast_requirements,
      crew_requirements,
      item_completion_status,
      item_requested_position
    );

    item_position := item_position + 1;
  end loop;

  return item_position;
exception
  when invalid_text_representation then
    raise exception 'One or more call sheet scenes are invalid.'
      using errcode = 'invalid_parameter_value';
  when unique_violation then
    raise exception 'Call sheet scene positions must be unique.'
      using errcode = 'invalid_parameter_value';
  when foreign_key_violation then
    raise exception 'Every linked scene must belong to the target production.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function private.replace_call_sheet_crew(
  target_call_sheet_id uuid,
  target_production_id uuid,
  crew_items jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  crew_item jsonb;
  item_position integer := 0;
  item_crew_id uuid;
  item_confirmation_status public.call_sheet_confirmation_status;
begin
  if crew_items is null or jsonb_typeof(crew_items) <> 'array' then
    raise exception 'Call sheet crew assignments must be a JSON array.'
      using errcode = 'invalid_parameter_value';
  end if;

  delete from public.call_sheet_crew
  where call_sheet_id = target_call_sheet_id
    and production_id = target_production_id;

  for crew_item in select value from jsonb_array_elements(crew_items)
  loop
    if jsonb_typeof(crew_item) <> 'object' then
      raise exception 'Each call sheet crew assignment must be a JSON object.'
        using errcode = 'invalid_parameter_value';
    end if;

    item_crew_id := (crew_item ->> 'crew_member_id')::uuid;

    if crew_item ? 'confirmation_status'
      and crew_item ->> 'confirmation_status' not in (
        'PENDING', 'CONFIRMED', 'DECLINED'
      ) then
      raise exception 'Call sheet crew confirmation status is invalid.'
        using errcode = 'invalid_parameter_value';
    end if;
    item_confirmation_status := coalesce(
      (crew_item ->> 'confirmation_status')::public.call_sheet_confirmation_status,
      'PENDING'::public.call_sheet_confirmation_status
    );

    insert into public.call_sheet_crew (
      production_id,
      call_sheet_id,
      crew_member_id,
      call_time,
      hair_makeup_wardrobe_time,
      on_set_time,
      confirmation_status
    )
    values (
      target_production_id,
      target_call_sheet_id,
      item_crew_id,
      (crew_item ->> 'call_time')::time,
      nullif(crew_item ->> 'hair_makeup_wardrobe_time', '')::time,
      nullif(crew_item ->> 'on_set_time', '')::time,
      item_confirmation_status
    );

    item_position := item_position + 1;
  end loop;

  return item_position;
exception
  when invalid_text_representation then
    raise exception 'One or more call sheet crew assignments are invalid.'
      using errcode = 'invalid_parameter_value';
  when foreign_key_violation then
    raise exception 'Every assigned crew member must belong to the target production.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function private.replace_call_sheet_cast(
  target_call_sheet_id uuid,
  target_production_id uuid,
  cast_items jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cast_item jsonb;
  item_position integer := 0;
  item_actor_id uuid;
  item_confirmation_status public.call_sheet_confirmation_status;
begin
  if cast_items is null or jsonb_typeof(cast_items) <> 'array' then
    raise exception 'Call sheet cast assignments must be a JSON array.'
      using errcode = 'invalid_parameter_value';
  end if;

  delete from public.call_sheet_cast
  where call_sheet_id = target_call_sheet_id
    and production_id = target_production_id;

  for cast_item in select value from jsonb_array_elements(cast_items)
  loop
    if jsonb_typeof(cast_item) <> 'object' then
      raise exception 'Each call sheet cast assignment must be a JSON object.'
        using errcode = 'invalid_parameter_value';
    end if;

    item_actor_id := (cast_item ->> 'casting_actor_id')::uuid;

    if cast_item ? 'confirmation_status'
      and cast_item ->> 'confirmation_status' not in (
        'PENDING', 'CONFIRMED', 'DECLINED'
      ) then
      raise exception 'Call sheet cast confirmation status is invalid.'
        using errcode = 'invalid_parameter_value';
    end if;
    item_confirmation_status := coalesce(
      (cast_item ->> 'confirmation_status')::public.call_sheet_confirmation_status,
      'PENDING'::public.call_sheet_confirmation_status
    );

    insert into public.call_sheet_cast (
      production_id,
      call_sheet_id,
      casting_actor_id,
      call_time,
      hair_makeup_wardrobe_time,
      on_set_time,
      confirmation_status
    )
    values (
      target_production_id,
      target_call_sheet_id,
      item_actor_id,
      (cast_item ->> 'call_time')::time,
      nullif(cast_item ->> 'hair_makeup_wardrobe_time', '')::time,
      nullif(cast_item ->> 'on_set_time', '')::time,
      item_confirmation_status
    );

    item_position := item_position + 1;
  end loop;

  return item_position;
exception
  when invalid_text_representation then
    raise exception 'One or more call sheet cast assignments are invalid.'
      using errcode = 'invalid_parameter_value';
  when foreign_key_violation then
    raise exception 'Every assigned actor must belong to the target production.'
      using errcode = 'foreign_key_violation';
end;
$$;

-- Crew CRUD.
create or replace function private.create_crew_member(
  target_production_id uuid,
  crew_name text,
  crew_role_title text,
  crew_department public.crew_department,
  crew_contact_email text default null,
  crew_contact_phone text default null,
  crew_day_rate numeric default null,
  crew_project_rate numeric default null,
  crew_currency text default null,
  crew_availability public.crew_availability default 'AVAILABLE',
  crew_production_member_id uuid default null,
  crew_notes text default null,
  crew_avatar_path text default null
)
returns public.crew_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_crew public.crew_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'crew.manage') then
    raise exception 'You do not have permission to manage the crew directory.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.crew_members (
    production_id,
    production_member_id,
    name,
    role_title,
    department,
    contact_email,
    contact_phone,
    day_rate,
    project_rate,
    currency,
    availability,
    notes,
    avatar_path,
    created_by
  )
  values (
    target_production_id,
    crew_production_member_id,
    btrim(crew_name),
    btrim(crew_role_title),
    crew_department,
    nullif(lower(btrim(crew_contact_email)), ''),
    nullif(btrim(crew_contact_phone), ''),
    crew_day_rate,
    crew_project_rate,
    nullif(upper(btrim(crew_currency)), ''),
    coalesce(crew_availability, 'AVAILABLE'::public.crew_availability),
    nullif(crew_notes, ''),
    nullif(btrim(crew_avatar_path), ''),
    current_user_id
  )
  returning * into created_crew;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'crew_member.created',
    'crew_member',
    created_crew.id,
    jsonb_build_object('name', created_crew.name, 'role_title', created_crew.role_title)
  );

  return created_crew;
exception
  when unique_violation then
    raise exception 'A crew member with conflicting unique values already exists.'
      using errcode = 'unique_violation';
  when foreign_key_violation then
    raise exception 'The linked production member does not belong to this production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more crew member values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_crew_member(
  target_production_id uuid,
  crew_name text,
  crew_role_title text,
  crew_department public.crew_department,
  crew_contact_email text default null,
  crew_contact_phone text default null,
  crew_day_rate numeric default null,
  crew_project_rate numeric default null,
  crew_currency text default null,
  crew_availability public.crew_availability default 'AVAILABLE',
  crew_production_member_id uuid default null,
  crew_notes text default null,
  crew_avatar_path text default null
)
returns public.crew_members
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_crew_member(
    target_production_id,
    crew_name,
    crew_role_title,
    crew_department,
    crew_contact_email,
    crew_contact_phone,
    crew_day_rate,
    crew_project_rate,
    crew_currency,
    crew_availability,
    crew_production_member_id,
    crew_notes,
    crew_avatar_path
  );
$$;

create or replace function private.update_crew_member(
  target_production_id uuid,
  target_crew_member_id uuid,
  new_name text,
  new_role_title text,
  new_department public.crew_department,
  new_availability public.crew_availability,
  new_contact_email text,
  new_contact_phone text,
  new_day_rate numeric,
  new_project_rate numeric,
  new_currency text,
  new_production_member_id uuid,
  new_notes text,
  new_avatar_path text
)
returns public.crew_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_crew public.crew_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'crew.manage') then
    raise exception 'You do not have permission to manage the crew directory.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.crew_members
  set production_member_id = new_production_member_id,
      name = btrim(new_name),
      role_title = btrim(new_role_title),
      department = new_department,
      availability = coalesce(new_availability, availability),
      contact_email = nullif(lower(btrim(new_contact_email)), ''),
      contact_phone = nullif(btrim(new_contact_phone), ''),
      day_rate = nullif(new_day_rate, 0),
      project_rate = nullif(new_project_rate, 0),
      currency = nullif(upper(btrim(new_currency)), ''),
      notes = nullif(new_notes, ''),
      avatar_path = nullif(btrim(new_avatar_path), '')
  where id = target_crew_member_id
    and production_id = target_production_id
  returning * into updated_crew;

  if not found then
    raise exception 'Crew member was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'crew_member.updated',
    'crew_member',
    updated_crew.id,
    jsonb_build_object('name', updated_crew.name, 'role_title', updated_crew.role_title)
  );

  return updated_crew;
exception
  when foreign_key_violation then
    raise exception 'The linked production member does not belong to this production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more crew member values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_crew_member(
  target_production_id uuid,
  target_crew_member_id uuid,
  new_name text,
  new_role_title text,
  new_department public.crew_department,
  new_availability public.crew_availability,
  new_contact_email text,
  new_contact_phone text,
  new_day_rate numeric,
  new_project_rate numeric,
  new_currency text,
  new_production_member_id uuid,
  new_notes text,
  new_avatar_path text
)
returns public.crew_members
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_crew_member(
    target_production_id,
    target_crew_member_id,
    new_name,
    new_role_title,
    new_department,
    new_availability,
    new_contact_email,
    new_contact_phone,
    new_day_rate,
    new_project_rate,
    new_currency,
    new_production_member_id,
    new_notes,
    new_avatar_path
  );
$$;

create or replace function private.update_crew_availability(
  target_production_id uuid,
  target_crew_member_id uuid,
  new_availability public.crew_availability
)
returns public.crew_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_crew public.crew_members;
  updated_crew public.crew_members;
  actor_member_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role, member.id
  into actor_role, actor_member_id
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'crew.availability.manage') then
    raise exception 'You do not have permission to update crew availability.'
      using errcode = 'insufficient_privilege';
  end if;

  select crew.* into existing_crew
  from public.crew_members crew
  where crew.id = target_crew_member_id
    and crew.production_id = target_production_id;

  if not found then
    raise exception 'Crew member was not found.' using errcode = 'no_data_found';
  end if;

  if actor_role = 'CREW_MEMBER'
    and existing_crew.production_member_id is distinct from actor_member_id then
    raise exception 'Crew members may update availability only for their linked crew record.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.crew_members
  set availability = new_availability
  where id = target_crew_member_id
    and production_id = target_production_id
  returning * into updated_crew;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'crew_member.availability_updated',
    'crew_member',
    updated_crew.id,
    jsonb_build_object(
      'previous_availability', existing_crew.availability,
      'new_availability', updated_crew.availability
    )
  );

  return updated_crew;
end;
$$;

create or replace function public.update_crew_availability(
  target_production_id uuid,
  target_crew_member_id uuid,
  new_availability public.crew_availability
)
returns public.crew_members
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_crew_availability(
    target_production_id,
    target_crew_member_id,
    new_availability
  );
$$;

create or replace function private.delete_crew_member(
  target_production_id uuid,
  target_crew_member_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_crew public.crew_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'crew.manage') then
    raise exception 'You do not have permission to manage the crew directory.'
      using errcode = 'insufficient_privilege';
  end if;

  select crew.* into existing_crew
  from public.crew_members crew
  where crew.id = target_crew_member_id
    and crew.production_id = target_production_id;

  if not found then
    raise exception 'Crew member was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.crew_members
  where id = target_crew_member_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'crew_member.deleted',
    'crew_member',
    existing_crew.id,
    jsonb_build_object('name', existing_crew.name)
  );

  return existing_crew.id;
exception
  when foreign_key_violation then
    raise exception 'Crew member cannot be deleted while operational history references it.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.delete_crew_member(
  target_production_id uuid,
  target_crew_member_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_crew_member(target_production_id, target_crew_member_id);
$$;

-- Task category CRUD.
create or replace function private.create_task_category(
  target_production_id uuid,
  category_name text,
  category_sort_order integer default null
)
returns public.task_categories
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  next_sort_order integer;
  created_category public.task_categories;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage task categories.'
      using errcode = 'insufficient_privilege';
  end if;

  if category_sort_order is null then
    select coalesce(max(category.sort_order), 0) + 10
    into next_sort_order
    from public.task_categories category
    where category.production_id = target_production_id;
  else
    next_sort_order := category_sort_order;
  end if;

  insert into public.task_categories (
    production_id,
    name,
    is_default,
    sort_order,
    created_by
  )
  values (
    target_production_id,
    btrim(category_name),
    false,
    next_sort_order,
    current_user_id
  )
  returning * into created_category;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task_category.created',
    'task_category',
    created_category.id,
    jsonb_build_object('name', created_category.name, 'sort_order', created_category.sort_order)
  );

  return created_category;
exception
  when unique_violation then
    raise exception 'A task category with this name already exists.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more task category values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_task_category(
  target_production_id uuid,
  category_name text,
  category_sort_order integer default null
)
returns public.task_categories
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_task_category(
    target_production_id,
    category_name,
    category_sort_order
  );
$$;

create or replace function private.update_task_category(
  target_production_id uuid,
  target_category_id uuid,
  new_name text,
  new_sort_order integer
)
returns public.task_categories
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_category public.task_categories;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage task categories.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.task_categories
  set name = btrim(new_name),
      sort_order = new_sort_order
  where id = target_category_id
    and production_id = target_production_id
  returning * into updated_category;

  if not found then
    raise exception 'Task category was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task_category.updated',
    'task_category',
    updated_category.id,
    jsonb_build_object('name', updated_category.name, 'sort_order', updated_category.sort_order)
  );

  return updated_category;
exception
  when unique_violation then
    raise exception 'A task category with this name already exists.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more task category values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_task_category(
  target_production_id uuid,
  target_category_id uuid,
  new_name text,
  new_sort_order integer
)
returns public.task_categories
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_task_category(
    target_production_id,
    target_category_id,
    new_name,
    new_sort_order
  );
$$;

create or replace function private.delete_task_category(
  target_production_id uuid,
  target_category_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_category public.task_categories;
  task_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage task categories.'
      using errcode = 'insufficient_privilege';
  end if;

  select category.* into existing_category
  from public.task_categories category
  where category.id = target_category_id
    and category.production_id = target_production_id;

  if not found then
    raise exception 'Task category was not found.' using errcode = 'no_data_found';
  end if;

  select count(*) into task_count
  from public.tasks task
  where task.category_id = existing_category.id;

  if task_count > 0 then
    raise exception 'A task category with tasks cannot be deleted.'
      using errcode = 'foreign_key_violation';
  end if;

  delete from public.task_categories
  where id = existing_category.id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task_category.deleted',
    'task_category',
    existing_category.id,
    jsonb_build_object('name', existing_category.name)
  );

  return existing_category.id;
exception
  when foreign_key_violation then
    raise exception 'A task category with tasks cannot be deleted.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.delete_task_category(
  target_production_id uuid,
  target_category_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_task_category(target_production_id, target_category_id);
$$;

-- Task CRUD with atomic assignee and step replacement.
create or replace function private.create_task(
  target_production_id uuid,
  task_category_id uuid,
  task_title text,
  task_description text default null,
  task_due_date date default null,
  task_status public.task_status default 'TODO',
  assignee_crew_ids uuid[] default '{}',
  task_steps jsonb default '[]'::jsonb
)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_task public.tasks;
  assignee_count integer;
  step_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage tasks.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.tasks (
    production_id,
    category_id,
    title,
    description,
    due_date,
    status,
    created_by
  )
  values (
    target_production_id,
    task_category_id,
    btrim(task_title),
    nullif(task_description, ''),
    task_due_date,
    coalesce(task_status, 'TODO'::public.task_status),
    current_user_id
  )
  returning * into created_task;

  assignee_count := private.replace_task_assignees(
    created_task.id,
    target_production_id,
    assignee_crew_ids
  );
  step_count := private.replace_task_steps(
    created_task.id,
    target_production_id,
    task_steps
  );

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task.created',
    'task',
    created_task.id,
    jsonb_build_object(
      'title', created_task.title,
      'status', created_task.status,
      'assignee_count', assignee_count,
      'step_count', step_count
    )
  );

  return created_task;
exception
  when unique_violation then
    raise exception 'A task with conflicting unique values already exists.'
      using errcode = 'unique_violation';
  when foreign_key_violation then
    raise exception 'Task category or assigned crew member must belong to this production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more task values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_task(
  target_production_id uuid,
  task_category_id uuid,
  task_title text,
  task_description text default null,
  task_due_date date default null,
  task_status public.task_status default 'TODO',
  assignee_crew_ids uuid[] default '{}',
  task_steps jsonb default '[]'::jsonb
)
returns public.tasks
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_task(
    target_production_id,
    task_category_id,
    task_title,
    task_description,
    task_due_date,
    task_status,
    assignee_crew_ids,
    task_steps
  );
$$;

create or replace function private.update_task(
  target_production_id uuid,
  target_task_id uuid,
  new_category_id uuid,
  new_title text,
  new_description text,
  new_due_date date,
  new_status public.task_status,
  new_assignee_crew_ids uuid[],
  new_task_steps jsonb
)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_task public.tasks;
  updated_task public.tasks;
  assignee_count integer;
  step_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage tasks.'
      using errcode = 'insufficient_privilege';
  end if;

  select task.* into existing_task
  from public.tasks task
  where task.id = target_task_id
    and task.production_id = target_production_id;

  if not found then
    raise exception 'Task was not found.' using errcode = 'no_data_found';
  end if;

  update public.tasks
  set category_id = new_category_id,
      title = btrim(new_title),
      description = nullif(new_description, ''),
      due_date = new_due_date,
      status = new_status
  where id = target_task_id
    and production_id = target_production_id
  returning * into updated_task;

  assignee_count := private.replace_task_assignees(
    updated_task.id,
    target_production_id,
    new_assignee_crew_ids
  );
  step_count := private.replace_task_steps(
    updated_task.id,
    target_production_id,
    new_task_steps
  );

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task.updated',
    'task',
    updated_task.id,
    jsonb_build_object(
      'previous_status', existing_task.status,
      'new_status', updated_task.status,
      'assignee_count', assignee_count,
      'step_count', step_count
    )
  );

  return updated_task;
exception
  when foreign_key_violation then
    raise exception 'Task category or assigned crew member must belong to this production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more task values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_task(
  target_production_id uuid,
  target_task_id uuid,
  new_category_id uuid,
  new_title text,
  new_description text,
  new_due_date date,
  new_status public.task_status,
  new_assignee_crew_ids uuid[],
  new_task_steps jsonb
)
returns public.tasks
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_task(
    target_production_id,
    target_task_id,
    new_category_id,
    new_title,
    new_description,
    new_due_date,
    new_status,
    new_assignee_crew_ids,
    new_task_steps
  );
$$;

create or replace function private.delete_task(
  target_production_id uuid,
  target_task_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_task public.tasks;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'tasks.manage') then
    raise exception 'You do not have permission to manage tasks.'
      using errcode = 'insufficient_privilege';
  end if;

  select task.* into existing_task
  from public.tasks task
  where task.id = target_task_id
    and task.production_id = target_production_id;

  if not found then
    raise exception 'Task was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.tasks
  where id = target_task_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'task.deleted',
    'task',
    existing_task.id,
    jsonb_build_object('title', existing_task.title)
  );

  return existing_task.id;
end;
$$;

create or replace function public.delete_task(
  target_production_id uuid,
  target_task_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_task(target_production_id, target_task_id);
$$;

-- Casting CRUD.
create or replace function private.create_casting_actor(
  target_production_id uuid,
  actor_full_name text,
  actor_age integer default null,
  actor_character_role text default null,
  actor_languages text[] default '{}',
  actor_contact_email text default null,
  actor_contact_phone text default null,
  actor_instagram_url text default null,
  actor_audition_notes text default null,
  actor_status public.casting_status default 'NOT_REACHED_OUT'
)
returns public.casting_actors
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_actor public.casting_actors;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'casting.manage') then
    raise exception 'You do not have permission to manage casting profiles.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.casting_actors (
    production_id,
    full_name,
    age,
    character_role,
    languages,
    contact_email,
    contact_phone,
    instagram_url,
    audition_notes,
    status,
    created_by
  )
  values (
    target_production_id,
    btrim(actor_full_name),
    actor_age,
    nullif(btrim(actor_character_role), ''),
    coalesce(actor_languages, '{}'::text[]),
    nullif(lower(btrim(actor_contact_email)), ''),
    nullif(btrim(actor_contact_phone), ''),
    nullif(btrim(actor_instagram_url), ''),
    nullif(actor_audition_notes, ''),
    coalesce(actor_status, 'NOT_REACHED_OUT'::public.casting_status),
    current_user_id
  )
  returning * into created_actor;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'casting_actor.created',
    'casting_actor',
    created_actor.id,
    jsonb_build_object('full_name', created_actor.full_name, 'status', created_actor.status)
  );

  return created_actor;
exception
  when check_violation then
    raise exception 'One or more casting actor values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_casting_actor(
  target_production_id uuid,
  actor_full_name text,
  actor_age integer default null,
  actor_character_role text default null,
  actor_languages text[] default '{}',
  actor_contact_email text default null,
  actor_contact_phone text default null,
  actor_instagram_url text default null,
  actor_audition_notes text default null,
  actor_status public.casting_status default 'NOT_REACHED_OUT'
)
returns public.casting_actors
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_casting_actor(
    target_production_id,
    actor_full_name,
    actor_age,
    actor_character_role,
    actor_languages,
    actor_contact_email,
    actor_contact_phone,
    actor_instagram_url,
    actor_audition_notes,
    actor_status
  );
$$;

create or replace function private.update_casting_actor(
  target_production_id uuid,
  target_actor_id uuid,
  new_full_name text,
  new_age integer,
  new_character_role text,
  new_languages text[],
  new_contact_email text,
  new_contact_phone text,
  new_instagram_url text,
  new_audition_notes text,
  new_status public.casting_status
)
returns public.casting_actors
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_actor public.casting_actors;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'casting.manage') then
    raise exception 'You do not have permission to manage casting profiles.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.casting_actors
  set full_name = btrim(new_full_name),
      age = new_age,
      character_role = nullif(btrim(new_character_role), ''),
      languages = coalesce(new_languages, '{}'::text[]),
      contact_email = nullif(lower(btrim(new_contact_email)), ''),
      contact_phone = nullif(btrim(new_contact_phone), ''),
      instagram_url = nullif(btrim(new_instagram_url), ''),
      audition_notes = nullif(new_audition_notes, ''),
      status = new_status
  where id = target_actor_id
    and production_id = target_production_id
  returning * into updated_actor;

  if not found then
    raise exception 'Casting actor was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'casting_actor.updated',
    'casting_actor',
    updated_actor.id,
    jsonb_build_object('full_name', updated_actor.full_name, 'status', updated_actor.status)
  );

  return updated_actor;
exception
  when check_violation then
    raise exception 'One or more casting actor values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_casting_actor(
  target_production_id uuid,
  target_actor_id uuid,
  new_full_name text,
  new_age integer,
  new_character_role text,
  new_languages text[],
  new_contact_email text,
  new_contact_phone text,
  new_instagram_url text,
  new_audition_notes text,
  new_status public.casting_status
)
returns public.casting_actors
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_casting_actor(
    target_production_id,
    target_actor_id,
    new_full_name,
    new_age,
    new_character_role,
    new_languages,
    new_contact_email,
    new_contact_phone,
    new_instagram_url,
    new_audition_notes,
    new_status
  );
$$;

create or replace function private.delete_casting_actor(
  target_production_id uuid,
  target_actor_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_actor public.casting_actors;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'casting.manage') then
    raise exception 'You do not have permission to manage casting profiles.'
      using errcode = 'insufficient_privilege';
  end if;

  select casting_actor.* into existing_actor
  from public.casting_actors casting_actor
  where casting_actor.id = target_actor_id
    and casting_actor.production_id = target_production_id;

  if not found then
    raise exception 'Casting actor was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.casting_actors
  where id = target_actor_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'casting_actor.deleted',
    'casting_actor',
    existing_actor.id,
    jsonb_build_object('full_name', existing_actor.full_name)
  );

  return existing_actor.id;
exception
  when foreign_key_violation then
    raise exception 'Casting actor cannot be deleted while a call sheet references it.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.delete_casting_actor(
  target_production_id uuid,
  target_actor_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_casting_actor(target_production_id, target_actor_id);
$$;

create or replace function private.update_casting_actor_photo(
  target_production_id uuid,
  target_actor_id uuid,
  new_photo_path text,
  new_photo_mime_type text,
  new_photo_size_bytes bigint,
  new_photo_uploaded_at timestamptz
)
returns public.casting_actors
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_actor public.casting_actors;
  updated_actor public.casting_actors;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'casting.manage') then
    raise exception 'You do not have permission to manage casting photos.'
      using errcode = 'insufficient_privilege';
  end if;

  select casting_actor.* into existing_actor
  from public.casting_actors casting_actor
  where casting_actor.id = target_actor_id
    and casting_actor.production_id = target_production_id;

  if not found then
    raise exception 'Casting actor was not found.' using errcode = 'no_data_found';
  end if;

  if new_photo_path is null
    or new_photo_path !~ (target_production_id::text || '/')
    or new_photo_mime_type not in ('image/jpeg', 'image/png', 'image/webp')
    or new_photo_size_bytes is null
    or new_photo_size_bytes < 1
    or new_photo_size_bytes > 5242880
    or new_photo_uploaded_at is null then
    raise exception 'Casting photo metadata is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  update public.casting_actors
  set photo_path = new_photo_path,
      photo_mime_type = new_photo_mime_type,
      photo_size_bytes = new_photo_size_bytes,
      photo_uploaded_at = new_photo_uploaded_at
  where id = target_actor_id
    and production_id = target_production_id
  returning * into updated_actor;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'casting_actor.photo_updated',
    'casting_actor',
    updated_actor.id,
    jsonb_build_object(
      'photo_path', updated_actor.photo_path,
      'photo_mime_type', updated_actor.photo_mime_type,
      'photo_size_bytes', updated_actor.photo_size_bytes
    )
  );

  return updated_actor;
exception
  when check_violation then
    raise exception 'Casting photo metadata is invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_casting_actor_photo(
  target_production_id uuid,
  target_actor_id uuid,
  new_photo_path text,
  new_photo_mime_type text,
  new_photo_size_bytes bigint,
  new_photo_uploaded_at timestamptz
)
returns public.casting_actors
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_casting_actor_photo(
    target_production_id,
    target_actor_id,
    new_photo_path,
    new_photo_mime_type,
    new_photo_size_bytes,
    new_photo_uploaded_at
  );
$$;

create or replace function private.delete_casting_actor_photo(
  target_production_id uuid,
  target_actor_id uuid
)
returns public.casting_actors
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_actor public.casting_actors;
  updated_actor public.casting_actors;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'casting.manage') then
    raise exception 'You do not have permission to manage casting photos.'
      using errcode = 'insufficient_privilege';
  end if;

  select casting_actor.* into existing_actor
  from public.casting_actors casting_actor
  where casting_actor.id = target_actor_id
    and casting_actor.production_id = target_production_id;

  if not found then
    raise exception 'Casting actor was not found.' using errcode = 'no_data_found';
  end if;

  update public.casting_actors
  set photo_path = null,
      photo_mime_type = null,
      photo_size_bytes = null,
      photo_uploaded_at = null
  where id = target_actor_id
    and production_id = target_production_id
  returning * into updated_actor;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'casting_actor.photo_deleted',
    'casting_actor',
    updated_actor.id,
    jsonb_build_object('previous_photo_path', existing_actor.photo_path)
  );

  return updated_actor;
end;
$$;

create or replace function public.delete_casting_actor_photo(
  target_production_id uuid,
  target_actor_id uuid
)
returns public.casting_actors
language sql
security invoker
set search_path = ''
as $$
  select * from private.delete_casting_actor_photo(
    target_production_id,
    target_actor_id
  );
$$;

-- Planning-only scene CRUD. No Phase 3 shots or takes are introduced here.
create or replace function private.create_scene(
  target_production_id uuid,
  scene_number text,
  scene_slugline text,
  scene_location text default null,
  scene_script_notes text default null,
  scene_sort_order integer default 0
)
returns public.scenes
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_scene public.scenes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'scenes.manage') then
    raise exception 'You do not have permission to manage scenes.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.scenes (
    production_id,
    scene_number,
    slugline,
    location,
    script_notes,
    sort_order,
    created_by
  )
  values (
    target_production_id,
    btrim(scene_number),
    btrim(scene_slugline),
    nullif(btrim(scene_location), ''),
    nullif(scene_script_notes, ''),
    coalesce(scene_sort_order, 0),
    current_user_id
  )
  returning * into created_scene;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'scene.created',
    'scene',
    created_scene.id,
    jsonb_build_object('scene_number', created_scene.scene_number)
  );

  return created_scene;
exception
  when unique_violation then
    raise exception 'A scene with this scene number already exists.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more scene values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_scene(
  target_production_id uuid,
  scene_number text,
  scene_slugline text,
  scene_location text default null,
  scene_script_notes text default null,
  scene_sort_order integer default 0
)
returns public.scenes
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_scene(
    target_production_id,
    scene_number,
    scene_slugline,
    scene_location,
    scene_script_notes,
    scene_sort_order
  );
$$;

create or replace function private.update_scene(
  target_production_id uuid,
  target_scene_id uuid,
  new_scene_number text,
  new_slugline text,
  new_location text,
  new_script_notes text,
  new_sort_order integer
)
returns public.scenes
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_scene public.scenes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'scenes.manage') then
    raise exception 'You do not have permission to manage scenes.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.scenes
  set scene_number = btrim(new_scene_number),
      slugline = btrim(new_slugline),
      location = nullif(btrim(new_location), ''),
      script_notes = nullif(new_script_notes, ''),
      sort_order = new_sort_order
  where id = target_scene_id
    and production_id = target_production_id
  returning * into updated_scene;

  if not found then
    raise exception 'Scene was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'scene.updated',
    'scene',
    updated_scene.id,
    jsonb_build_object('scene_number', updated_scene.scene_number)
  );

  return updated_scene;
exception
  when unique_violation then
    raise exception 'A scene with this scene number already exists.'
      using errcode = 'unique_violation';
  when check_violation then
    raise exception 'One or more scene values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_scene(
  target_production_id uuid,
  target_scene_id uuid,
  new_scene_number text,
  new_slugline text,
  new_location text,
  new_script_notes text,
  new_sort_order integer
)
returns public.scenes
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_scene(
    target_production_id,
    target_scene_id,
    new_scene_number,
    new_slugline,
    new_location,
    new_script_notes,
    new_sort_order
  );
$$;

create or replace function private.delete_scene(
  target_production_id uuid,
  target_scene_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_scene public.scenes;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'scenes.manage') then
    raise exception 'You do not have permission to manage scenes.'
      using errcode = 'insufficient_privilege';
  end if;

  select scene.* into existing_scene
  from public.scenes scene
  where scene.id = target_scene_id
    and scene.production_id = target_production_id;

  if not found then
    raise exception 'Scene was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.scenes
  where id = target_scene_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'scene.deleted',
    'scene',
    existing_scene.id,
    jsonb_build_object('scene_number', existing_scene.scene_number)
  );

  return existing_scene.id;
exception
  when foreign_key_violation then
    raise exception 'Scene cannot be deleted while a call sheet references it.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.delete_scene(
  target_production_id uuid,
  target_scene_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_scene(target_production_id, target_scene_id);
$$;

-- Call-sheet CRUD with atomic scene/crew/cast replacement.
create or replace function private.create_call_sheet(
  target_production_id uuid,
  call_sheet_day_label text,
  call_sheet_shooting_date date,
  call_sheet_crew_call time,
  call_sheet_first_shot time default null,
  call_sheet_estimated_wrap time default null,
  call_sheet_basecamp_location text default null,
  call_sheet_weather text default null,
  call_sheet_sunset time default null,
  call_sheet_nearest_hospital text default null,
  call_sheet_first_ad_notes text default null,
  call_sheet_status public.call_sheet_status default 'DRAFT',
  call_sheet_scenes jsonb default '[]'::jsonb,
  call_sheet_crew jsonb default '[]'::jsonb,
  call_sheet_cast jsonb default '[]'::jsonb
)
returns public.call_sheets
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_sheet public.call_sheets;
  scene_count integer;
  crew_count integer;
  cast_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'schedules.manage') then
    raise exception 'You do not have permission to manage call sheets.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.call_sheets (
    production_id,
    day_label,
    shooting_date,
    crew_call,
    first_shot,
    estimated_wrap,
    basecamp_location,
    weather,
    sunset,
    nearest_hospital,
    first_ad_notes,
    status,
    created_by
  )
  values (
    target_production_id,
    btrim(call_sheet_day_label),
    call_sheet_shooting_date,
    call_sheet_crew_call,
    call_sheet_first_shot,
    call_sheet_estimated_wrap,
    nullif(btrim(call_sheet_basecamp_location), ''),
    nullif(btrim(call_sheet_weather), ''),
    call_sheet_sunset,
    nullif(btrim(call_sheet_nearest_hospital), ''),
    nullif(call_sheet_first_ad_notes, ''),
    coalesce(call_sheet_status, 'DRAFT'::public.call_sheet_status),
    current_user_id
  )
  returning * into created_sheet;

  scene_count := private.replace_call_sheet_scenes(
    created_sheet.id,
    target_production_id,
    call_sheet_scenes
  );
  crew_count := private.replace_call_sheet_crew(
    created_sheet.id,
    target_production_id,
    call_sheet_crew
  );
  cast_count := private.replace_call_sheet_cast(
    created_sheet.id,
    target_production_id,
    call_sheet_cast
  );

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'call_sheet.created',
    'call_sheet',
    created_sheet.id,
    jsonb_build_object(
      'day_label', created_sheet.day_label,
      'shooting_date', created_sheet.shooting_date,
      'scene_count', scene_count,
      'crew_count', crew_count,
      'cast_count', cast_count
    )
  );

  return created_sheet;
exception
  when unique_violation then
    raise exception 'A call sheet with this day label already exists.'
      using errcode = 'unique_violation';
  when foreign_key_violation then
    raise exception 'Every linked scene must belong to the target production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more call sheet values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_call_sheet(
  target_production_id uuid,
  call_sheet_day_label text,
  call_sheet_shooting_date date,
  call_sheet_crew_call time,
  call_sheet_first_shot time default null,
  call_sheet_estimated_wrap time default null,
  call_sheet_basecamp_location text default null,
  call_sheet_weather text default null,
  call_sheet_sunset time default null,
  call_sheet_nearest_hospital text default null,
  call_sheet_first_ad_notes text default null,
  call_sheet_status public.call_sheet_status default 'DRAFT',
  call_sheet_scenes jsonb default '[]'::jsonb,
  call_sheet_crew jsonb default '[]'::jsonb,
  call_sheet_cast jsonb default '[]'::jsonb
)
returns public.call_sheets
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_call_sheet(
    target_production_id,
    call_sheet_day_label,
    call_sheet_shooting_date,
    call_sheet_crew_call,
    call_sheet_first_shot,
    call_sheet_estimated_wrap,
    call_sheet_basecamp_location,
    call_sheet_weather,
    call_sheet_sunset,
    call_sheet_nearest_hospital,
    call_sheet_first_ad_notes,
    call_sheet_status,
    call_sheet_scenes,
    call_sheet_crew,
    call_sheet_cast
  );
$$;

create or replace function private.update_call_sheet(
  target_production_id uuid,
  target_call_sheet_id uuid,
  new_day_label text,
  new_shooting_date date,
  new_crew_call time,
  new_first_shot time,
  new_estimated_wrap time,
  new_basecamp_location text,
  new_weather text,
  new_sunset time,
  new_nearest_hospital text,
  new_first_ad_notes text,
  new_status public.call_sheet_status,
  new_scenes jsonb,
  new_crew jsonb,
  new_cast jsonb
)
returns public.call_sheets
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_sheet public.call_sheets;
  updated_sheet public.call_sheets;
  scene_count integer;
  crew_count integer;
  cast_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'schedules.manage') then
    raise exception 'You do not have permission to manage call sheets.'
      using errcode = 'insufficient_privilege';
  end if;

  select call_sheet.* into existing_sheet
  from public.call_sheets call_sheet
  where call_sheet.id = target_call_sheet_id
    and call_sheet.production_id = target_production_id;

  if not found then
    raise exception 'Call sheet was not found.' using errcode = 'no_data_found';
  end if;

  update public.call_sheets
  set day_label = btrim(new_day_label),
      shooting_date = new_shooting_date,
      crew_call = new_crew_call,
      first_shot = new_first_shot,
      estimated_wrap = new_estimated_wrap,
      basecamp_location = nullif(btrim(new_basecamp_location), ''),
      weather = nullif(btrim(new_weather), ''),
      sunset = new_sunset,
      nearest_hospital = nullif(btrim(new_nearest_hospital), ''),
      first_ad_notes = nullif(new_first_ad_notes, ''),
      status = new_status
  where id = target_call_sheet_id
    and production_id = target_production_id
  returning * into updated_sheet;

  scene_count := private.replace_call_sheet_scenes(
    updated_sheet.id,
    target_production_id,
    new_scenes
  );
  crew_count := private.replace_call_sheet_crew(
    updated_sheet.id,
    target_production_id,
    new_crew
  );
  cast_count := private.replace_call_sheet_cast(
    updated_sheet.id,
    target_production_id,
    new_cast
  );

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'call_sheet.updated',
    'call_sheet',
    updated_sheet.id,
    jsonb_build_object(
      'previous_status', existing_sheet.status,
      'new_status', updated_sheet.status,
      'scene_count', scene_count,
      'crew_count', crew_count,
      'cast_count', cast_count
    )
  );

  return updated_sheet;
exception
  when unique_violation then
    raise exception 'A call sheet with this day label already exists.'
      using errcode = 'unique_violation';
  when foreign_key_violation then
    raise exception 'Every linked scene must belong to the target production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more call sheet values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.update_call_sheet(
  target_production_id uuid,
  target_call_sheet_id uuid,
  new_day_label text,
  new_shooting_date date,
  new_crew_call time,
  new_first_shot time,
  new_estimated_wrap time,
  new_basecamp_location text,
  new_weather text,
  new_sunset time,
  new_nearest_hospital text,
  new_first_ad_notes text,
  new_status public.call_sheet_status,
  new_scenes jsonb,
  new_crew jsonb,
  new_cast jsonb
)
returns public.call_sheets
language sql
security invoker
set search_path = ''
as $$
  select * from private.update_call_sheet(
    target_production_id,
    target_call_sheet_id,
    new_day_label,
    new_shooting_date,
    new_crew_call,
    new_first_shot,
    new_estimated_wrap,
    new_basecamp_location,
    new_weather,
    new_sunset,
    new_nearest_hospital,
    new_first_ad_notes,
    new_status,
    new_scenes,
    new_crew,
    new_cast
  );
$$;

create or replace function private.duplicate_call_sheet(
  target_production_id uuid,
  source_call_sheet_id uuid,
  new_day_label text default null,
  new_shooting_date date default null
)
returns public.call_sheets
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  source_sheet public.call_sheets;
  duplicate_sheet public.call_sheets;
  base_label text;
  candidate_label text;
  copy_number integer := 1;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'schedules.manage') then
    raise exception 'You do not have permission to duplicate call sheets.'
      using errcode = 'insufficient_privilege';
  end if;

  select call_sheet.* into source_sheet
  from public.call_sheets call_sheet
  where call_sheet.id = source_call_sheet_id
    and call_sheet.production_id = target_production_id;

  if not found then
    raise exception 'Call sheet was not found.' using errcode = 'no_data_found';
  end if;

  base_label := coalesce(
    nullif(btrim(new_day_label), ''),
    left(source_sheet.day_label, 72) || ' (Copy)'
  );
  candidate_label := base_label;
  if nullif(btrim(new_day_label), '') is null then
    while exists (
      select 1 from public.call_sheets existing
      where existing.production_id = target_production_id
        and existing.day_label = candidate_label
    ) loop
      copy_number := copy_number + 1;
      candidate_label := left(base_label, 74) || ' ' || copy_number::text;
    end loop;
  end if;

  insert into public.call_sheets (
    production_id,
    day_label,
    shooting_date,
    crew_call,
    first_shot,
    estimated_wrap,
    basecamp_location,
    weather,
    sunset,
    nearest_hospital,
    first_ad_notes,
    status,
    created_by
  )
  values (
    target_production_id,
    candidate_label,
    coalesce(new_shooting_date, source_sheet.shooting_date),
    source_sheet.crew_call,
    source_sheet.first_shot,
    source_sheet.estimated_wrap,
    source_sheet.basecamp_location,
    source_sheet.weather,
    source_sheet.sunset,
    source_sheet.nearest_hospital,
    source_sheet.first_ad_notes,
    source_sheet.status,
    current_user_id
  )
  returning * into duplicate_sheet;

  insert into public.call_sheet_scenes (
    production_id,
    call_sheet_id,
    scene_id,
    description,
    scheduled_time,
    cast_requirements,
    crew_requirements,
    completion_status,
    position
  )
  select
    target_production_id,
    duplicate_sheet.id,
    scene.scene_id,
    scene.description,
    scene.scheduled_time,
    scene.cast_requirements,
    scene.crew_requirements,
    scene.completion_status,
    scene.position
  from public.call_sheet_scenes scene
  where scene.call_sheet_id = source_sheet.id
    and scene.production_id = target_production_id;

  insert into public.call_sheet_crew (
    production_id,
    call_sheet_id,
    crew_member_id,
    call_time,
    hair_makeup_wardrobe_time,
    on_set_time,
    confirmation_status
  )
  select
    target_production_id,
    duplicate_sheet.id,
    crew.crew_member_id,
    crew.call_time,
    crew.hair_makeup_wardrobe_time,
    crew.on_set_time,
    crew.confirmation_status
  from public.call_sheet_crew crew
  where crew.call_sheet_id = source_sheet.id
    and crew.production_id = target_production_id;

  insert into public.call_sheet_cast (
    production_id,
    call_sheet_id,
    casting_actor_id,
    call_time,
    hair_makeup_wardrobe_time,
    on_set_time,
    confirmation_status
  )
  select
    target_production_id,
    duplicate_sheet.id,
    casting.casting_actor_id,
    casting.call_time,
    casting.hair_makeup_wardrobe_time,
    casting.on_set_time,
    casting.confirmation_status
  from public.call_sheet_cast casting
  where casting.call_sheet_id = source_sheet.id
    and casting.production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'call_sheet.duplicated',
    'call_sheet',
    duplicate_sheet.id,
    jsonb_build_object('source_call_sheet_id', source_sheet.id, 'day_label', duplicate_sheet.day_label)
  );

  return duplicate_sheet;
exception
  when unique_violation then
    raise exception 'A call sheet with the duplicate day label already exists.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function public.duplicate_call_sheet(
  target_production_id uuid,
  source_call_sheet_id uuid,
  new_day_label text default null,
  new_shooting_date date default null
)
returns public.call_sheets
language sql
security invoker
set search_path = ''
as $$
  select * from private.duplicate_call_sheet(
    target_production_id,
    source_call_sheet_id,
    new_day_label,
    new_shooting_date
  );
$$;

create or replace function private.delete_call_sheet(
  target_production_id uuid,
  target_call_sheet_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_sheet public.call_sheets;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'schedules.manage') then
    raise exception 'You do not have permission to manage call sheets.'
      using errcode = 'insufficient_privilege';
  end if;

  select call_sheet.* into existing_sheet
  from public.call_sheets call_sheet
  where call_sheet.id = target_call_sheet_id
    and call_sheet.production_id = target_production_id;

  if not found then
    raise exception 'Call sheet was not found.' using errcode = 'no_data_found';
  end if;

  delete from public.call_sheets
  where id = target_call_sheet_id
    and production_id = target_production_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'call_sheet.deleted',
    'call_sheet',
    existing_sheet.id,
    jsonb_build_object('day_label', existing_sheet.day_label)
  );

  return existing_sheet.id;
end;
$$;

create or replace function public.delete_call_sheet(
  target_production_id uuid,
  target_call_sheet_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_call_sheet(target_production_id, target_call_sheet_id);
$$;

-- RLS and grants: authenticated users can read only what policy allows and
-- cannot mutate any Phase 2 table directly.
alter table public.crew_members enable row level security;
alter table public.task_categories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_steps enable row level security;
alter table public.casting_actors enable row level security;
alter table public.scenes enable row level security;
alter table public.call_sheets enable row level security;
alter table public.call_sheet_scenes enable row level security;
alter table public.call_sheet_crew enable row level security;
alter table public.call_sheet_cast enable row level security;

revoke all on table public.crew_members from anon, authenticated;
revoke all on table public.task_categories from anon, authenticated;
revoke all on table public.tasks from anon, authenticated;
revoke all on table public.task_assignees from anon, authenticated;
revoke all on table public.task_steps from anon, authenticated;
revoke all on table public.casting_actors from anon, authenticated;
revoke all on table public.scenes from anon, authenticated;
revoke all on table public.call_sheets from anon, authenticated;
revoke all on table public.call_sheet_scenes from anon, authenticated;
revoke all on table public.call_sheet_crew from anon, authenticated;
revoke all on table public.call_sheet_cast from anon, authenticated;

grant select on table public.crew_members to authenticated;
grant select on table public.task_categories to authenticated;
grant select on table public.tasks to authenticated;
grant select on table public.task_assignees to authenticated;
grant select on table public.task_steps to authenticated;
grant select on table public.casting_actors to authenticated;
grant select on table public.scenes to authenticated;
grant select on table public.call_sheets to authenticated;
grant select on table public.call_sheet_scenes to authenticated;
grant select on table public.call_sheet_crew to authenticated;
grant select on table public.call_sheet_cast to authenticated;

create policy crew_members_select_authorized
  on public.crew_members
  for select
  to authenticated
  using ((select private.can_read_crew_member(id)));

create policy task_categories_select_authorized
  on public.task_categories
  for select
  to authenticated
  using ((select private.can_read_task_category(id)));

create policy tasks_select_authorized
  on public.tasks
  for select
  to authenticated
  using ((select private.can_read_task(id)));

create policy task_assignees_select_authorized
  on public.task_assignees
  for select
  to authenticated
  using ((select private.can_read_task(task_id)));

create policy task_steps_select_authorized
  on public.task_steps
  for select
  to authenticated
  using ((select private.can_read_task(task_id)));

create policy casting_actors_select_authorized
  on public.casting_actors
  for select
  to authenticated
  using (
    (select private.has_production_capability(production_id, 'casting.read'))
    or exists (
      select 1
      from public.call_sheet_cast assignment
      where assignment.casting_actor_id = casting_actors.id
        and assignment.production_id = casting_actors.production_id
        and (select private.can_read_call_sheet(assignment.call_sheet_id))
    )
  );

create policy scenes_select_authorized
  on public.scenes
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'scenes.read')));

create policy call_sheets_select_authorized
  on public.call_sheets
  for select
  to authenticated
  using ((select private.can_read_call_sheet(id)));

create policy call_sheet_scenes_select_authorized
  on public.call_sheet_scenes
  for select
  to authenticated
  using ((select private.can_read_call_sheet(call_sheet_id)));

create policy call_sheet_crew_select_authorized
  on public.call_sheet_crew
  for select
  to authenticated
  using ((select private.can_read_call_sheet(call_sheet_id)));

create policy call_sheet_cast_select_authorized
  on public.call_sheet_cast
  for select
  to authenticated
  using ((select private.can_read_call_sheet(call_sheet_id)));

-- Private casting-photo bucket. The DTO/service layer is responsible for
-- issuing short-lived signed URLs; object paths are never public URLs.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'casting-photos',
  'casting-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_path_production_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 1)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.can_access_casting_storage(
  object_name text,
  capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_production_capability(
    private.storage_path_production_id(object_name),
    capability
  );
$$;

create policy casting_photos_insert_authorized
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'casting-photos'
    and (select private.can_access_casting_storage(name, 'casting.manage'))
  );

create policy casting_photos_select_authorized
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'casting-photos'
    and (select private.can_access_casting_storage(name, 'casting.read'))
  );

create policy casting_photos_update_authorized
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'casting-photos'
    and (select private.can_access_casting_storage(name, 'casting.manage'))
  )
  with check (
    bucket_id = 'casting-photos'
    and (select private.can_access_casting_storage(name, 'casting.manage'))
  );

create policy casting_photos_delete_authorized
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'casting-photos'
    and (select private.can_access_casting_storage(name, 'casting.manage'))
  );

-- Restrict helper implementations to authenticated callers and expose only
-- the public security-invoker wrappers through the Data API.
revoke all on function private.seed_default_task_categories() from public, anon;
revoke all on function private.cleanup_phase2_on_production_delete() from public, anon;
revoke all on function private.linked_crew_ids(uuid) from public, anon;
revoke all on function private.can_read_task(uuid) from public, anon;
revoke all on function private.can_read_task_category(uuid) from public, anon;
revoke all on function private.can_read_call_sheet(uuid) from public, anon;
revoke all on function private.can_read_crew_member(uuid) from public, anon;
revoke all on function private.storage_path_production_id(text) from public, anon;
revoke all on function private.can_access_casting_storage(text, text) from public, anon;
revoke all on function private.write_phase2_audit(uuid, uuid, text, text, uuid, jsonb) from public, anon;
revoke all on function private.replace_task_assignees(uuid, uuid, uuid[]) from public, anon;
revoke all on function private.replace_task_steps(uuid, uuid, jsonb) from public, anon;
revoke all on function private.replace_call_sheet_scenes(uuid, uuid, jsonb) from public, anon;
revoke all on function private.replace_call_sheet_crew(uuid, uuid, jsonb) from public, anon;
revoke all on function private.replace_call_sheet_cast(uuid, uuid, jsonb) from public, anon;
revoke all on function private.create_crew_member(uuid, text, text, public.crew_department, text, text, numeric, numeric, text, public.crew_availability, uuid, text, text) from public, anon;
revoke all on function private.update_crew_member(uuid, uuid, text, text, public.crew_department, public.crew_availability, text, text, numeric, numeric, text, uuid, text, text) from public, anon;
revoke all on function private.update_crew_availability(uuid, uuid, public.crew_availability) from public, anon;
revoke all on function private.delete_crew_member(uuid, uuid) from public, anon;
revoke all on function private.create_task_category(uuid, text, integer) from public, anon;
revoke all on function private.update_task_category(uuid, uuid, text, integer) from public, anon;
revoke all on function private.delete_task_category(uuid, uuid) from public, anon;
revoke all on function private.create_task(uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) from public, anon;
revoke all on function private.update_task(uuid, uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) from public, anon;
revoke all on function private.delete_task(uuid, uuid) from public, anon;
revoke all on function private.create_casting_actor(uuid, text, integer, text, text[], text, text, text, text, public.casting_status) from public, anon;
revoke all on function private.update_casting_actor(uuid, uuid, text, integer, text, text[], text, text, text, text, public.casting_status) from public, anon;
revoke all on function private.delete_casting_actor(uuid, uuid) from public, anon;
revoke all on function private.update_casting_actor_photo(uuid, uuid, text, text, bigint, timestamptz) from public, anon;
revoke all on function private.delete_casting_actor_photo(uuid, uuid) from public, anon;
revoke all on function private.create_scene(uuid, text, text, text, text, integer) from public, anon;
revoke all on function private.update_scene(uuid, uuid, text, text, text, text, integer) from public, anon;
revoke all on function private.delete_scene(uuid, uuid) from public, anon;
revoke all on function private.create_call_sheet(uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) from public, anon;
revoke all on function private.update_call_sheet(uuid, uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) from public, anon;
revoke all on function private.duplicate_call_sheet(uuid, uuid, text, date) from public, anon;
revoke all on function private.delete_call_sheet(uuid, uuid) from public, anon;

grant execute on function private.linked_crew_ids(uuid) to authenticated;
grant execute on function private.can_read_task(uuid) to authenticated;
grant execute on function private.can_read_task_category(uuid) to authenticated;
grant execute on function private.can_read_call_sheet(uuid) to authenticated;
grant execute on function private.can_read_crew_member(uuid) to authenticated;
grant execute on function private.storage_path_production_id(text) to authenticated;
grant execute on function private.can_access_casting_storage(text, text) to authenticated;
grant execute on function private.create_crew_member(uuid, text, text, public.crew_department, text, text, numeric, numeric, text, public.crew_availability, uuid, text, text) to authenticated;
grant execute on function private.update_crew_member(uuid, uuid, text, text, public.crew_department, public.crew_availability, text, text, numeric, numeric, text, uuid, text, text) to authenticated;
grant execute on function private.update_crew_availability(uuid, uuid, public.crew_availability) to authenticated;
grant execute on function private.delete_crew_member(uuid, uuid) to authenticated;
grant execute on function private.create_task_category(uuid, text, integer) to authenticated;
grant execute on function private.update_task_category(uuid, uuid, text, integer) to authenticated;
grant execute on function private.delete_task_category(uuid, uuid) to authenticated;
grant execute on function private.create_task(uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) to authenticated;
grant execute on function private.update_task(uuid, uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) to authenticated;
grant execute on function private.delete_task(uuid, uuid) to authenticated;
grant execute on function private.create_casting_actor(uuid, text, integer, text, text[], text, text, text, text, public.casting_status) to authenticated;
grant execute on function private.update_casting_actor(uuid, uuid, text, integer, text, text[], text, text, text, text, public.casting_status) to authenticated;
grant execute on function private.delete_casting_actor(uuid, uuid) to authenticated;
grant execute on function private.update_casting_actor_photo(uuid, uuid, text, text, bigint, timestamptz) to authenticated;
grant execute on function private.delete_casting_actor_photo(uuid, uuid) to authenticated;
grant execute on function private.create_scene(uuid, text, text, text, text, integer) to authenticated;
grant execute on function private.update_scene(uuid, uuid, text, text, text, text, integer) to authenticated;
grant execute on function private.delete_scene(uuid, uuid) to authenticated;
grant execute on function private.create_call_sheet(uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) to authenticated;
grant execute on function private.update_call_sheet(uuid, uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) to authenticated;
grant execute on function private.duplicate_call_sheet(uuid, uuid, text, date) to authenticated;
grant execute on function private.delete_call_sheet(uuid, uuid) to authenticated;

revoke all on function public.create_crew_member(uuid, text, text, public.crew_department, text, text, numeric, numeric, text, public.crew_availability, uuid, text, text) from public, anon;
revoke all on function public.update_crew_member(uuid, uuid, text, text, public.crew_department, public.crew_availability, text, text, numeric, numeric, text, uuid, text, text) from public, anon;
revoke all on function public.update_crew_availability(uuid, uuid, public.crew_availability) from public, anon;
revoke all on function public.delete_crew_member(uuid, uuid) from public, anon;
revoke all on function public.create_task_category(uuid, text, integer) from public, anon;
revoke all on function public.update_task_category(uuid, uuid, text, integer) from public, anon;
revoke all on function public.delete_task_category(uuid, uuid) from public, anon;
revoke all on function public.create_task(uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) from public, anon;
revoke all on function public.update_task(uuid, uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) from public, anon;
revoke all on function public.delete_task(uuid, uuid) from public, anon;
revoke all on function public.create_casting_actor(uuid, text, integer, text, text[], text, text, text, text, public.casting_status) from public, anon;
revoke all on function public.update_casting_actor(uuid, uuid, text, integer, text, text[], text, text, text, text, public.casting_status) from public, anon;
revoke all on function public.delete_casting_actor(uuid, uuid) from public, anon;
revoke all on function public.update_casting_actor_photo(uuid, uuid, text, text, bigint, timestamptz) from public, anon;
revoke all on function public.delete_casting_actor_photo(uuid, uuid) from public, anon;
revoke all on function public.create_scene(uuid, text, text, text, text, integer) from public, anon;
revoke all on function public.update_scene(uuid, uuid, text, text, text, text, integer) from public, anon;
revoke all on function public.create_call_sheet(uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.update_call_sheet(uuid, uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.duplicate_call_sheet(uuid, uuid, text, date) from public, anon;
revoke all on function public.delete_call_sheet(uuid, uuid) from public, anon;

grant execute on function public.create_crew_member(uuid, text, text, public.crew_department, text, text, numeric, numeric, text, public.crew_availability, uuid, text, text) to authenticated;
grant execute on function public.update_crew_member(uuid, uuid, text, text, public.crew_department, public.crew_availability, text, text, numeric, numeric, text, uuid, text, text) to authenticated;
grant execute on function public.update_crew_availability(uuid, uuid, public.crew_availability) to authenticated;
grant execute on function public.delete_crew_member(uuid, uuid) to authenticated;
grant execute on function public.create_task_category(uuid, text, integer) to authenticated;
grant execute on function public.update_task_category(uuid, uuid, text, integer) to authenticated;
grant execute on function public.delete_task_category(uuid, uuid) to authenticated;
grant execute on function public.create_task(uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) to authenticated;
grant execute on function public.update_task(uuid, uuid, uuid, text, text, date, public.task_status, uuid[], jsonb) to authenticated;
grant execute on function public.delete_task(uuid, uuid) to authenticated;
grant execute on function public.create_casting_actor(uuid, text, integer, text, text[], text, text, text, text, public.casting_status) to authenticated;
grant execute on function public.update_casting_actor(uuid, uuid, text, integer, text, text[], text, text, text, text, public.casting_status) to authenticated;
grant execute on function public.delete_casting_actor(uuid, uuid) to authenticated;
grant execute on function public.update_casting_actor_photo(uuid, uuid, text, text, bigint, timestamptz) to authenticated;
grant execute on function public.delete_casting_actor_photo(uuid, uuid) to authenticated;
grant execute on function public.create_scene(uuid, text, text, text, text, integer) to authenticated;
grant execute on function public.update_scene(uuid, uuid, text, text, text, text, integer) to authenticated;
grant execute on function public.delete_scene(uuid, uuid) to authenticated;
grant execute on function public.create_call_sheet(uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.update_call_sheet(uuid, uuid, text, date, time, time, time, text, text, time, text, text, public.call_sheet_status, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.delete_call_sheet(uuid, uuid) to authenticated;
grant execute on function public.duplicate_call_sheet(uuid, uuid, text, date) to authenticated;
