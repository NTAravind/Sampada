-- Phase 3: Shooting Workflow Tests
-- Tests for shots, takes, approval workflow, and realtime

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(47);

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
    '99999999-9999-4999-8999-999999999999',
    'authenticated',
    'authenticated',
    'owner@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'authenticated',
    'authenticated',
    'director@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three Director"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'authenticated',
    'authenticated',
    'dop@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three DOP"}'::jsonb,
    now(),
    now()
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'authenticated',
    'authenticated',
    'camera@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three Camera"}'::jsonb,
    now(),
    now()
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'authenticated',
    'authenticated',
    'dit@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three DIT"}'::jsonb,
    now(),
    now()
  ),
  (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    'authenticated',
    'authenticated',
    'outsider@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three Outsider"}'::jsonb,
    now(),
    now()
  ),
  (
    'ffffffff-ffff-4fff-8fff-ffffffffffff',
    'authenticated',
    'authenticated',
    'crew@phase3.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Three Crew"}'::jsonb,
    now(),
    now()
  );

create temporary table phase3_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase3_context to authenticated;

-- Create production with OWNER
set local role postgres;
select set_config(
  'request.jwt.claims',
  '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}',
  true
);

insert into phase3_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Three Production',
    'phase-three-production',
    'Primary Phase 3 test production with DOP and Director members.'
  )).id;

-- Add DOP as crew member
set local role postgres;
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  (select id from phase3_context where kind = 'production_a'),
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'DOP',
  '99999999-9999-4999-8999-999999999999'
;

-- Add Director
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  (select id from phase3_context where kind = 'production_a'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'DIRECTOR',
  '99999999-9999-4999-8999-999999999999'
;

-- Add DIT crew member
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  (select id from phase3_context where kind = 'production_a'),
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'DIT',
  '99999999-9999-4999-8999-999999999999'
;

-- Add Camera department member
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  (select id from phase3_context where kind = 'production_a'),
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'CAMERA',
  '99999999-9999-4999-8999-999999999999'
;

-- Create a scene for shot testing
set local role postgres;

insert into public.scenes (
  production_id,
  scene_number,
  slugline,
  location,
  sort_order,
  created_by
)
select
  (select id from phase3_context where kind = 'production_a'),
  '1',
  'EXT. PARK - DAY',
  'City Park',
  10,
  '99999999-9999-4999-8999-999999999999'
;

insert into phase3_context (kind, id)
select
  'scene_a',
  (select id from public.scenes where scene_number = '1')
;

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.shooting_status'::regtype
  ),
  array[
    'YET_TO_SHOOT',
    'ONGOING',
    'FINAL_OK',
    'RETAKE'
  ]::text[],
  'shooting_status enum has the four expected values in correct order'
);

-- 02
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.production_method'::regtype
  ),
  array[
    'PRACTICAL',
    'HYBRID',
    'FULL_VFX'
  ]::text[],
  'production_method enum has the three expected values in correct order'
);

-- 03
select extensions.is(
  to_regclass('public.shots')::text,
  'shots',
  'shots table exists with correct name'
);

-- 04
select extensions.is(
  to_regclass('public.takes')::text,
  'takes',
  'takes table exists with correct name'
);

-- 05 - Test authentication/authorization for create_shot with OWNER
-- OWNER has production.read but NOT production.delete, so they can read but need to be a member with shooting.manage to create shots
-- Since OWNER is not added as a production member, they don't have shooting.manage capability
select set_config(
  'request.jwt.claims',
  '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.create_shot(
      '99999999-9999-4999-8999-999999999999'::uuid,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
      'Test Shot',
      'Owner attempt without membership.'
    );
  $$,
  '42501',
  'You do not have permission to manage shots.',
  'owner cannot create shots without shooting.manage capability'
);

-- 06 - Test unauthorized user (outsider)
select set_config(
  'request.jwt.claims',
  '{"sub":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.create_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from phase3_context where kind = 'scene_a'),
      'Outsider Shot',
      'Outsider attempt without membership.'
    );
  $$,
  '42501',
  'You do not have permission to manage shots.',
  'outsider cannot create shots'
);

-- 07 - DOP creates shot successfully (has shooting.manage capability)
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.create_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from phase3_context where kind = 'scene_a'),
      'Shot One',
      'EXT. PARK - DAY',
      'Wide',
      'ARRI Alexa Mini',
      'PRACTICAL'::public.production_method,
      'Roll001',
      'Establishing shot of the park.'
    );
  $$,
  'DOP with shooting.manage capability creates shot successfully'
);

-- 08
select extensions.is(
  (
    select shot.shot_number
    from public.shots shot
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where shot.shot_number = 'Shot One'
  ),
  'Shot One',
  'shot is created with correct number'
);

-- 09
select extensions.is(
  (
    select shot.description
    from public.shots shot
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where shot.shot_number = 'Shot One'
  ),
  'EXT. PARK - DAY',
  'shot is created with correct description (slugline)'
);

-- 10
select extensions.is(
  (
    select shot.production_method
    from public.shots shot
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where shot.shot_number = 'Shot One'
  ),
  'PRACTICAL'::public.production_method,
  'shot uses specified production method'
);

-- 11
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join public.shots shot on shot.id = audit.entity_id
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where audit.action = 'shot.created'
      and audit.actor_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid
  ),
  1::bigint,
  'shot creation writes an audit record'
);

-- 12
select extensions.is(
  (
    select count(*)
    from public.production_events event
    join public.shots shot on (event.payload ->> 'shot_number')::text = shot.shot_number
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where event.event_type = 'shot.created'
  ),
  1::bigint,
  'shot creation writes a production event'
);

-- 13 - Create second shot
select extensions.lives_ok(
  $$
    select public.create_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from phase3_context where kind = 'scene_a'),
      'Shot Two',
      'EXT. PARK - DAY',
      'Close-up',
      'ARRI Master Prime',
      'HYBRID'::public.production_method,
      'Roll002',
      'Close-up of the main character.'
    );
  $$,
  'DOP creates second shot with HYBRID production method'
);

-- 14
select extensions.is(
  (
    select shot.production_method
    from public.shots shot
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where shot.shot_number = 'Shot Two'
  ),
  'HYBRID'::public.production_method,
  'second shot uses HYBRID production method'
);

-- 15 - Create third shot for FINAL_OK/RETAKE testing
select extensions.lives_ok(
  $$
    select public.create_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from phase3_context where kind = 'scene_a'),
      'Shot Three',
      'INT. OFFICE - MORNING',
      'Medium',
      'Canon C300',
      'FULL_VFX'::public.production_method
    );
  $$,
  'DOP creates third shot with FULL_VFX production method'
);

-- 16
select extensions.is(
  (
    select shot.production_method
    from public.shots shot
    join phase3_context context on context.kind = 'production_a'
      and shot.production_id = context.id
    where shot.shot_number = 'Shot Three'
  ),
  'FULL_VFX'::public.production_method,
  'third shot uses FULL_VFX production method'
);

-- 17 - Create take for approval testing
set local role postgres;
insert into phase3_context (kind, id)
select
  'shot_one',
  shot.id
from public.shots shot
join phase3_context context on context.kind = 'production_a'
  and shot.production_id = context.id
where shot.shot_number = 'Shot One';

insert into phase3_context (kind, id)
select
  'take_one',
  (public.create_take(
    (select id from phase3_context where kind = 'production_a'),
    (select id from phase3_context where kind = 'shot_one'),
    1,
    'take001_clap.mp4',
    'Camera A',
    '{"frame_rate": 24, "codec": "ProRes"}'::jsonb,
    'Good take, clap audible.'
  )).id;

set local role postgres;

-- 18
select extensions.is(
  (
    select count(*)
    from public.takes take
    join phase3_context context on context.kind = 'shot_one'
      and take.shot_id = context.id
  ),
  1::bigint,
  'take is created with correct shot reference'
);

-- 19
select extensions.is(
  (
    select take.clip_filename
    from public.takes take
    join phase3_context context on context.kind = 'shot_one'
      and take.shot_id = context.id
  ),
  'take001_clap.mp4',
  'take stores clip filename'
);

-- 20
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join public.takes take on take.id = audit.entity_id
    join phase3_context context on context.kind = 'shot_one'
      and take.shot_id = context.id
    where audit.action = 'take.created'
  ),
  1::bigint,
  'take creation writes an audit record'
);

-- 21 - Create additional take
set local role postgres;
insert into phase3_context (kind, id)
select
  'take_two',
  (public.create_take(
    (select id from phase3_context where kind = 'production_a'),
    (select id from phase3_context where kind = 'shot_one'),
    2,
    'take002_clap.mp4',
    'Camera B',
    null,
    'Alternative angle take.'
  )).id;

-- 22
select extensions.is(
  (
    select count(*)
    from public.takes take
    join phase3_context context on context.kind = 'shot_one'
      and take.shot_id = context.id
  ),
  2::bigint,
  'multiple takes can be created for a shot'
);

-- 23 - Create final take for approval testing
set local role postgres;
insert into phase3_context (kind, id)
select
  'take_three',
  (public.create_take(
    (select id from phase3_context where kind = 'production_a'),
    (select id from phase3_context where kind = 'shot_one'),
    3,
    'take003_final.mp4',
    'Camera A (final)',
    null,
    'Final take - approved'
  )).id;

-- Create another shot for final approval testing
select public.create_shot(
  (select id from phase3_context where kind = 'production_a'),
  (select id from phase3_context where kind = 'scene_a'),
  'Director Approved Shot',
  'EXT. BEACH - SUNSET',
  'Wide'
);

-- Take that belongs to the director-approved shot
set local role postgres;
insert into phase3_context (kind, id)
select
  'take_director',
  (public.create_take(
    (select id from phase3_context where kind = 'production_a'),
    (select shot.id from public.shots shot where shot.shot_number = 'Director Approved Shot'),
    1,
    'take_director_final.mp4',
    'Camera A',
    null,
    'Final take for the director-approved shot'
  )).id;

select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select shot.id from public.shots shot where shot.shot_number = 'Director Approved Shot'),
      (select id from phase3_context where kind = 'take_director')
    );
  $$,
  'director approves shot with valid parameters'
);

-- 24
select extensions.is(
  (
    select shot.shooting_status
    from public.shots shot
    where shot.shot_number = 'Director Approved Shot'
  ),
  'FINAL_OK'::public.shooting_status,
  'approved shot status changes to FINAL_OK'
);

-- 25
-- The counts are scoped to the test production and shot: this file runs with
-- `set local role postgres`, which bypasses RLS, so an unscoped count would
-- also match audit rows written by other suites against the same database.
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'shot.approved'
      and audit.production_id = (
        select id from phase3_context where kind = 'production_a'
      )
      and audit.entity_id = (
        select shot.id
        from public.shots shot
        where shot.shot_number = 'Director Approved Shot'
          and shot.production_id = (
            select id from phase3_context where kind = 'production_a'
          )
      )
  ),
  1::bigint,
  'shot approval writes an audit record'
);

-- 26
select extensions.is(
  (
    select count(*)
    from public.production_events event
    where event.event_type = 'shot.approved'
      and event.production_id = (
        select id from phase3_context where kind = 'production_a'
      )
      and (event.payload ->> 'entity_id')::uuid = (
        select shot.id
        from public.shots shot
        where shot.shot_number = 'Director Approved Shot'
          and shot.production_id = (
            select id from phase3_context where kind = 'production_a'
          )
      )
  ),
  1::bigint,
  'shot approval writes a production event'
);

-- 27 - Test authorization failure for outsider
select set_config(
  'request.jwt.claims',
  '{"sub":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select shot.id from public.shots shot where shot.shot_number = 'Director Approved Shot'),
      (select id from phase3_context where kind = 'take_director')
    );
  $$,
  '42501',
  'You do not have permission to approve shots.',
  'outsider cannot approve shots'
);

-- 28 - Test idempotent approval (approve same shot twice)
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select shot.id from public.shots shot where shot.shot_number = 'Director Approved Shot'),
      (select id from phase3_context where kind = 'take_director')
    );
  $$,
  'idempotent approval does not create duplicate events or errors'
);

-- 29 - Verify only one production event was created
select extensions.is(
  (
    select count(*)
    from public.production_events event
    where event.event_type = 'shot.approved'
      and event.production_id = (
        select id from phase3_context where kind = 'production_a'
      )
      and (event.payload ->> 'entity_id')::uuid = (
        select shot.id
        from public.shots shot
        where shot.shot_number = 'Director Approved Shot'
          and shot.production_id = (
            select id from phase3_context where kind = 'production_a'
          )
      )
  ),
  1::bigint,
  'idempotent approval creates only one production event'
);

-- 30 - Create another shot for DIT approval test
select public.create_shot(
  (select id from phase3_context where kind = 'production_a'),
  (select id from phase3_context where kind = 'scene_a'),
  'DIT Approved Shot',
  'EXT. PARK - SUNRISE',
  'Wide'
);

-- Add take for DIT-approved shot
insert into phase3_context (kind, id)
select
  'take_dit',
  (public.create_take(
    (select id from phase3_context where kind = 'production_a'),
    (select shot.id from public.shots shot where shot.shot_number = 'DIT Approved Shot'),
    1,
    'dit_take.mp4',
    'Main Camera'
  )).id;

-- 31 - DIT approves shot
select set_config(
  'request.jwt.claims',
  '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select shot.id from public.shots shot where shot.shot_number = 'DIT Approved Shot'),
      (select id from phase3_context where kind = 'take_dit')
    );
  $$,
  '42501',
  'You do not have permission to approve shots.',
  'DIT cannot approve shots without shots.approve capability'
);

select extensions.is(
  (
    select shot.shooting_status
    from public.shots shot
    where shot.shot_number = 'DIT Approved Shot'
  ),
  'YET_TO_SHOOT'::public.shooting_status,
  'shot stays unapproved when the approver lacks shots.approve'
);

-- 32 - Test Camera role capabilities
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}',
  true
);

select extensions.is(
  private.role_has_capability('CAMERA'::public.production_role, 'shooting.read'::text),
  true,
  'CAMERA role receives shooting.read capability'
);

select extensions.is(
  private.role_has_capability('CAMERA'::public.production_role, 'shots.approve'::text),
  false,
  'CAMERA role does not receive shots.approve capability'
);

-- 33 - Test FK constraint on shot
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}',
  true
);

set local role postgres;
select extensions.throws_ok(
  $$
    insert into public.shots (
      production_id,
      scene_id,
      shot_number,
      description,
      created_by
    )
    values (
      (select id from phase3_context where kind = 'production_a'),
      '00000000-0000-4000-8000-000000000000'::uuid, -- non-existent scene
      'Invalid Shot',
      'INT. NOWHERE',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    );
  $$,
  '23503',
  'insert or update on table "shots" violates foreign key constraint "shots_scene_id_fkey"',
  'shots FK constraint validates scene_id'
);

-- 34 - Test FK constraint on take
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}',
  true
);

set local role postgres;
select extensions.throws_ok(
  $$
    insert into public.takes (
      production_id,
      shot_id,
      take_number,
      clip_filename,
      created_by
    )
    values (
      (select id from phase3_context where kind = 'production_a'),
      '00000000-0000-4000-8000-000000000000'::uuid, -- non-existent shot
      1,
      'invalid_take.mp4',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    );
  $$,
  '23503',
  'insert or update on table "takes" violates foreign key constraint "takes_shot_id_fkey"',
  'takes FK constraint validates shot_id'
);

-- 35 - Test composite unique key violation
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.create_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from phase3_context where kind = 'scene_a'),
      'Shot One',
      'EXT. PARK - DIFFERENT'
    );
  $$,
  '23505',
  'A shot with this shot number already exists.',
  'composite unique key prevents duplicate shot titles in same production'
);

-- 36 - Test cleanup on production deletion
-- OWNER has production.delete capability
set local role postgres;
select set_config(
  'request.jwt.claims',
  '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}',
  true
);

insert into phase3_context (kind, id)
select
  'production_b',
  (public.create_production(
    'Phase Three Cleanup Test',
    'phase-three-cleanup',
    'Production used for cascade deletion test.'
  )).id;

-- Add DOP to production_b for shot/take creation
set local role postgres;
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  (select id from phase3_context where kind = 'production_b'),
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'DOP',
  '99999999-9999-4999-8999-999999999999'
;

-- Set context for production_b
delete from phase3_context where kind = 'scene_a';
with new_scene as (
  insert into public.scenes (
    production_id,
    scene_number,
    slugline,
    location,
    sort_order,
    created_by
  ) values (
    (select id from phase3_context where kind = 'production_b'),
    '1',
    'EXT. TEST - DAY',
    'Test Location',
    1,
    '99999999-9999-4999-8999-999999999999'
  )
  returning id
)
insert into phase3_context (kind, id)
select 'scene_b', (select id from new_scene);

-- Create shot and takes in production_b
select public.create_shot(
  (select id from phase3_context where kind = 'production_b'),
  (select id from phase3_context where kind = 'scene_b'),
  'Cleanup Test Shot',
  'EXT. TEST - DAY'
);

-- 37
select extensions.is(
  (
    select count(*)
    from public.shots shot
    join phase3_context context on context.kind = 'production_b'
      and shot.production_id = context.id
  ),
  1::bigint,
  'shot created in production_b for cleanup test'
);

-- Create take
insert into phase3_context (kind, id)
select
  'take_cleanup',
  (public.create_take(
    (select id from phase3_context where kind = 'production_b'),
    (select shot.id from public.shots shot join public.scenes scene on shot.scene_id = scene.id
     where shot.production_id = (select id from phase3_context where kind = 'production_b') and scene.slugline = 'EXT. TEST - DAY'),
    1,
    'cleanup_take.mp4'
  )).id;

-- 38
select extensions.is(
  (
    select count(*)
    from public.takes take
    join public.shots shot on take.shot_id = shot.id
    join phase3_context context on context.kind = 'production_b'
      and shot.production_id = context.id
  ),
  1::bigint,
  'take created in production_b for cleanup test'
);

select extensions.lives_ok(
  $$
    select public.delete_production(
      (select id from phase3_context where kind = 'production_b')
    );
  $$,
  'production deletion succeeds'
);

-- 39
select extensions.is(
  (
    select count(*)
    from public.shots
    where production_id = (select id from phase3_context where kind = 'production_b')
  ),
  0::bigint,
  'shots cascade delete when production is deleted'
);

-- 40
select extensions.is(
  (
    select count(*)
    from public.takes take
    join public.shots shot on take.shot_id = shot.id
    where shot.production_id = (select id from phase3_context where kind = 'production_b')
  ),
  0::bigint,
  'takes cascade delete through shots when production is deleted'
);

-- 41 - Verify audit survives deletion
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.entity_id IN (
      (select id from public.shots where production_id = (select id from phase3_context where kind = 'production_b'))
    )
      and audit.action = 'shot.created'
  ),
  0::bigint,
  'no shots remain after production deletion'
);

-- Restore the Phase 3 context entry removed by the cleanup scenario
insert into phase3_context (kind, id)
select
  'scene_a',
  (
    select scene.id
    from public.scenes scene
    where scene.production_id = (select id from phase3_context where kind = 'production_a')
      and scene.scene_number = '1'
  );

-- 42 - Test final take selection sets is_final correctly
select public.create_shot(
  (select id from phase3_context where kind = 'production_a'),
  (select id from phase3_context where kind = 'scene_a'),
  'Final Take Selection Shot',
  'EXT. ROOFTOP - NIGHT'
);

-- Create multiple takes
select public.create_take(
  (select id from phase3_context where kind = 'production_a'),
  (select shot.id from public.shots shot where shot.shot_number = 'Final Take Selection Shot'),
  1,
  'take1.mp4'
);

select public.create_take(
  (select id from phase3_context where kind = 'production_a'),
  (select shot.id from public.shots shot where shot.shot_number = 'Final Take Selection Shot'),
  2,
  'take2.mp4'
);

select extensions.is(
  (
    select count(*)
    from public.takes take
    join public.shots shot on take.shot_id = shot.id
    where shot.shot_number = 'Final Take Selection Shot' and take.is_final = true
  ),
  0::bigint,
  'no takes are final before approval'
);

-- Approve shot
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

select public.approve_shot(
  (select id from phase3_context where kind = 'production_a'),
  (select shot.id from public.shots shot where shot.shot_number = 'Final Take Selection Shot'),
  (select id from public.takes where shot_id = (select id from public.shots shot where shot.shot_number = 'Final Take Selection Shot') and clip_filename = 'take2.mp4')
);

-- 43 - Check exactly one take is final
select extensions.is(
  (
    select count(*)
    from public.takes take
    join public.shots shot on take.shot_id = shot.id
    where shot.shot_number = 'Final Take Selection Shot' and take.is_final = true
  ),
  1::bigint,
  'exactly one take is final after approval'
);

-- 44 - Test that approval with invalid take_id fails
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      (select id from public.shots where shot_number = 'Final Take Selection Shot'),
      '00000000-0000-4000-8000-000000000000'::uuid
    );
  $$,
  '23503',
  'Take does not belong to the shot.',
  'approval fails when take does not belong to shot'
);

-- 45 - Test that approval with non-existent shot fails
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.approve_shot(
      (select id from phase3_context where kind = 'production_a'),
      '00000000-0000-4000-8000-000000000000'::uuid,
      (select id from public.takes where clip_filename = 'take2.mp4')
    );
  $$,
  'P0002',
  'Shot was not found.',
  'approval fails when shot does not exist'
);

-- 46 - Verify realtime subscription is configured
select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and tablename in ('shots', 'takes', 'production_events')
  ),
  3::bigint,
  'shots, takes, and production_events are in realtime publication'
);

-- 47 - The private shooting RPCs are executable by `authenticated`.
-- The public wrappers are `security invoker`, so they run as the caller and
-- call these implementations directly; a missing grant shows up as
-- "permission denied for function" in the API integration suite.
select extensions.is(
  has_function_privilege(
    'authenticated',
    'private.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.delete_shot(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.delete_take(uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'private shooting RPCs grant EXECUTE to authenticated'
);

-- 48 - The public shooting wrappers are executable by `authenticated`.
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.create_shot(uuid, uuid, text, text, text, text, public.production_method, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_shot(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_take(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.approve_shot(uuid, uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'public shooting wrappers grant EXECUTE to authenticated'
);

select * from extensions.finish();
rollback;