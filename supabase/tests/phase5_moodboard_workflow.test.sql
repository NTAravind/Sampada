-- Phase 5B: Moodboard canvas (boards, cards, persisted layout)
-- Tests the moodboards / moodboard_cards tables, the moodboard RPCs, the
-- capability matrix, the RLS policies, the private image bucket, the grid
-- snapping, the optimistic-concurrency token, the audit records, and the
-- production cleanup path.

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(52);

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
    '52000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    'owner@phase5b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five B Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '52000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'director@phase5b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five B Director"}'::jsonb,
    now(),
    now()
  ),
  (
    '52000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'crew@phase5b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five B Crew"}'::jsonb,
    now(),
    now()
  ),
  (
    '52000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'outsider@phase5b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five B Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase5b_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase5b_context to authenticated;

-- Create the production as the owner
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase5b_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Five B Production',
    'phase-five-b-production',
    'Primary Phase 5B test production.'
  )).id;

-- Add the director, the crew member, and a second production for the outsider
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
  '52000000-0000-4000-8000-000000000000'::uuid
from phase5b_context context
cross join (
  values
    ('52000000-0000-4000-8000-000000000001'::uuid, 'DIRECTOR'::public.production_role),
    ('52000000-0000-4000-8000-000000000002'::uuid, 'CREW_MEMBER'::public.production_role)
  ) as member(user_id, role)
where context.kind = 'production_a';

insert into phase5b_context (kind, id)
select
  'production_b',
  (public.create_production(
    'Phase Five B Other Production',
    'phase-five-b-other-production',
    'A second production for the cross-production checks.'
  )).id;

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.moodboard_card_type'::regtype
  ),
  array['IMAGE', 'TEXT', 'COLOUR_SWATCH']::text[],
  'moodboard_card_type enum has the three expected values in correct order'
);

-- 02
select extensions.is(
  to_regclass('public.moodboards')::text,
  'moodboards',
  'moodboards table exists with correct name'
);

-- 03
select extensions.is(
  to_regclass('public.moodboard_cards')::text,
  'moodboard_cards',
  'moodboard_cards table exists with correct name'
);

-- 04
select extensions.is(
  (
    select count(*)
    from pg_class relation
    where relation.oid in (
      'public.moodboards'::regclass,
      'public.moodboard_cards'::regclass
    )
      and relation.relrowsecurity
  ),
  2::bigint,
  'row level security is enabled on both moodboard tables'
);

-- 05 - The capability matrix grants moodboard access to the expected roles
select extensions.is(
  private.role_has_capability('OWNER'::public.production_role, 'moodboards.read'::text)
  and private.role_has_capability('OWNER'::public.production_role, 'moodboards.manage'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'moodboards.read'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'moodboards.manage'::text)
  and private.role_has_capability('DIRECTOR'::public.production_role, 'moodboards.read'::text)
  and private.role_has_capability('DIRECTOR'::public.production_role, 'moodboards.manage'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'moodboards.read'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'moodboards.manage'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'moodboards.read'::text)
  and not private.role_has_capability('EDITOR'::public.production_role, 'moodboards.read'::text)
  and not private.role_has_capability('DOP'::public.production_role, 'moodboards.read'::text),
  true,
  'moodboard capabilities are granted to the owner, producer, and director only'
);

-- 06 - The public wrappers are security invoker
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and not procedure.prosecdef
      and procedure.proname = any(array[
        'create_moodboard', 'update_moodboard', 'delete_moodboard',
        'create_moodboard_card', 'update_moodboard_card', 'move_moodboard_card',
        'attach_moodboard_card_image', 'delete_moodboard_card'
      ])
  ),
  8::bigint,
  'all public moodboard wrappers are security invoker functions'
);

-- 07 - The private implementations are security definer with an empty search path
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'private'
      and procedure.prosecdef
      and procedure.proconfig @> array['search_path=""']
      and procedure.proname = any(array[
        'create_moodboard', 'update_moodboard', 'delete_moodboard',
        'create_moodboard_card', 'update_moodboard_card', 'move_moodboard_card',
        'attach_moodboard_card_image', 'delete_moodboard_card'
      ])
  ),
  8::bigint,
  'all private moodboard implementations are security definer with an empty search path'
);

-- 08 - The owner creates a moodboard
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase5b_context (kind, id)
select
  'moodboard_a',
  (public.create_moodboard(
    (select id from phase5b_context where kind = 'production_a'),
    'Night palette',
    'The blue hour.'
  )).id;

-- 09
select extensions.is(
  (
    select board.title
    from public.moodboards board
    where board.id = (select id from phase5b_context where kind = 'moodboard_a')
  ),
  'Night palette',
  'the moodboard stores the trimmed title'
);

-- 10
select extensions.is(
  (
    select board.description
    from public.moodboards board
    where board.id = (select id from phase5b_context where kind = 'moodboard_a')
  ),
  'The blue hour.',
  'the moodboard stores the description'
);

-- 11 - The moodboard is scoped to the production
select extensions.is(
  (
    select board.production_id
    from public.moodboards board
    where board.id = (select id from phase5b_context where kind = 'moodboard_a')
  ),
  (select id from phase5b_context where kind = 'production_a'),
  'the moodboard carries the production it belongs to'
);

-- 12 - The creation writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'moodboard.created'
      and audit.production_id = (select id from phase5b_context where kind = 'production_a')
  ),
  1::bigint,
  'creating a moodboard writes an audit record'
);

-- 13 - Direct writes to the moodboard tables are denied
select extensions.throws_ok(
  $$
    insert into public.moodboards (production_id, title, created_by)
    values (
      (select id from phase5b_context where kind = 'production_a'),
      'Sneaky',
      '52000000-0000-4000-8000-000000000000'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a moodboard row directly'
);

select extensions.throws_ok(
  $$
    insert into public.moodboard_cards (
      production_id,
      moodboard_id,
      card_type,
      content,
      created_by
    )
    values (
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'TEXT'::public.moodboard_card_type,
      'Sneaky',
      '52000000-0000-4000-8000-000000000000'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a moodboard card row directly'
);

-- 14 - The owner creates a text card
insert into phase5b_context (kind, id)
select
  'card_text',
  (
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'TEXT'::public.moodboard_card_type,
      13,
      21,
      240,
      180,
      1,
      'Dawn over the ghat',
      null
    )
  ).id;

-- 15
select extensions.is(
  (
    select card.content
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  'Dawn over the ghat',
  'the text card stores its text'
);

-- 16 - The server snaps the position to the shared grid
select extensions.is(
  (
    select card.position_x
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  16::numeric,
  'the card position is snapped to the eight-unit grid'
);

-- 17
select extensions.is(
  (
    select card.position_y
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  24::numeric,
  'the card position is snapped on both axes'
);

-- 18 - A text card requires text
select extensions.throws_ok(
  $$
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'TEXT'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      0,
      '   ',
      null
    );
  $$,
  '23514',
  'A text card requires text.',
  'a text card without text is rejected'
);
-- 19 - A colour swatch requires a colour
select extensions.throws_ok(
  $$
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'COLOUR_SWATCH'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      0,
      null,
      null
    );
  $$,
  '23514',
  'A colour swatch card requires a colour.',
  'a colour swatch card without a colour is rejected'
);

-- 20 - A malformed colour is rejected
select extensions.throws_ok(
  $$
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'COLOUR_SWATCH'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      0,
      null,
      'not-a-colour'
    );
  $$,
  '23514',
  null,
  'a malformed colour value is rejected by the check constraint'
);

-- 21 - A card cannot be attached to a board of another production
set local role postgres;
insert into public.moodboards (production_id, title, created_by)
select
  (select id from phase5b_context where kind = 'production_b'),
  'Other production board',
  '52000000-0000-4000-8000-000000000000';

insert into phase5b_context (kind, id)
select
  'moodboard_b',
  (
    select board.id
    from public.moodboards board
    where board.title = 'Other production board'
  );
set local role authenticated;

select extensions.throws_ok(
  $$
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_b'),
      'TEXT'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      0,
      'Cross production',
      null
    );
  $$,
  'P0002',
  'The moodboard was not found.',
  'a card cannot reference a board of another production'
);

-- 21b - The card creation of the same production still works
select extensions.lives_ok(
  $$
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'TEXT'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      0,
      'Same production',
      null
    );
  $$,
  'a card of the same production is created'
);

-- 22 - The owner creates a colour swatch card
insert into phase5b_context (kind, id)
select
  'card_swatch',
  (
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'COLOUR_SWATCH'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      2,
      null,
      '#191919'
    )
  ).id;

-- 23
select extensions.is(
  (
    select card.colour_value
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_swatch')
  ),
  '#191919',
  'the colour swatch card stores its colour'
);

-- 24 - The owner creates an image card
insert into phase5b_context (kind, id)
select
  'card_image',
  (
    select public.create_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'IMAGE'::public.moodboard_card_type,
      0,
      0,
      240,
      180,
      3,
      null,
      null
    )
  ).id;

-- 25 - The card creation writes an audit record
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'moodboard_card.created'
      and audit.production_id = (select id from phase5b_context where kind = 'production_a')
  ),
  4::bigint,
  'every card creation writes an audit record'
);

-- 26 - The owner attaches an image to the image card
select extensions.lives_ok(
  $$
    select public.attach_moodboard_card_image(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_image'),
      '52000000-0000-4000-8000-000000000000/board/card/image.png',
      'image.png',
      'image/png',
      2048
    );
  $$,
  'the owner attaches an image to an image card'
);

-- 27
select extensions.is(
  (
    select card.image_filename
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_image')
  ),
  'image.png',
  'the image card stores the image filename'
);

-- 28 - A text card cannot carry an image
select extensions.throws_ok(
  $$
    select public.attach_moodboard_card_image(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_text'),
      '52000000-0000-4000-8000-000000000000/board/card/text.png',
      'text.png',
      'image/png',
      2048
    );
  $$,
  '23514',
  'Only image cards can carry an image.',
  'a text card cannot carry an image'
);

-- 29 - The owner moves a card
select extensions.lives_ok(
  $$
    select public.move_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_text'),
      100,
      200,
      5,
      null
    );
  $$,
  'the owner moves a card'
);

-- 30 - The move writes the position and the layer, and leaves the content alone
select extensions.is(
  (
    select card.content
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  'Dawn over the ghat',
  'a move does not rewrite the content of the card'
);

-- 31
select extensions.is(
  (
    select card.position_x
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  104::numeric,
  'the move snaps the new position to the grid'
);

-- 32 - The move increments the concurrency token
select extensions.is(
  (
    select card.version
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_text')
  ),
  2::integer,
  'every card mutation increments the version'
);

-- 33 - A stale move is rejected with a conflict
select extensions.throws_ok(
  $$
    select public.move_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_text'),
      300,
      300,
      null,
      1
    );
  $$,
  '55000',
  'The moodboard card was changed by someone else. Reload the board and try again.',
  'a move with a stale version is rejected'
);

-- 34 - The current version is accepted
select extensions.lives_ok(
  $$
    select public.move_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_text'),
      304,
      304,
      null,
      2
    );
  $$,
  'a move with the current version is accepted'
);

-- 35 - The card mutations write audit records
-- The audit log is only readable by the actor or a member manager, so the
-- count runs as the owner of the rows and stays scoped to the test production.
set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.production_id = (select id from phase5b_context where kind = 'production_a')
      and audit.action in (
        'moodboard_card.updated',
        'moodboard_card.image_updated'
      )
  ),
  3::bigint,
  'the card mutations write an audit record'
);
set local role authenticated;

-- 36 - The crew member cannot read the boards
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.moodboards board
    where board.production_id = (select id from phase5b_context where kind = 'production_a')
  ),
  0::bigint,
  'the crew member cannot read the moodboards'
);

-- 37 - The crew member cannot create a board
select extensions.throws_ok(
  $$
    select public.create_moodboard(
      (select id from phase5b_context where kind = 'production_a'),
      'Crew board',
      null
    );
  $$,
  '42501',
  'You do not have permission to manage the moodboards.',
  'the crew member cannot create a moodboard'
);

-- 38 - An outsider cannot read or manage the boards
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.moodboard_cards card
    where card.production_id = (select id from phase5b_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read the moodboard cards'
);

select extensions.throws_ok(
  $$
    select public.delete_moodboard(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a')
    );
  $$,
  '42501',
  'You do not have permission to manage the moodboards.',
  'an outsider cannot delete a moodboard'
);

-- 39 - The director can read and manage the boards
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.moodboards board
    where board.production_id = (select id from phase5b_context where kind = 'production_a')
  ),
  1::bigint,
  'the director can read the moodboards'
);

select extensions.lives_ok(
  $$
    select public.create_moodboard(
      (select id from phase5b_context where kind = 'production_a'),
      'Director board',
      null
    );
  $$,
  'the director can create a moodboard'
);

-- 40 - A board of another production is not visible
select extensions.is(
  (
    select count(*)
    from public.moodboards board
    where board.production_id = (select id from phase5b_context where kind = 'production_b')
  ),
  0::bigint,
  'the director cannot read the boards of another production'
);

-- 41 - The owner updates the board title
select set_config(
  'request.jwt.claims',
  '{"sub":"52000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_moodboard(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      'Night palette v2',
      null
    );
  $$,
  'the owner updates the moodboard'
);

select extensions.is(
  (
    select board.description
    from public.moodboards board
    where board.id = (select id from phase5b_context where kind = 'moodboard_a')
  ),
  null,
  'the moodboard update clears the description'
);

-- 42 - The cards are ordered by their layer
select extensions.is(
  (
    select array_agg(card.card_type order by card.z_index)::text[]
    from public.moodboard_cards card
    where card.moodboard_id = (select id from phase5b_context where kind = 'moodboard_a')
      and card.id <> (select id from phase5b_context where kind = 'card_text')
  ),
  array['TEXT', 'COLOUR_SWATCH', 'IMAGE']::text[],
  'the moodboard cards are ordered by their layer'
);

-- 43 - The owner deletes a card
select extensions.lives_ok(
  $$
    select public.delete_moodboard_card(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a'),
      (select id from phase5b_context where kind = 'card_swatch')
    );
  $$,
  'the owner deletes a moodboard card'
);

select extensions.is(
  (
    select count(*)
    from public.moodboard_cards card
    where card.id = (select id from phase5b_context where kind = 'card_swatch')
  ),
  0::bigint,
  'the deleted moodboard card is gone'
);

-- 44 - The owner deletes the board and its cards go with it
select extensions.lives_ok(
  $$
    select public.delete_moodboard(
      (select id from phase5b_context where kind = 'production_a'),
      (select id from phase5b_context where kind = 'moodboard_a')
    );
  $$,
  'the owner deletes a moodboard'
);

select extensions.is(
  (
    select count(*)
    from public.moodboard_cards card
    where card.moodboard_id = (select id from phase5b_context where kind = 'moodboard_a')
  ),
  0::bigint,
  'the cards of a deleted moodboard are removed with it'
);

-- 45 - The production cleanup removes the moodboards and their cards
set local role postgres;
insert into public.moodboards (production_id, title, created_by)
select
  (select id from phase5b_context where kind = 'production_b'),
  'Cleanup board',
  '52000000-0000-4000-8000-000000000000';

insert into public.moodboard_cards (
  production_id,
  moodboard_id,
  card_type,
  content,
  created_by
)
select
  board.production_id,
  board.id,
  'TEXT'::public.moodboard_card_type,
  'Cleanup card',
  '52000000-0000-4000-8000-000000000000'
from public.moodboards board
where board.title = 'Cleanup board';

select public.delete_production(
  (select id from phase5b_context where kind = 'production_b')
);

select extensions.is(
  (
    select count(*)
    from public.moodboards board
    where board.production_id = (select id from phase5b_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the moodboards'
);

select extensions.is(
  (
    select count(*)
    from public.moodboard_cards card
    where card.production_id = (select id from phase5b_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the moodboard cards'
);

-- 46 - The image bucket is private
select extensions.is(
  (
    select bucket.public
    from storage.buckets bucket
    where bucket.id = 'moodboard-images'
  ),
  false,
  'the moodboard image bucket is private'
);

-- 47 - The moodboard tables are in the realtime publication
select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in ('moodboards', 'moodboard_cards')
  ),
  2::bigint,
  'the moodboard tables are in the realtime publication'
);

-- 48 - The moodboard RPCs grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.create_moodboard(uuid, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_moodboard(uuid, uuid, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_moodboard(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_moodboard_card(uuid, uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'moodboard RPCs grant EXECUTE to authenticated'
);

select * from extensions.finish();
rollback;
