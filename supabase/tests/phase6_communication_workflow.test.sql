-- Phase 6A: Communication (channels, messages, threads)
-- Tests the channels / messages tables, the communication RPCs, the
-- capability matrix, the RLS policies, the announcements rule, the
-- author-only edit and delete, the reply count, the audit records, and the
-- production cleanup path.

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(53);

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
    '61000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    'owner@phase6a.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six A Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '61000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'crew@phase6a.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six A Crew"}'::jsonb,
    now(),
    now()
  ),
  (
    '61000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'second@phase6a.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six A Second"}'::jsonb,
    now(),
    now()
  ),
  (
    '61000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'outsider@phase6a.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six A Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase6a_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase6a_context to authenticated;

-- Create the production as the owner
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6a_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Six A Production',
    'phase-six-a-production',
    'Primary Phase 6A test production.'
  )).id;

-- Add the crew member, a second member, and a second production for the outsider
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
  '61000000-0000-4000-8000-000000000000'::uuid
from phase6a_context context
cross join (
  values
    ('61000000-0000-4000-8000-000000000001'::uuid, 'CREW_MEMBER'::public.production_role),
    ('61000000-0000-4000-8000-000000000002'::uuid, 'DIRECTOR'::public.production_role)
  ) as member(user_id, role)
where context.kind = 'production_a';

insert into phase6a_context (kind, id)
select
  'production_b',
  (public.create_production(
    'Phase Six A Other Production',
    'phase-six-a-other-production',
    'A second production for the cross-production checks.'
  )).id;

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.channel_type'::regtype
  ),
  array['GENERAL', 'ANNOUNCEMENTS']::text[],
  'channel_type enum has the two expected values in correct order'
);

-- 02
select extensions.is(
  to_regclass('public.channels')::text,
  'channels',
  'channels table exists with correct name'
);

-- 03
select extensions.is(
  to_regclass('public.messages')::text,
  'messages',
  'messages table exists with correct name'
);

-- 04
select extensions.is(
  (
    select count(*)
    from pg_class relation
    where relation.oid in (
      'public.channels'::regclass,
      'public.messages'::regclass
    )
      and relation.relrowsecurity
  ),
  2::bigint,
  'row level security is enabled on both communication tables'
);

-- 05 - The capability matrix grants channel access to the expected roles
select extensions.is(
  private.role_has_capability('OWNER'::public.production_role, 'channels.read'::text)
  and private.role_has_capability('OWNER'::public.production_role, 'channels.manage'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'channels.read'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'channels.manage'::text)
  and private.role_has_capability('DIRECTOR'::public.production_role, 'channels.read'::text)
  and not private.role_has_capability('DIRECTOR'::public.production_role, 'channels.manage'::text)
  and private.role_has_capability('CREW_MEMBER'::public.production_role, 'channels.read'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'channels.manage'::text),
  true,
  'channel capabilities are granted to the expected roles'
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
        'create_channel', 'update_channel', 'delete_channel',
        'create_message', 'reply_to_message', 'update_message', 'delete_message'
      ])
  ),
  7::bigint,
  'all public communication wrappers are security invoker functions'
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
        'create_channel', 'update_channel', 'delete_channel',
        'create_message', 'reply_to_message', 'update_message', 'delete_message'
      ])
  ),
  7::bigint,
  'all private communication implementations are security definer with an empty search path'
);

-- 08 - The owner creates a general channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6a_context (kind, id)
select
  'channel_general',
  (public.create_channel(
    (select id from phase6a_context where kind = 'production_a'),
    'Production talk',
    'Day-to-day coordination.',
    'GENERAL'::public.channel_type
  )).id;

-- 09
select extensions.is(
  (
    select channel.name
    from public.channels channel
    where channel.id = (select id from phase6a_context where kind = 'channel_general')
  ),
  'Production talk',
  'the channel stores the trimmed name'
);

-- 10
select extensions.is(
  (
    select channel.channel_type
    from public.channels channel
    where channel.id = (select id from phase6a_context where kind = 'channel_general')
  ),
  'GENERAL'::public.channel_type,
  'the channel stores its type'
);

-- 11 - The channel is scoped to the production
select extensions.is(
  (
    select channel.production_id
    from public.channels channel
    where channel.id = (select id from phase6a_context where kind = 'channel_general')
  ),
  (select id from phase6a_context where kind = 'production_a'),
  'the channel carries the production it belongs to'
);

-- 12 - The creation writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'channel.created'
      and audit.production_id = (select id from phase6a_context where kind = 'production_a')
  ),
  1::bigint,
  'creating a channel writes an audit record'
);

-- 13 - Direct writes to the communication tables are denied
select extensions.throws_ok(
  $$
    insert into public.channels (production_id, name, created_by)
    values (
      (select id from phase6a_context where kind = 'production_a'),
      'Sneaky',
      '61000000-0000-4000-8000-000000000000'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a channel row directly'
);

select extensions.throws_ok(
  $$
    insert into public.messages (
      production_id,
      channel_id,
      author_id,
      body
    )
    values (
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      '61000000-0000-4000-8000-000000000000',
      'Sneaky'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a message row directly'
);

-- 14 - The owner posts a message
insert into phase6a_context (kind, id)
select
  'message_root',
  (public.create_message(
    (select id from phase6a_context where kind = 'production_a'),
    (select id from phase6a_context where kind = 'channel_general'),
    'Call sheet is out.'
  )).id;

-- 15
select extensions.is(
  (
    select message.body
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  'Call sheet is out.',
  'the message stores its body'
);

-- 16
select extensions.is(
  (
    select message.parent_message_id
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  null,
  'a root message has no parent'
);

-- 17 - The message is scoped to the production
select extensions.is(
  (
    select message.production_id
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  (select id from phase6a_context where kind = 'production_a'),
  'the message carries the production it belongs to'
);

-- 18 - An empty message is rejected
select extensions.throws_ok(
  $$
    select public.create_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      '   '
    );
  $$,
  '23514',
  null,
  'an empty message is rejected'
);

-- 19 - A reply joins the thread of its parent
insert into phase6a_context (kind, id)
select
  'message_reply',
  (public.reply_to_message(
    (select id from phase6a_context where kind = 'production_a'),
    (select id from phase6a_context where kind = 'channel_general'),
    (select id from phase6a_context where kind = 'message_root'),
    'Location 4.'
  )).id;

-- 20
select extensions.is(
  (
    select message.parent_message_id
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_reply')
  ),
  (select id from phase6a_context where kind = 'message_root'),
  'the reply points at the root message of its thread'
);

-- 21 - The reply count of the root message is maintained by the database
select extensions.is(
  (
    select message.reply_count
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  1::integer,
  'the root message counts its reply'
);

-- 22 - A thread has exactly two levels
select extensions.throws_ok(
  $$
    select public.reply_to_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      (select id from phase6a_context where kind = 'message_reply'),
      'Nested reply'
    );
  $$,
  'P0002',
  null,
  'a reply cannot carry replies of its own'
);

-- 23 - The reply count is released when the reply is deleted
set local role postgres;
select extensions.lives_ok(
  $$
    select private.delete_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      (select id from phase6a_context where kind = 'message_reply')
    );
  $$,
  'the owner deletes the reply'
);

select extensions.is(
  (
    select message.reply_count
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  0::integer,
  'the root message no longer counts the deleted reply'
);

-- 24 - The crew member can read the channels and post in a general channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.channels channel
    where channel.production_id = (select id from phase6a_context where kind = 'production_a')
  ),
  1::bigint,
  'the crew member can read the channels'
);

select extensions.lives_ok(
  $$
    select public.create_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      'On my way.'
    );
  $$,
  'the crew member can post in a general channel'
);

-- 25 - The crew member cannot create a channel
select extensions.throws_ok(
  $$
    select public.create_channel(
      (select id from phase6a_context where kind = 'production_a'),
      'Crew channel',
      null,
      'GENERAL'::public.channel_type
    );
  $$,
  '42501',
  'You do not have permission to manage the channels.',
  'the crew member cannot create a channel'
);

-- 26 - The owner creates an announcements channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6a_context (kind, id)
select
  'channel_announcements',
  (public.create_channel(
    (select id from phase6a_context where kind = 'production_a'),
    'Announcements',
    null,
    'ANNOUNCEMENTS'::public.channel_type
  )).id;

-- 27 - The crew member cannot post in an announcements channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.create_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_announcements'),
      'Sneaky announcement'
    );
  $$,
  '42501',
  'Only a producer can post in an announcements channel.',
  'the crew member cannot post in an announcements channel'
);

-- 28 - The crew member cannot reply in an announcements channel either
select extensions.throws_ok(
  $$
    select public.reply_to_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_announcements'),
      (select id from phase6a_context where kind = 'message_root'),
      'Sneaky reply'
    );
  $$,
  '42501',
  'Only a producer can post in an announcements channel.',
  'the crew member cannot reply in an announcements channel'
);

-- 29 - The owner can post in an announcements channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.create_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_announcements'),
      'Shoot moves to 06:00.'
    );
  $$,
  'the owner can post in an announcements channel'
);

-- 30 - Only the author can edit a message
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.update_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      (select id from phase6a_context where kind = 'message_root'),
      'Hijacked'
    );
  $$,
  '42501',
  'You can only change your own messages.',
  'a member cannot edit the message of another member'
);

-- 31 - The author can edit their own message
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      (select id from phase6a_context where kind = 'message_root'),
      'Call sheet is out for 06:00.'
    );
  $$,
  'the author can edit their own message'
);

-- 32 - The edit is stored and marked
select extensions.is(
  (
    select message.body
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  'Call sheet is out for 06:00.',
  'the edited message stores the new body'
);

select extensions.is(
  (
    select message.edited_at is not null
    from public.messages message
    where message.id = (select id from phase6a_context where kind = 'message_root')
  ),
  true,
  'the edited message is marked as edited'
);

-- 33 - Only the author can delete a message
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.delete_message(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      (select id from phase6a_context where kind = 'message_root')
    );
  $$,
  '42501',
  'You can only change your own messages.',
  'a member cannot delete the message of another member'
);

-- 34 - The message edit writes an audit record
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'message.updated'
      and audit.production_id = (select id from phase6a_context where kind = 'production_a')
  ),
  1::bigint,
  'editing a message writes an audit record'
);

-- 35 - An outsider cannot read or manage the channels
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.messages message
    where message.production_id = (select id from phase6a_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read the messages'
);

select extensions.throws_ok(
  $$
    select public.delete_channel(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general')
    );
  $$,
  '42501',
  'You do not have permission to manage the channels.',
  'an outsider cannot delete a channel'
);

-- 36 - The director can read the channels but cannot manage them
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.channels channel
    where channel.production_id = (select id from phase6a_context where kind = 'production_a')
  ),
  2::bigint,
  'the director can read the channels'
);

select extensions.throws_ok(
  $$
    select public.update_channel(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      'Renamed',
      null,
      'GENERAL'::public.channel_type
    );
  $$,
  '42501',
  'You do not have permission to manage the channels.',
  'the director cannot update a channel'
);

-- 37 - A channel of another production is not visible
select extensions.is(
  (
    select count(*)
    from public.channels channel
    where channel.production_id = (select id from phase6a_context where kind = 'production_b')
  ),
  0::bigint,
  'the director cannot read the channels of another production'
);

-- 38 - The owner updates the channel
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_channel(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      'Production talk v2',
      null,
      'GENERAL'::public.channel_type
    );
  $$,
  'the owner updates the channel'
);

select extensions.is(
  (
    select channel.description
    from public.channels channel
    where channel.id = (select id from phase6a_context where kind = 'channel_general')
  ),
  null,
  'the channel update clears the description'
);

-- 39 - A duplicate channel name is rejected
select extensions.throws_ok(
  $$
    select public.create_channel(
      (select id from phase6a_context where kind = 'production_a'),
      'production talk v2',
      null,
      'GENERAL'::public.channel_type
    );
  $$,
  '23505',
  null,
  'a duplicate channel name is rejected'
);

-- 40 - The owner deletes a channel and its messages go with it
select extensions.lives_ok(
  $$
    select public.delete_channel(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_announcements')
    );
  $$,
  'the owner deletes the announcements channel'
);

select extensions.is(
  (
    select count(*)
    from public.messages message
    where message.channel_id = (select id from phase6a_context where kind = 'channel_announcements')
  ),
  0::bigint,
  'the messages of a deleted channel are removed with it'
);

-- 41 - The production cleanup removes the channels and their messages
set local role postgres;
insert into public.channels (production_id, name, created_by)
select
  (select id from phase6a_context where kind = 'production_b'),
  'Cleanup channel',
  '61000000-0000-4000-8000-000000000000';

insert into public.messages (
  production_id,
  channel_id,
  author_id,
  body
)
select
  channel.production_id,
  channel.id,
  '61000000-0000-4000-8000-000000000000',
  'Cleanup message'
from public.channels channel
where channel.name = 'Cleanup channel';

select public.delete_production(
  (select id from phase6a_context where kind = 'production_b')
);

select extensions.is(
  (
    select count(*)
    from public.channels channel
    where channel.production_id = (select id from phase6a_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the channels'
);

select extensions.is(
  (
    select count(*)
    from public.messages message
    where message.production_id = (select id from phase6a_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the messages'
);

-- 42 - The communication tables are in the realtime publication
select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in ('channels', 'messages')
  ),
  2::bigint,
  'the communication tables are in the realtime publication'
);

-- 43 - The communication RPCs grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.create_channel(uuid, text, text, public.channel_type)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_channel(uuid, uuid, text, text, public.channel_type)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_channel(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.create_message(uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.reply_to_message(uuid, uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_message(uuid, uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_message(uuid, uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'communication RPCs grant EXECUTE to authenticated'
);

-- 44 - The private implementations grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'private.create_channel(uuid, text, text, public.channel_type)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.create_message(uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.reply_to_message(uuid, uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'the private communication implementations grant EXECUTE to authenticated'
);

-- 45 - The channel name is unique inside the production, compared without case
set local role postgres;
select extensions.throws_ok(
  $$
    insert into public.channels (production_id, name, created_by)
    values (
      (select id from phase6a_context where kind = 'production_a'),
      'PRODUCTION TALK V2',
      '61000000-0000-4000-8000-000000000000'
    );
  $$,
  '23505',
  null,
  'a channel name is unique inside its production without case'
);

-- 46 - The message body is bounded
select extensions.throws_ok(
  $$
    insert into public.messages (
      production_id,
      channel_id,
      author_id,
      body
    )
    values (
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general'),
      '61000000-0000-4000-8000-000000000000',
      repeat('a', 10001)
    );
  $$,
  '23514',
  null,
  'a message body of more than 10000 characters is rejected'
);

-- 47 - The messages of a production are isolated from another production
select extensions.is(
  (
    select count(*)
    from public.messages message
    join public.channels channel on channel.id = message.channel_id
    where message.production_id <> channel.production_id
  ),
  0::bigint,
  'a message always belongs to the production of its channel'
);

-- 48 - The delete RPCs return the deleted identifier
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"61000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select public.delete_channel(
      (select id from phase6a_context where kind = 'production_a'),
      (select id from phase6a_context where kind = 'channel_general')
    )
  ),
  (select id from phase6a_context where kind = 'channel_general'),
  'the delete channel RPC returns the deleted identifier'
);

select * from extensions.finish();
rollback;
