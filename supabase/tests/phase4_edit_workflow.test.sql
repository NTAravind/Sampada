-- Phase 4: Edit workflow (editor cut list) tests
-- Tests the edit_entries table, the cut list RPCs, the capability matrix,
-- the RLS select policy, audit records, and production cleanup.

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(30);

-- Create test users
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
    '40000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    'owner@phase4.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Four Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'editor@phase4.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Four Editor"}'::jsonb,
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'dit@phase4.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Four DIT"}'::jsonb,
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'camera@phase4.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Four Camera"}'::jsonb,
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'outsider@phase4.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Four Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase4_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase4_context to authenticated;

-- Create the production as the owner
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase4_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Four Production',
    'phase-four-production',
    'Primary Phase 4 test production.'
  )).id;

-- Add the editor, the DIT, and a camera department member
set local role postgres;
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  context.id,
  member.user_id,
  member.role,
  '40000000-0000-4000-8000-000000000000'::uuid
from phase4_context context
cross join (
  values
    ('40000000-0000-4000-8000-000000000001'::uuid, 'EDITOR'::public.production_role),
    ('40000000-0000-4000-8000-000000000002'::uuid, 'DIT'::public.production_role),
    ('40000000-0000-4000-8000-000000000003'::uuid, 'CAMERA'::public.production_role)
) as member(user_id, role)
where context.kind = 'production_a';

-- A planning scene and two shots
insert into public.scenes (
  production_id,
  scene_number,
  slugline,
  location,
  sort_order,
  created_by
)
select
  (select id from phase4_context where kind = 'production_a'),
  '1',
  'EXT. PARK - DAY',
  'City Park',
  10,
  '40000000-0000-4000-8000-000000000000'
;

insert into phase4_context (kind, id)
select
  'scene_a',
  (
    select scene.id
    from public.scenes scene
    where scene.production_id = (select id from phase4_context where kind = 'production_a')
      and scene.scene_number = '1'
  );

insert into public.shots (
  production_id,
  scene_id,
  shot_number,
  description,
  created_by
)
select
  (select id from phase4_context where kind = 'production_a'),
  (select id from phase4_context where kind = 'scene_a'),
  'Shot One',
  'Wide of the park.',
  '40000000-0000-4000-8000-000000000000'
;

insert into public.shots (
  production_id,
  scene_id,
  shot_number,
  description,
  created_by
)
select
  (select id from phase4_context where kind = 'production_a'),
  (select id from phase4_context where kind = 'scene_a'),
  'Shot Two',
  'Close-up of the runner.',
  '40000000-0000-4000-8000-000000000000'
;

insert into phase4_context (kind, id)
select
  'shot_one',
  (
    select shot.id
    from public.shots shot
    where shot.production_id = (select id from phase4_context where kind = 'production_a')
      and shot.shot_number = 'Shot One'
  );

insert into phase4_context (kind, id)
select
  'shot_two',
  (
    select shot.id
    from public.shots shot
    where shot.production_id = (select id from phase4_context where kind = 'production_a')
      and shot.shot_number = 'Shot Two'
  );

insert into public.takes (
  production_id,
  shot_id,
  take_number,
  clip_filename,
  created_by
)
select
  (select id from phase4_context where kind = 'production_a'),
  (select id from phase4_context where kind = 'shot_one'),
  1,
  'shot_one_take.mp4',
  '40000000-0000-4000-8000-000000000000'
;

insert into phase4_context (kind, id)
select
  'take_one',
  (
    select take.id
    from public.takes take
    where take.shot_id = (select id from phase4_context where kind = 'shot_one')
  );

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.edit_entry_status'::regtype
  ),
  array[
    'PENDING',
    'SELECTED',
    'REJECTED',
    'ARCHIVED'
  ]::text[],
  'edit_entry_status enum has the four expected values in correct order'
);

-- 02
select extensions.is(
  to_regclass('public.edit_entries')::text,
  'edit_entries',
  'edit_entries table exists with correct name'
);

-- 03
select extensions.is(
  (
    select relrowsecurity
    from pg_class relation
    where relation.oid = 'public.edit_entries'::regclass
  ),
  true,
  'row level security is enabled on edit_entries'
);

-- 04 - The capability matrix grants edit access to the expected roles
select extensions.is(
  private.role_has_capability('EDITOR'::public.production_role, 'edit.read'::text)
  and private.role_has_capability('EDITOR'::public.production_role, 'edit.manage'::text)
  and private.role_has_capability('DIRECTOR'::public.production_role, 'edit.read'::text)
  and private.role_has_capability('DIRECTOR'::public.production_role, 'edit.manage'::text)
  and private.role_has_capability('DIT'::public.production_role, 'edit.read'::text)
  and not private.role_has_capability('DIT'::public.production_role, 'edit.manage'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'edit.read'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'edit.manage'::text)
  and not private.role_has_capability('LINE_PRODUCER'::public.production_role, 'edit.read'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'edit.read'::text),
  true,
  'edit capabilities are granted to editors, directors, and the DIT only'
);

-- 05 - The editor creates a cut list entry
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.create_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select id from phase4_context where kind = 'shot_one'),
      (select id from phase4_context where kind = 'take_one'),
      'SELECTED'::public.edit_entry_status,
      'Hold on the reaction.',
      1,
      'AX',
      'C',
      '00:00:10:00',
      '00:00:22:00',
      null,
      null
    );
  $$,
  'editor with edit.manage creates a cut list entry'
);

-- 06
select extensions.is(
  (
    select entry.status
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  'SELECTED'::public.edit_entry_status,
  'the cut list entry stores the requested editorial status'
);

-- 07
select extensions.is(
  (
    select entry.reel
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  'AX',
  'the cut list entry stores the reel'
);

-- 08 - The entry is linked to the take
select extensions.is(
  (
    select entry.take_id
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  (select id from phase4_context where kind = 'take_one'),
  'the cut list entry stores the selected take'
);

-- 09 - The creation writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'edit_entry.created'
      and audit.production_id = (select id from phase4_context where kind = 'production_a')
      and audit.actor_id = '40000000-0000-4000-8000-000000000001'::uuid
  ),
  1::bigint,
  'cut list creation writes an audit record'
);

-- 10 - The creation writes a production event scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.production_events event
    where event.event_type = 'edit_entry.created'
      and event.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  1::bigint,
  'cut list creation writes a production event'
);

-- 11 - A second entry for the same shot is rejected
select extensions.throws_ok(
  $$
    select public.create_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select id from phase4_context where kind = 'shot_one'),
      null,
      'PENDING'::public.edit_entry_status,
      null,
      0,
      null,
      null,
      null,
      null,
      null,
      null
    );
  $$,
  '23505',
  'This shot already has a cut list entry.',
  'a shot can only have one cut list entry per production'
);

-- 12 - A take from another shot is rejected
select extensions.throws_ok(
  $$
    select public.create_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select id from phase4_context where kind = 'shot_two'),
      (select id from phase4_context where kind = 'take_one'),
      'PENDING'::public.edit_entry_status,
      null,
      0,
      null,
      null,
      null,
      null,
      null,
      null
    );
  $$,
  '23503',
  'The selected take does not belong to this shot.',
  'a cut list entry cannot reference a take from another shot'
);

-- 13 - The DIT can read the cut list but cannot manage it
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.edit_entries entry
    where entry.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  1::bigint,
  'the DIT can read cut list entries through the RLS policy'
);

select extensions.throws_ok(
  $$
    select public.create_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select id from phase4_context where kind = 'shot_two'),
      null,
      'PENDING'::public.edit_entry_status,
      null,
      0,
      null,
      null,
      null,
      null,
      null,
      null
    );
  $$,
  '42501',
  'You do not have permission to manage the cut list.',
  'the DIT cannot manage the cut list without edit.manage'
);

-- 14 - The camera department cannot read the cut list
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.edit_entries entry
    where entry.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  0::bigint,
  'the camera department cannot read cut list entries'
);

-- 15 - An outsider cannot read or manage the cut list
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.edit_entries entry
    where entry.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read cut list entries'
);

select extensions.throws_ok(
  $$
    select public.create_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select id from phase4_context where kind = 'shot_two'),
      null,
      'PENDING'::public.edit_entry_status,
      null,
      0,
      null,
      null,
      null,
      null,
      null,
      null
    );
  $$,
  '42501',
  'You do not have permission to manage the cut list.',
  'an outsider cannot manage the cut list'
);

-- 16 - The editor updates the entry; omitted values are kept and null clears a column
select set_config(
  'request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select entry.id from public.edit_entries entry
        where entry.shot_id = (select id from phase4_context where kind = 'shot_one')),
      (select id from phase4_context where kind = 'shot_one'),
      (select id from phase4_context where kind = 'take_one'),
      'REJECTED'::public.edit_entry_status,
      'Trim the head of the shot.',
      2,
      null,
      'C',
      '00:00:10:00',
      '00:00:22:00',
      null,
      null
    );
  $$,
  'editor updates the cut list entry'
);

-- 17
select extensions.is(
  (
    select entry.status
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  'REJECTED'::public.edit_entry_status,
  'the update writes the new editorial status'
);

-- 18
select extensions.is(
  (
    select entry.reel
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  null,
  'an explicit null clears the reel column'
);

-- 19
select extensions.is(
  (
    select entry.notes
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  'Trim the head of the shot.',
  'the update writes the new notes'
);

-- 20
select extensions.is(
  (
    select entry.sort_order
    from public.edit_entries entry
    where entry.shot_id = (select id from phase4_context where kind = 'shot_one')
  ),
  2,
  'the update writes the new sort order'
);

-- 21 - The update writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'edit_entry.updated'
      and audit.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  1::bigint,
  'cut list updates write an audit record'
);

-- 22 - An update for a missing entry reports that nothing was found
select extensions.throws_ok(
  $$
    select public.update_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      '00000000-0000-4000-8000-000000000000'::uuid,
      (select id from phase4_context where kind = 'shot_one'),
      null,
      'PENDING'::public.edit_entry_status,
      null,
      0,
      null,
      null,
      null,
      null,
      null,
      null
    );
  $$,
  'P0002',
  'Cut list entry was not found.',
  'updating a missing cut list entry reports not found'
);

-- 23 - The editor deletes the entry
select extensions.lives_ok(
  $$
    select public.delete_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      (select entry.id from public.edit_entries entry
        where entry.shot_id = (select id from phase4_context where kind = 'shot_one'))
    );
  $$,
  'editor deletes the cut list entry'
);

-- 24
select extensions.is(
  (
    select count(*)
    from public.edit_entries entry
    where entry.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  0::bigint,
  'the deleted cut list entry is gone'
);

-- 25 - The delete writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'edit_entry.deleted'
      and audit.production_id = (select id from phase4_context where kind = 'production_a')
  ),
  1::bigint,
  'cut list deletions write an audit record'
);

-- 26 - Deleting a missing entry reports that nothing was found
select extensions.throws_ok(
  $$
    select public.delete_edit_entry(
      (select id from phase4_context where kind = 'production_a'),
      '00000000-0000-4000-8000-000000000000'::uuid
    );
  $$,
  'P0002',
  'Cut list entry was not found.',
  'deleting a missing cut list entry reports not found'
);

-- 27 - edit_entries is in the realtime publication
select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and tablename = 'edit_entries'
  ),
  1::bigint,
  'edit_entries is in the realtime publication'
);

-- 28 - The cut list functions are executable by `authenticated`.
-- The public wrappers are `security invoker`, so they run as the caller and
-- call the private implementations directly; a missing grant shows up as
-- "permission denied for function" in the API integration suite.
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_edit_entry(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.delete_edit_entry(uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'cut list RPCs grant EXECUTE to authenticated'
);

select * from extensions.finish();
rollback;
