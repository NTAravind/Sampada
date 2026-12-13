create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(94);

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'authenticated',
    'authenticated',
    'owner@phase2.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Two Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'authenticated',
    'authenticated',
    'director@phase2.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Two Director"}'::jsonb,
    now(),
    now()
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'authenticated',
    'authenticated',
    'crew@phase2.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Two Crew"}'::jsonb,
    now(),
    now()
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'authenticated',
    'authenticated',
    'outsider@phase2.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Two Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase2_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase2_context to authenticated;

-- 01
select extensions.is(
  (
    select count(*)
    from public.profiles
    where id in (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    )
  ),
  4::bigint,
  'auth user trigger creates all Phase 2 test profiles'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

insert into phase2_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Two Production A',
    'phase-two-production-a',
    'Primary Phase 2 test production.'
  )).id;

insert into phase2_context (kind, id)
select
  'production_b',
  (public.create_production(
    'Phase Two Production B',
    'phase-two-production-b',
    'Secondary production used for isolation checks.'
  )).id;

set local role postgres;
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  context.id,
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'CREW_MEMBER',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
from phase2_context context
where context.kind = 'production_a';

insert into phase2_context (kind, id)
select
  'crew_member_membership',
  member.id
from public.production_members member
join phase2_context context on context.kind = 'production_a'
  and context.id = member.production_id
where member.user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  context.id,
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'DIRECTOR',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
from phase2_context context
where context.kind = 'production_a';

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

-- 02
select extensions.is(
  (
    select count(*)
    from public.task_categories category
    join phase2_context context on context.kind = 'production_a'
      and context.id = category.production_id
    where category.is_default
  ),
  4::bigint,
  'a production is seeded with exactly four default task categories'
);

-- 03
select extensions.is(
  (
    select array_agg(category.name order by category.sort_order)
    from public.task_categories category
    join phase2_context context on context.kind = 'production_a'
      and context.id = category.production_id
    where category.is_default
  ),
  array[
    'Script & Development',
    'Casting & Talent',
    'Locations & Art Direction',
    'Tech, Crew & Logistics'
  ]::text[],
  'the four default category names are exact and stable'
);

-- 04
select extensions.is(
  (
    select array_agg(category.sort_order order by category.sort_order)
    from public.task_categories category
    join phase2_context context on context.kind = 'production_a'
      and context.id = category.production_id
    where category.is_default
  ),
  array[10, 20, 30, 40],
  'default categories have stable non-overlapping sort order'
);

-- 05
select extensions.is(
  (
    select count(*)
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'crew_members', 'task_categories', 'tasks', 'task_assignees', 'task_steps',
        'casting_actors', 'scenes', 'call_sheets', 'call_sheet_scenes',
        'call_sheet_crew', 'call_sheet_cast'
      ])
      and relation.relrowsecurity
  ),
  11::bigint,
  'RLS is enabled on every Phase 2 table'
);

-- 06
select extensions.is(
  (
    select count(*)
    from information_schema.role_table_grants
    where grantee = 'AUTHENTICATED'
      and table_schema = 'PUBLIC'
      and table_name = any(array[
        'crew_members', 'task_categories', 'tasks', 'task_assignees', 'task_steps',
        'casting_actors', 'scenes', 'call_sheets', 'call_sheet_scenes',
        'call_sheet_crew', 'call_sheet_cast'
      ])
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ),
  0::bigint,
  'authenticated clients receive no direct Phase 2 write privileges'
);

-- 07
select extensions.is(
  (
    select count(*)
    from pg_trigger trigger
    join pg_class relation on relation.oid = trigger.tgrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'crew_members', 'task_categories', 'tasks', 'task_assignees', 'task_steps',
        'casting_actors', 'scenes', 'call_sheets', 'call_sheet_scenes',
        'call_sheet_crew', 'call_sheet_cast'
      ])
      and trigger.tgname like '%\_set\_updated\_at'
      and not trigger.tgisinternal
  ),
  11::bigint,
  'every mutable Phase 2 table has an updated-at trigger'
);

-- 08 (removed): the Phase 2 suite no longer asserts anything about Phase 3
-- shooting tables; those belong to phase3_shooting_workflow.test.sql.

-- 09
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and procedure.proname = any(array[
        'create_crew_member', 'update_crew_member', 'update_crew_availability',
        'delete_crew_member', 'create_task_category', 'update_task_category',
        'delete_task_category', 'create_task', 'update_task', 'delete_task',
        'create_casting_actor', 'update_casting_actor', 'delete_casting_actor',
        'update_casting_actor_photo', 'delete_casting_actor_photo',
        'create_scene', 'update_scene', 'delete_scene',
        'create_call_sheet', 'update_call_sheet', 'duplicate_call_sheet',
        'delete_call_sheet'
      ])
      and not procedure.prosecdef
  ),
  22::bigint,
  'all public Phase 2 write wrappers are security invoker functions'
);

-- 10
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'private'
      and procedure.prosecdef
      and procedure.proconfig @> array['search_path=""']
      and procedure.proname = any(array[
        'create_crew_member', 'update_crew_member', 'update_crew_availability',
        'delete_crew_member', 'create_task_category', 'update_task_category',
        'delete_task_category', 'create_task', 'update_task', 'delete_task',
        'create_casting_actor', 'update_casting_actor', 'delete_casting_actor',
        'update_casting_actor_photo', 'delete_casting_actor_photo',
        'create_scene', 'update_scene', 'delete_scene',
        'create_call_sheet', 'update_call_sheet', 'duplicate_call_sheet',
        'delete_call_sheet'
      ])
  ),
  22::bigint,
  'all private Phase 2 write implementations are security definer with an empty search path'
);

-- 11
select extensions.is(
  (
    select count(*)
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'call_sheets'
      and (
        (column_name = 'shooting_date' and data_type = 'date')
        or (column_name in ('crew_call', 'first_shot', 'estimated_wrap', 'sunset')
          and data_type = 'time without time zone')
      )
  ),
  5::bigint,
  'call sheets use a shooting date and production-local times without time zones'
);

-- 12
select extensions.is(
  (
    select count(*)
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'casting_actors'
      and column_name = any(array[
        'photo_path', 'photo_mime_type', 'photo_size_bytes', 'photo_uploaded_at'
      ])
  ),
  4::bigint,
  'casting actors persist private photo path and metadata fields'
);

-- 13
select extensions.is(
  (
    select count(*)
    from pg_constraint con
    join pg_class relation on relation.oid = con.conrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'tasks', 'task_assignees', 'task_steps', 'call_sheet_scenes',
        'call_sheet_crew', 'call_sheet_cast'
      ])
      and con.contype = 'f'
      and pg_get_constraintdef(con.oid) like '%production_id%'
  ),
  16::bigint,
  'Phase 2 operational foreign keys include production-scoped composite keys'
);

-- 14
select extensions.is(
  private.role_has_capability('CREW_MEMBER'::public.production_role, 'tasks.read'::text),
  false,
  'crew members do not receive broad task read capability'
);

-- 15
select extensions.is(
  private.role_has_capability('CREW_MEMBER'::public.production_role, 'tasks.assigned.read'::text),
  true,
  'crew members receive the separate assigned task read capability'
);

-- 15a
select extensions.is(
  private.role_has_capability('CREW_MEMBER'::public.production_role, 'crew.read'::text),
  false,
  'crew members do not receive broad crew directory visibility'
);

-- 15b
select extensions.is(
  private.role_has_capability('CREW_MEMBER'::public.production_role, 'schedules.read'::text),
  false,
  'crew members do not receive broad schedule visibility'
);

-- 15c
select extensions.is(
  private.role_has_capability('FIRST_ASSISTANT_DIRECTOR'::public.production_role, 'casting.manage'::text),
  false,
  'first assistant directors do not receive casting management authority'
);

-- 15d
select extensions.is(
  private.role_has_capability('CREW_MEMBER'::public.production_role, 'crew.self.read'::text),
  true,
  'crew members receive narrow self-profile visibility'
);

insert into phase2_context (kind, id)
select
  'crew_a',
  (public.create_crew_member(
    (select id from phase2_context where kind = 'production_a'),
    crew_name => 'Asha Rao',
    crew_role_title => 'Director of Photography',
    crew_department => 'CAMERA',
    crew_contact_email => 'asha@phase2.test',
    crew_contact_phone => '+91 90000 00001',
    crew_day_rate => 2500,
    crew_project_rate => 50000,
    crew_currency => 'INR',
    crew_availability => 'AVAILABLE',
    crew_production_member_id => (
      select id from phase2_context where kind = 'crew_member_membership'
    ),
    crew_notes => 'Primary camera crew.',
    crew_avatar_path => null
  )).id;

insert into phase2_context (kind, id)
select
  'crew_b',
  (public.create_crew_member(
    (select id from phase2_context where kind = 'production_b'),
    crew_name => 'Bina Sen',
    crew_role_title => 'Production Designer',
    crew_department => 'ART_DIRECTION',
    crew_availability => 'AVAILABLE',
    crew_production_member_id => null
  )).id;

-- 16
select extensions.is(
  (
    select count(*)
    from public.crew_members crew
    join phase2_context context on context.kind = 'crew_a'
      and context.id = crew.id
  ),
  1::bigint,
  'the crew RPC creates a centralized production crew record'
);

-- 17
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join phase2_context context on context.kind = 'crew_a'
      and context.id = audit.entity_id
    where audit.action = 'crew_member.created'
      and audit.actor_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ),
  1::bigint,
  'crew creation writes an audit record'
);

-- 18
select extensions.is(
  (
    select count(*)
    from public.production_events event
    join phase2_context context on context.kind = 'crew_a'
      and (event.payload ->> 'entity_id')::uuid = context.id
    where event.event_type = 'crew_member.created'
  ),
  1::bigint,
  'crew creation writes a production event'
);

-- 19
select extensions.lives_ok(
  $$
    select public.update_crew_availability(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'crew_a'),
      'LIMITED'
    );
  $$,
  'crew availability can be updated through its audited RPC'
);

-- 20
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join phase2_context context on context.kind = 'crew_a'
      and context.id = audit.entity_id
    where audit.action = 'crew_member.availability_updated'
  ),
  1::bigint,
  'crew availability updates are audited'
);

select extensions.lives_ok(
  $$
    select public.update_crew_member(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'crew_a'),
      'Asha Rao',
      'Director of Photography',
      'CAMERA',
      'LIMITED',
      'asha@phase2.test',
      '+91 90000 00001',
      2500,
      50000,
      'INR',
      (select id from phase2_context where kind = 'crew_member_membership'),
      'Primary camera crew.',
      null
    );
  $$,
  'crew members can be updated through the audited RPC'
);

select extensions.is(
  (
    select crew.day_rate
    from public.crew_members crew
    join phase2_context context on context.kind = 'crew_a'
      and context.id = crew.id
  ),
  2500::numeric,
  'a complete crew update preserves a non-zero day rate'
);

select extensions.lives_ok(
  $$
    select public.update_crew_member(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'crew_a'),
      'Asha Rao',
      'Director of Photography',
      'CAMERA',
      'LIMITED',
      'asha@phase2.test',
      '+91 90000 00001',
      0,
      0,
      'INR',
      (select id from phase2_context where kind = 'crew_member_membership'),
      'Primary camera crew.',
      null
    );
  $$,
  'crew member rates can be cleared'
);

select extensions.is(
  (
    select (crew.day_rate is null, crew.project_rate is null)
    from public.crew_members crew
    join phase2_context context on context.kind = 'crew_a'
      and context.id = crew.id
  ),
  (true, true),
  'zero sentinels clear nullable crew rates'
);

insert into phase2_context (kind, id)
select
  'default_category',
  category.id
from public.task_categories category
join phase2_context context on context.kind = 'production_a'
  and context.id = category.production_id
where category.name = 'Script & Development';

insert into phase2_context (kind, id)
select
  'assigned_task',
  (public.create_task(
    (select id from phase2_context where kind = 'production_a'),
    task_category_id => (select id from phase2_context where kind = 'default_category'),
    task_title => 'Lock the opening scene treatment',
    task_description => 'Prepare and circulate the revised treatment.',
    task_due_date => '2026-12-20',
    task_status => 'IN_PROGRESS',
    assignee_crew_ids => array[(select id from phase2_context where kind = 'crew_a')],
    task_steps => jsonb_build_array(
      jsonb_build_object('label', 'Draft notes', 'is_completed', true),
      jsonb_build_object('label', 'Director review', 'is_completed', false)
    )
  )).id;

insert into phase2_context (kind, id)
select
  'unassigned_task',
  (public.create_task(
    (select id from phase2_context where kind = 'production_a'),
    task_category_id => (select id from phase2_context where kind = 'default_category'),
    task_title => 'Research unassigned location options',
    task_status => 'TODO',
    assignee_crew_ids => '{}',
    task_steps => '[]'::jsonb
  )).id;

-- 21
select extensions.is(
  (
    select count(*)
    from public.tasks task
    join phase2_context context on context.kind = 'assigned_task'
      and context.id = task.id
  ),
  1::bigint,
  'the task RPC creates the parent task'
);

-- 22
select extensions.is(
  (
    select count(*)
    from public.task_assignees assignee
    join phase2_context context on context.kind = 'assigned_task'
      and context.id = assignee.task_id
  ),
  1::bigint,
  'task creation atomically creates join-table assignees'
);

-- 23
select extensions.is(
  (
    select count(*)
    from public.task_steps step
    join phase2_context context on context.kind = 'assigned_task'
      and context.id = step.task_id
  ),
  2::bigint,
  'task creation atomically creates custom task steps'
);

-- 24
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join phase2_context context on context.kind = 'assigned_task'
      and context.id = audit.entity_id
    where audit.action = 'task.created'
  ),
  1::bigint,
  'task creation writes an audit record'
);

-- 25
select extensions.is(
  (
    select count(*)
    from public.production_events event
    join phase2_context context on context.kind = 'assigned_task'
      and (event.payload ->> 'entity_id')::uuid = context.id
    where event.event_type = 'task.created'
  ),
  1::bigint,
  'task creation writes a production event'
);

insert into phase2_context (kind, id)
select
  'actor',
  (public.create_casting_actor(
    (select id from phase2_context where kind = 'production_a'),
    actor_full_name => 'Meera Iyer',
    actor_age => 29,
    actor_character_role => 'The Investigator',
    actor_languages => array['English', 'Tamil'],
    actor_contact_email => 'meera@phase2.test',
    actor_contact_phone => '+91 90000 00002',
    actor_instagram_url => 'https://instagram.com/meera.phase2',
    actor_audition_notes => 'Strong screen test.',
    actor_status => 'AVAILABLE'
  )).id;

insert into phase2_context (kind, id)
select
  'scene',
  (public.create_scene(
    (select id from phase2_context where kind = 'production_a'),
    scene_number => '12A',
    scene_slugline => 'INT. ARCHIVE - NIGHT',
    scene_location => 'Municipal archive',
    scene_script_notes => 'Practical rain effects.',
    scene_sort_order => 120
  )).id;

insert into phase2_context (kind, id)
select
  'scene_b',
  (public.create_scene(
    (select id from phase2_context where kind = 'production_b'),
    scene_number => 'B1',
    scene_slugline => 'EXT. WAREHOUSE - DAY',
    scene_location => 'Other production warehouse',
    scene_sort_order => 10
  )).id;

-- 26
select extensions.is(
  (
    select count(*)
    from public.casting_actors actor
    join phase2_context context on context.kind = 'actor'
      and context.id = actor.id
  ),
  1::bigint,
  'the casting RPC creates a production actor'
);

-- 27
select extensions.is(
  (
    select count(*)
    from public.scenes scene
    join phase2_context context on context.kind = 'scene'
      and context.id = scene.id
  ),
  1::bigint,
  'the planning scene RPC creates a scene without Phase 3 shooting records'
);

insert into phase2_context (kind, id)
select
  'assigned_call_sheet',
  (public.create_call_sheet(
    (select id from phase2_context where kind = 'production_a'),
    call_sheet_day_label => 'Day 12',
    call_sheet_shooting_date => '2026-12-22',
    call_sheet_crew_call => '05:30',
    call_sheet_first_shot => '07:00',
    call_sheet_estimated_wrap => '19:00',
    call_sheet_basecamp_location => 'Plot 4 studio yard',
    call_sheet_weather => 'Clear',
    call_sheet_sunset => '17:41',
    call_sheet_nearest_hospital => 'City Hospital',
    call_sheet_first_ad_notes => 'Safety meeting at 05:20.',
    call_sheet_status => 'PUBLISHED',
    call_sheet_scenes => jsonb_build_array(
      jsonb_build_object(
        'scene_id', (select id from phase2_context where kind = 'scene'),
        'description', 'Archive search and discovery',
        'scheduled_time', '07:30',
        'cast_requirements', jsonb_build_array('Meera Iyer'),
        'crew_requirements', jsonb_build_array('Camera A, Camera B'),
        'completion_status', 'NOT_STARTED',
        'position', 0
      )
    ),
    call_sheet_crew => jsonb_build_array(
      jsonb_build_object(
        'crew_member_id', (select id from phase2_context where kind = 'crew_a'),
        'call_time', '05:15',
        'hair_makeup_wardrobe_time', null,
        'on_set_time', '07:00',
        'confirmation_status', 'CONFIRMED'
      )
    ),
    call_sheet_cast => jsonb_build_array(
      jsonb_build_object(
        'casting_actor_id', (select id from phase2_context where kind = 'actor'),
        'call_time', '06:30',
        'hair_makeup_wardrobe_time', '05:45',
        'on_set_time', '07:15',
        'confirmation_status', 'PENDING'
      )
    )
  )).id;

insert into phase2_context (kind, id)
select
  'unassigned_call_sheet',
  (public.create_call_sheet(
    (select id from phase2_context where kind = 'production_a'),
    call_sheet_day_label => 'Day 13',
    call_sheet_shooting_date => '2026-12-23',
    call_sheet_crew_call => '06:00',
    call_sheet_status => 'DRAFT',
    call_sheet_scenes => '[]'::jsonb,
    call_sheet_crew => '[]'::jsonb,
    call_sheet_cast => '[]'::jsonb
  )).id;

-- 28
select extensions.is(
  (
    select count(*)
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = sheet.id
  ),
  1::bigint,
  'the call sheet RPC creates the parent call sheet'
);

-- 29
select extensions.is(
  (
    select count(*)
    from public.call_sheet_scenes child
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = child.call_sheet_id
  ),
  1::bigint,
  'call sheet creation atomically creates scene links'
);

-- 30
select extensions.is(
  (
    select count(*)
    from public.call_sheet_crew child
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = child.call_sheet_id
  ),
  1::bigint,
  'call sheet creation atomically creates crew links'
);

-- 31
select extensions.is(
  (
    select count(*)
    from public.call_sheet_cast child
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = child.call_sheet_id
  ),
  1::bigint,
  'call sheet creation atomically creates cast links'
);

-- 32
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = audit.entity_id
    where audit.action = 'call_sheet.created'
  ),
  1::bigint,
  'call sheet creation writes an audit record'
);

-- 33
select extensions.is(
  (
    select count(*)
    from public.production_events event
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and (event.payload ->> 'entity_id')::uuid = context.id
    where event.event_type = 'call_sheet.created'
  ),
  1::bigint,
  'call sheet creation writes a production event'
);

insert into phase2_context (kind, id)
select
  'duplicate_call_sheet',
  (public.duplicate_call_sheet(
    (select id from phase2_context where kind = 'production_a'),
    (select id from phase2_context where kind = 'assigned_call_sheet')
  )).id;

-- 34
select extensions.is(
  (
    select count(*)
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'duplicate_call_sheet'
      and context.id = sheet.id
  ),
  1::bigint,
  'the duplicate RPC creates a distinct call sheet'
);

-- 35
select extensions.is(
  (
    select sheet.day_label
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'duplicate_call_sheet'
      and context.id = sheet.id
  ),
  (select sheet.day_label || ' (Copy)'
   from public.call_sheets sheet
   join phase2_context context on context.kind = 'assigned_call_sheet'
     and context.id = sheet.id),
  'the duplicate RPC derives a unique copy label by default'
);

-- 36
insert into phase2_context (kind, id)
select
  'overridden_duplicate_call_sheet',
  (public.duplicate_call_sheet(
    (select id from phase2_context where kind = 'production_a'),
    (select id from phase2_context where kind = 'assigned_call_sheet'),
    'Unit 12 — Override',
    '2026-12-19'::date
  )).id;

-- 37
select extensions.is(
  (
    select (sheet.day_label, sheet.shooting_date)::text
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'overridden_duplicate_call_sheet'
      and context.id = sheet.id
  ),
  '("Unit 12 — Override",2026-12-19)'::text,
  'the duplicate RPC accepts explicit day-label and shooting-date overrides'
);

-- 38
select extensions.is(
  (
    select (
      (select count(*) from public.call_sheet_scenes child
       join phase2_context context on context.kind = 'duplicate_call_sheet'
         and context.id = child.call_sheet_id)
      + (select count(*) from public.call_sheet_crew child
         join phase2_context context on context.kind = 'duplicate_call_sheet'
           and context.id = child.call_sheet_id)
      + (select count(*) from public.call_sheet_cast child
         join phase2_context context on context.kind = 'duplicate_call_sheet'
           and context.id = child.call_sheet_id)
    )
  ),
  3::bigint,
  'duplication copies all scene, crew, and cast links atomically'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}',
  true
);

-- 36
select extensions.is(
  (
    select count(*)
    from private.linked_crew_ids(
      (select id from phase2_context where kind = 'production_a')
    ) linked(id)
  ),
  1::bigint,
  'the assigned-scope helper finds only crew linked to the current production member'
);

-- 37
select extensions.is(
  private.can_read_task((select id from phase2_context where kind = 'assigned_task')),
  true,
  'the task scope helper permits an assigned task'
);

-- 38
select extensions.is(
  private.can_read_task((select id from phase2_context where kind = 'unassigned_task')),
  false,
  'the task scope helper rejects an unassigned task'
);

-- 39
select extensions.is(
  private.can_read_call_sheet((select id from phase2_context where kind = 'assigned_call_sheet')),
  true,
  'the call sheet scope helper permits an assigned call sheet'
);

-- 40
select extensions.is(
  private.can_read_call_sheet((select id from phase2_context where kind = 'unassigned_call_sheet')),
  false,
  'the call sheet scope helper rejects an unassigned call sheet'
);

-- 40a
select extensions.is(
  private.can_read_crew_member((select id from phase2_context where kind = 'crew_a')),
  true,
  'the crew hydration helper permits the caller linked crew record'
);

-- 40b
select extensions.is(
  (
    select count(*)
    from public.crew_members crew
    join phase2_context context on context.kind = 'crew_a'
      and context.id = crew.id
  ),
  1::bigint,
  'RLS exposes the caller linked crew record for self service'
);

-- 40c
select extensions.is(
  (
    select count(*)
    from public.crew_members crew
    join phase2_context context on context.kind = 'crew_b'
      and context.id = crew.id
  ),
  0::bigint,
  'RLS hides crew records from another production'
);

-- 41
select extensions.is(
  (
    select count(*)
    from public.tasks task
    join phase2_context context on context.kind = 'production_a'
      and context.id = task.production_id
  ),
  1::bigint,
  'RLS exposes only the crew member assigned task'
);

-- 42
select extensions.is(
  (
    select count(*)
    from public.tasks task
    join phase2_context context on context.kind = 'unassigned_task'
      and context.id = task.id
  ),
  0::bigint,
  'RLS hides an unassigned task from a crew member'
);

-- 43
select extensions.is(
  (
    select count(*)
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'production_a'
      and context.id = sheet.production_id
  ),
  3::bigint,
  'RLS exposes the assigned and duplicated call sheets that assign the linked crew record'
);

-- 44
select extensions.is(
  (
    select count(*)
    from public.call_sheets sheet
    join phase2_context context on context.kind = 'unassigned_call_sheet'
      and context.id = sheet.id
  ),
  0::bigint,
  'RLS hides an unassigned call sheet from a crew member'
);

-- 45
select extensions.is(
  (
    select count(*)
    from public.task_categories category
    join phase2_context context on context.kind = 'default_category'
      and context.id = category.id
  ),
  1::bigint,
  'RLS exposes the category of an assigned task to a crew member'
);

-- 46
select extensions.is(
  (
    select count(*)
    from public.casting_actors actor
    join phase2_context context on context.kind = 'actor'
      and context.id = actor.id
  ),
  1::bigint,
  'RLS exposes only the casting profile attached to an assigned call sheet'
);

-- 47
select extensions.throws_ok(
  $$
    insert into public.crew_members (
      production_id, name, role_title, department, created_by
    )
    values (
      (select id from phase2_context where kind = 'production_a'),
      'Direct Write',
      'Unauthorized',
      'PRODUCTION',
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    );
  $$,
  '42501',
  'permission denied for table crew_members',
  'direct crew inserts are denied'
);

-- 48
select extensions.throws_ok(
  $$
    update public.tasks
    set title = 'Unauthorized direct update'
    where id = (select id from phase2_context where kind = 'assigned_task');
  $$,
  '42501',
  'permission denied for table tasks',
  'direct task updates are denied'
);

-- 49
select extensions.throws_ok(
  $$
    delete from public.tasks
    where id = (select id from phase2_context where kind = 'assigned_task');
  $$,
  '42501',
  'permission denied for table tasks',
  'direct task deletes are denied'
);

-- 50
select extensions.throws_ok(
  $$
    select public.create_task(
      (select id from phase2_context where kind = 'production_a'),
      task_category_id => (select id from phase2_context where kind = 'default_category'),
      task_title => 'Unauthorized task'
    );
  $$,
  '42501',
  'You do not have permission to manage tasks.',
  'crew members cannot use the broad task management capability'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}',
  true
);

-- 51
select extensions.throws_ok(
  $$
    select public.create_task(
      (select id from phase2_context where kind = 'production_a'),
      task_category_id => (select id from phase2_context where kind = 'default_category'),
      task_title => 'Outsider task'
    );
  $$,
  '42501',
  'You do not have permission to manage tasks.',
  'a non-member cannot write Phase 2 data'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}',
  true
);

-- 52
select extensions.is(
  (
    select count(*)
    from public.tasks task
    join phase2_context context on context.kind = 'production_a'
      and context.id = task.production_id
  ),
  2::bigint,
  'a director with broad task read sees both production tasks'
);

-- 53
select extensions.lives_ok(
  $$
    select public.create_task(
      (select id from phase2_context where kind = 'production_a'),
      task_category_id => (select id from phase2_context where kind = 'default_category'),
      task_title => 'Director task',
      assignee_crew_ids => '{}',
      task_steps => '[]'::jsonb
    );
  $$,
  'a director can create tasks through the task manage capability'
);

-- 54
select extensions.throws_ok(
  $$
    select public.create_call_sheet(
      (select id from phase2_context where kind = 'production_a'),
      call_sheet_day_label => 'Unauthorized Director Day',
      call_sheet_shooting_date => '2026-12-24',
      call_sheet_crew_call => '06:00'
    );
  $$,
  '42501',
  'You do not have permission to manage call sheets.',
  'a director does not receive the first AD schedule manage capability'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

-- 55
select extensions.throws_ok(
  $$
    select public.create_task(
      (select id from phase2_context where kind = 'production_a'),
      task_category_id => (select id from phase2_context where kind = 'default_category'),
      task_title => 'Cross production task',
      assignee_crew_ids => array[(select id from phase2_context where kind = 'crew_b')]
    );
  $$,
  '23503',
  'Task category or assigned crew member must belong to this production.',
  'cross-production task assignee IDs are rejected'
);

-- 56
select extensions.is(
  (
    select count(*)
    from public.tasks task
    where task.title = 'Cross production task'
  ),
  0::bigint,
  'a failed cross-production task creation leaves no partial parent task'
);

-- 57
select extensions.throws_ok(
  $$
    select public.create_call_sheet(
      (select id from phase2_context where kind = 'production_a'),
      call_sheet_day_label => 'Cross Production Day',
      call_sheet_shooting_date => '2026-12-25',
      call_sheet_crew_call => '06:00',
      call_sheet_scenes => jsonb_build_array(
        jsonb_build_object(
          'scene_id', (select id from phase2_context where kind = 'scene_b'),
          'description', 'Wrong production scene'
        )
      )
    );
  $$,
  '23503',
  'Every linked scene must belong to the target production.',
  'cross-production call sheet scene IDs are rejected'
);

-- 58
select extensions.throws_ok(
  $$
    select public.delete_task_category(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'default_category')
    );
  $$,
  '23503',
  'A task category with tasks cannot be deleted.',
  'a task category referenced by a task cannot be deleted'
);

-- 59
select extensions.throws_ok(
  $$
    select public.delete_crew_member(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'crew_a')
    );
  $$,
  '23503',
  'Crew member cannot be deleted while operational history references it.',
  'a crew member referenced by assignments cannot be deleted'
);

-- 60
select extensions.throws_ok(
  $$
    select public.delete_scene(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'scene')
    );
  $$,
  '23503',
  'Scene cannot be deleted while a call sheet references it.',
  'a scene referenced by a call sheet cannot be deleted'
);

-- 61
select extensions.throws_ok(
  $$
    select public.delete_casting_actor(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'actor')
    );
  $$,
  '23503',
  'Casting actor cannot be deleted while a call sheet references it.',
  'an actor referenced by a call sheet cannot be deleted'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}',
  true
);

-- 62
select extensions.lives_ok(
  $$
    select public.update_crew_availability(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'crew_a'),
      'AVAILABLE'
    );
  $$,
  'a crew member can update availability for their linked crew record'
);

-- 63
select extensions.throws_ok(
  $$
    select public.update_crew_availability(
      (select id from phase2_context where kind = 'production_b'),
      (select id from phase2_context where kind = 'crew_b'),
      'UNAVAILABLE'
    );
  $$,
  '42501',
  'You do not have permission to update crew availability.',
  'a crew member cannot update another production crew record'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

-- 64
select extensions.throws_ok(
  $$
    select public.update_casting_actor_photo(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'actor'),
      new_photo_path => 'wrong-production/photo.jpg',
      new_photo_mime_type => 'image/jpeg',
      new_photo_size_bytes => 1024,
      new_photo_uploaded_at => '2026-12-11T00:00:00Z'
    );
  $$,
  '22023',
  'Casting photo metadata is invalid.',
  'casting photo paths must begin with the production UUID'
);

-- 65
select extensions.lives_ok(
  $$
    select public.update_casting_actor_photo(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'actor'),
      new_photo_path => (
        select (select id from phase2_context where kind = 'production_a')::text
          || '/' || (select id from phase2_context where kind = 'actor')::text
          || '/headshot.jpg'
      ),
      new_photo_mime_type => 'image/jpeg',
      new_photo_size_bytes => 2048,
      new_photo_uploaded_at => '2026-12-11T00:00:00Z'
    );
  $$,
  'valid private casting photo metadata persists'
);

-- 66
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join phase2_context context on context.kind = 'actor'
      and context.id = audit.entity_id
    where audit.action = 'casting_actor.photo_updated'
  ),
  1::bigint,
  'casting photo metadata updates are audited'
);

-- 67
select extensions.lives_ok(
  $$
    select public.delete_casting_actor_photo(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'actor')
    );
  $$,
  'casting photo metadata can be deleted transactionally'
);

-- 68
select extensions.lives_ok(
  $$
    select public.delete_call_sheet(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'assigned_call_sheet')
    );
  $$,
  'a call sheet can be deleted through the audited RPC'
);

-- 69
select extensions.is(
  (
    select count(*)
    from public.call_sheet_scenes child
    join phase2_context context on context.kind = 'assigned_call_sheet'
      and context.id = child.call_sheet_id
  ),
  0::bigint,
  'call sheet child rows cascade when the call sheet is deleted'
);

insert into phase2_context (kind, id)
select
  'custom_category',
  (public.create_task_category(
    (select id from phase2_context where kind = 'production_a'),
    category_name => 'Festival Outreach',
    category_sort_order => 60
  )).id;

-- 70
select extensions.lives_ok(
  $$
    select public.delete_task_category(
      (select id from phase2_context where kind = 'production_a'),
      (select id from phase2_context where kind = 'custom_category')
    );
  $$,
  'an unused custom task category can be deleted'
);

set local role postgres;

-- 71
select extensions.is(
  (
    select bucket.public
    from storage.buckets bucket
    where bucket.id = 'casting-photos'
  ),
  false,
  'the casting photo bucket is private'
);

-- 72
select extensions.is(
  (
    select bucket.file_size_limit
    from storage.buckets bucket
    where bucket.id = 'casting-photos'
  ),
  5242880::bigint,
  'the casting photo bucket limits files to 5 MiB'
);

-- 73
select extensions.is(
  (
    select bucket.allowed_mime_types
    from storage.buckets bucket
    where bucket.id = 'casting-photos'
  ),
  array['image/jpeg', 'image/png', 'image/webp']::text[],
  'the casting photo bucket permits only JPEG, PNG, and WebP'
);

-- 74
select extensions.is(
  (
    select count(*)
    from pg_policies policy
    where policy.schemaname = 'storage'
      and policy.tablename = 'objects'
      and policy.policyname like 'casting_photos_%'
  ),
  4::bigint,
  'casting photo storage has insert, select, update, and delete policies'
);

-- 75
select extensions.is(
  (
    select count(*)
    from pg_policies policy
    where policy.schemaname = 'storage'
      and policy.tablename = 'objects'
      and policy.policyname = 'casting_photos_update_authorized'
      and policy.cmd = 'UPDATE'
  ),
  1::bigint,
  'casting photo storage explicitly authorizes updates for upsert support'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}',
  true
);

-- 76
select extensions.is(
  private.storage_path_production_id(
    (select (select id from phase2_context where kind = 'production_a')::text || '/actor/photo.jpg')
  ),
  (select id from phase2_context where kind = 'production_a'),
  'the storage helper extracts the production UUID from a valid casting photo path'
);

-- 77
select extensions.throws_ok(
  $$
    insert into storage.objects (bucket_id, name, owner)
    values (
      'casting-photos',
      (select (select id from phase2_context where kind = 'production_a')::text || '/actor/unauthorized.jpg'),
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    );
  $$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'storage insert policy rejects a crew member without casting.manage'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

insert into phase2_context (kind, id)
select
  'production_c',
  (public.create_production(
    'Phase Two Production C',
    'phase-two-production-c',
    'Production used to verify cascade deletion.'
  )).id;

insert into phase2_context (kind, id)
select
  'crew_c',
  (public.create_crew_member(
    (select id from phase2_context where kind = 'production_c'),
    crew_name => 'Cora Das',
    crew_role_title => 'Script Supervisor',
    crew_department => 'PRODUCTION'
  )).id;

insert into phase2_context (kind, id)
select
  'task_c',
  (public.create_task(
    (select id from phase2_context where kind = 'production_c'),
    task_category_id => (
      select category.id
      from public.task_categories category
      where category.production_id = (select id from phase2_context where kind = 'production_c')
        and category.name = 'Script & Development'
    ),
    task_title => 'Cascade audit task',
    assignee_crew_ids => array[(select id from phase2_context where kind = 'crew_c')],
    task_steps => jsonb_build_array(jsonb_build_object('label', 'Archive task'))
  )).id;

-- 78
select extensions.lives_ok(
  $$
    select public.delete_production(
      (select id from phase2_context where kind = 'production_c')
    );
  $$,
  'production deletion succeeds despite Phase 2 operational references'
);

set local role postgres;

-- 79
select extensions.is(
  (
    select (
      (select count(*) from public.crew_members where production_id = (select id from phase2_context where kind = 'production_c'))
      + (select count(*) from public.tasks where production_id = (select id from phase2_context where kind = 'production_c'))
      + (select count(*) from public.task_assignees where production_id = (select id from phase2_context where kind = 'production_c'))
      + (select count(*) from public.task_steps where production_id = (select id from phase2_context where kind = 'production_c'))
      + (select count(*) from public.task_categories where production_id = (select id from phase2_context where kind = 'production_c'))
    )
  ),
  0::bigint,
  'production deletion cascades all Phase 2 records'
);

-- 80
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.entity_id = (select id from phase2_context where kind = 'task_c')
      and audit.action = 'task.created'
      and audit.production_id is null
  ),
  1::bigint,
  'Phase 2 audit history survives production deletion'
);

-- 81
select extensions.is(
  (
    select count(*)
    from public.production_events event
    where event.event_type = 'task.created'
      and event.production_id is null
      and event.payload ->> 'title' = 'Cascade audit task'
  ),
  1::bigint,
  'Phase 2 production event history survives production deletion'
);

-- 82
select extensions.is(
  (
    select count(*)
    from public.productions production
    where production.id = (select id from phase2_context where kind = 'production_c')
  ),
  0::bigint,
  'the deleted production row is gone'
);

select * from extensions.finish();
rollback;
