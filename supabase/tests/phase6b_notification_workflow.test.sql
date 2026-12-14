-- Phase 6B: Notification workflow (notifications, preferences, unit alerts,
-- push tokens)
-- Tests the notification tables, the notification RPCs, the capability matrix,
-- the RLS policies, the inbox isolation, the preference rules, the unit-alert
-- broadcast, the push-token ownership, the audit records, and the production
-- cleanup path.
--
-- The inbox of a member is personal: the row-level security hides the
-- notifications of another member. The assertions that inspect another
-- member's inbox therefore run as the test runner, while the assertions that
-- prove the isolation run as the member themselves.

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(60);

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
    '62000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    'owner@phase6b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six B Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '62000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'crew@phase6b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six B Crew"}'::jsonb,
    now(),
    now()
  ),
  (
    '62000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'director@phase6b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six B Director"}'::jsonb,
    now(),
    now()
  ),
  (
    '62000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'outsider@phase6b.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Six B Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase6b_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase6b_context to authenticated;

-- Create the production as the owner
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6b_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Six B Production',
    'phase-six-b-production',
    'Primary Phase 6B test production.'
  )).id;

-- Add the crew member and the director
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
  '62000000-0000-4000-8000-000000000000'::uuid
from phase6b_context context
cross join (
  values
    ('62000000-0000-4000-8000-000000000001'::uuid, 'CREW_MEMBER'::public.production_role),
    ('62000000-0000-4000-8000-000000000002'::uuid, 'DIRECTOR'::public.production_role)
  ) as member(user_id, role)
where context.kind = 'production_a';

-- A second production for the cross-production checks
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6b_context (kind, id)
select
  'production_b',
  (public.create_production(
    'Phase Six B Other Production',
    'phase-six-b-other-production',
    'A second production for the cross-production checks.'
  )).id;

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.notification_kind'::regtype
  ),
  array['MESSAGE', 'UNIT_ALERT']::text[],
  'notification_kind enum has the two expected values in correct order'
);

-- 02
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.alert_severity'::regtype
  ),
  array['INFO', 'WARNING', 'CRITICAL']::text[],
  'alert_severity enum has the three expected values in correct order'
);

-- 03
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.push_platform'::regtype
  ),
  array['IOS', 'ANDROID']::text[],
  'push_platform enum has the two expected values in correct order'
);

-- 04
select extensions.is(
  to_regclass('public.notifications')::text,
  'notifications',
  'notifications table exists with correct name'
);

-- 05
select extensions.is(
  to_regclass('public.notification_preferences')::text,
  'notification_preferences',
  'notification_preferences table exists with correct name'
);

-- 06
select extensions.is(
  to_regclass('public.unit_alerts')::text,
  'unit_alerts',
  'unit_alerts table exists with correct name'
);

-- 07
select extensions.is(
  to_regclass('public.push_tokens')::text,
  'push_tokens',
  'push_tokens table exists with correct name'
);

-- 08
select extensions.is(
  (
    select count(*)
    from pg_class relation
    where relation.oid in (
      'public.notifications'::regclass,
      'public.notification_preferences'::regclass,
      'public.unit_alerts'::regclass,
      'public.push_tokens'::regclass
    )
      and relation.relrowsecurity
  ),
  4::bigint,
  'row level security is enabled on all four notification tables'
);

-- 09 - The capability matrix grants the alert capability to the expected roles
select extensions.is(
  private.role_has_capability('OWNER'::public.production_role, 'alerts.manage'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'alerts.manage'::text)
  and not private.role_has_capability('DIRECTOR'::public.production_role, 'alerts.manage'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'alerts.manage'::text),
  true,
  'the alert capability is granted to the expected roles'
);

-- 10 - The public wrappers are security invoker
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and not procedure.prosecdef
      and procedure.proname = any(array[
        'create_unit_alert',
        'mark_notification_read',
        'mark_all_notifications_read',
        'upsert_notification_preferences',
        'register_push_token',
        'delete_push_token'
      ])
  ),
  6::bigint,
  'all public notification wrappers are security invoker functions'
);

-- 11 - The private implementations are security definer with an empty search path
select extensions.is(
  (
    select count(*)
    from pg_proc procedure
    join pg_namespace namespace on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'private'
      and procedure.prosecdef
      and procedure.proconfig @> array['search_path=""']
      and procedure.proname = any(array[
        'create_unit_alert',
        'mark_notification_read',
        'mark_all_notifications_read',
        'upsert_notification_preferences',
        'register_push_token',
        'delete_push_token'
      ])
  ),
  6::bigint,
  'all private notification implementations are security definer with an empty search path'
);

-- The owner creates a channel and posts a message
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6b_context (kind, id)
select
  'channel_general',
  (public.create_channel(
    (select id from phase6b_context where kind = 'production_a'),
    'Production talk',
    'Day-to-day coordination.',
    'GENERAL'::public.channel_type
  )).id;

insert into phase6b_context (kind, id)
select
  'message_root',
  (public.create_message(
    (select id from phase6b_context where kind = 'production_a'),
    (select id from phase6b_context where kind = 'channel_general'),
    'Call sheet is out.'
  )).id;

-- 12 - The message raises a notification for the other members
set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
      and notification.message_id = (select id from phase6b_context where kind = 'message_root')
  ),
  1::bigint,
  'a message raises a notification for the other members'
);

-- 13 - The author never notifies themselves
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000000'
  ),
  0::bigint,
  'the author of a message does not receive a notification'
);

-- 14 - The notification carries the message and the channel
select extensions.is(
  (
    select notification.channel_id
    from public.notifications notification
    where notification.message_id = (select id from phase6b_context where kind = 'message_root')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
  ),
  (select id from phase6b_context where kind = 'channel_general'),
  'the notification points at the channel of the message'
);

-- 15 - The notification title names the channel
select extensions.is(
  (
    select notification.title
    from public.notifications notification
    where notification.message_id = (select id from phase6b_context where kind = 'message_root')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
  ),
  'Message in #Production talk',
  'the notification title names the channel of the message'
);

-- 16 - The notification records the actor
select extensions.is(
  (
    select notification.actor_id
    from public.notifications notification
    where notification.message_id = (select id from phase6b_context where kind = 'message_root')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
  ),
  '62000000-0000-4000-8000-000000000000'::uuid,
  'the notification records the actor that caused it'
);

-- 17 - The crew member reads their own inbox
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  1::bigint,
  'the crew member reads the notifications of their own inbox'
);

-- 18 - A member cannot read the inbox of another member
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  1::bigint,
  'the director reads the notifications of their own inbox only'
);

-- 19 - An outsider cannot read any notification
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read the notifications of a production'
);

-- 20 - Direct writes to the notification tables are denied
select extensions.throws_ok(
  $$
    insert into public.notifications (
      production_id,
      recipient_id,
      kind,
      title,
      body
    )
    values (
      (select id from phase6b_context where kind = 'production_a'),
      '62000000-0000-4000-8000-000000000001',
      'MESSAGE'::public.notification_kind,
      'Sneaky',
      'Sneaky'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a notification row directly'
);

select extensions.throws_ok(
  $$
    insert into public.push_tokens (user_id, token, platform)
    values (
      '62000000-0000-4000-8000-000000000001',
      'ExponentPushToken[snuckin]',
      'IOS'::public.push_platform
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a push token row directly'
);

-- 21 - The preferences are stored for the member
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.upsert_notification_preferences(
      (select id from phase6b_context where kind = 'production_a'),
      false,
      true,
      true,
      true
    );
  $$,
  'the crew member stores their notification preferences'
);

-- 22
select extensions.is(
  (
    select preference.message_notifications
    from public.notification_preferences preference
    where preference.user_id = '62000000-0000-4000-8000-000000000001'
      and preference.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  false,
  'the stored preferences keep the opted-out message notifications'
);

-- 23 - The preferences are respected when the next message is posted
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select public.create_message(
  (select id from phase6b_context where kind = 'production_a'),
  (select id from phase6b_context where kind = 'channel_general'),
  'Second message.'
);

set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'an opted-out member receives no further message notification'
);

-- 24 - The in-app preference is respected as well
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select public.upsert_notification_preferences(
  (select id from phase6b_context where kind = 'production_a'),
  true,
  true,
  true,
  false
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select public.create_message(
  (select id from phase6b_context where kind = 'production_a'),
  (select id from phase6b_context where kind = 'channel_general'),
  'Third message.'
);

set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_a')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'a member with the in-app notifications off receives no notification'
);

-- 25 - The owner sends a unit alert
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase6b_context (kind, id)
select
  'unit_alert',
  (public.create_unit_alert(
    (select id from phase6b_context where kind = 'production_a'),
    'Weather hold',
    'Shooting is delayed by two hours.',
    'CRITICAL'::public.alert_severity
  )).id;

-- 26 - The alert raises a notification for the members that want them
set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.unit_alert_id = (select id from phase6b_context where kind = 'unit_alert')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000002'
  ),
  1::bigint,
  'a unit alert raises a notification for the other members'
);

-- 27 - The sender of the alert does not notify themselves
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.unit_alert_id = (select id from phase6b_context where kind = 'unit_alert')
      and notification.recipient_id = '62000000-0000-4000-8000-000000000000'
  ),
  0::bigint,
  'the sender of a unit alert does not receive a notification'
);

-- 28 - The alert stores its severity and its sender
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select alert.severity
    from public.unit_alerts alert
    where alert.id = (select id from phase6b_context where kind = 'unit_alert')
  ),
  'CRITICAL'::public.alert_severity,
  'the unit alert stores its severity'
);

-- 29 - A crew member cannot send a unit alert
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.create_unit_alert(
      (select id from phase6b_context where kind = 'production_a'),
      'Sneaky alert',
      'Sneaky alert.',
      'INFO'::public.alert_severity
    );
  $$,
  '42501',
  'You do not have permission to send unit alerts.',
  'the crew member cannot send a unit alert'
);

-- 30 - The unit alert writes an audit record
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'unit_alert.created'
      and audit.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  1::bigint,
  'sending a unit alert writes an audit record'
);

-- 31 - The members read the unit alerts of the production
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.unit_alerts alert
    where alert.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  1::bigint,
  'the crew member reads the unit alerts of the production'
);

-- 32 - An outsider cannot read the unit alerts
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.unit_alerts alert
    where alert.production_id = (select id from phase6b_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read the unit alerts of a production'
);

-- 33 - The member marks a notification of their own inbox as read
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.mark_notification_read(
      (select id from phase6b_context where kind = 'production_a'),
      (
        select notification.id
        from public.notifications notification
        where notification.recipient_id = '62000000-0000-4000-8000-000000000001'
        limit 1
      )
    );
  $$,
  'the member marks a notification of their own inbox as read'
);

-- 34
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.recipient_id = '62000000-0000-4000-8000-000000000001'
      and notification.read_at is not null
  ),
  1::bigint,
  'the notification is stored as read'
);

-- 35 - A member cannot mark the notification of another member as read
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.mark_notification_read(
      (select id from phase6b_context where kind = 'production_a'),
      (
        select notification.id
        from public.notifications notification
        where notification.recipient_id = '62000000-0000-4000-8000-000000000001'
        limit 1
      )
    );
  $$,
  'P0002',
  'The notification was not found.',
  'a member cannot mark the notification of another member as read'
);

-- 36 - The member marks every notification of their inbox as read
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  public.mark_all_notifications_read(
    (select id from phase6b_context where kind = 'production_a')
  ),
  0::integer,
  'marking every notification as read reports the number of changed rows'
);

-- 37 - The member registers a push token
select extensions.lives_ok(
  $$
    select public.register_push_token(
      'ExponentPushToken[phase6bdevice0001]',
      'IOS'::public.push_platform,
      'Phase Six B iPhone'
    );
  $$,
  'the member registers a push token'
);

-- 38
select extensions.is(
  (
    select count(*)
    from public.push_tokens token
    where token.user_id = '62000000-0000-4000-8000-000000000001'
      and token.token = 'ExponentPushToken[phase6bdevice0001]'
  ),
  1::bigint,
  'the push token belongs to the member that registered it'
);

-- 39 - A member cannot read the push token of another member
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.push_tokens token
    where token.user_id = '62000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'a member cannot read the push token of another member'
);

-- 40 - A device that signs in as another user hands the token over
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select public.register_push_token(
  'ExponentPushToken[phase6bdevice0001]',
  'IOS'::public.push_platform,
  'Phase Six B iPhone'
);

set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.push_tokens token
    where token.user_id = '62000000-0000-4000-8000-000000000002'
      and token.token = 'ExponentPushToken[phase6bdevice0001]'
  ),
  1::bigint,
  'the push token is handed over to the member that signed in last'
);

-- 41 - A member cannot remove the push token of another member
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.delete_push_token(
      (
        select token.id
        from public.push_tokens token
        where token.user_id = '62000000-0000-4000-8000-000000000002'
        limit 1
      )
    );
  $$,
  'P0002',
  'The push token was not found.',
  'a member cannot remove the push token of another member'
);

-- 42 - The member removes their own push token
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into phase6b_context (kind, id)
select
  'push_token',
  (
    select token.id
    from public.push_tokens token
    where token.user_id = '62000000-0000-4000-8000-000000000002'
    limit 1
  );

select extensions.is(
  public.delete_push_token(
    (select id from phase6b_context where kind = 'push_token')
  ),
  (select id from phase6b_context where kind = 'push_token'),
  'the delete push token RPC returns the deleted identifier'
);

-- 43 - The notifications table is in the realtime publication
set local role postgres;
select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ),
  1::bigint,
  'the notifications table is in the realtime publication'
);

-- 44 - The notification RPCs grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.create_unit_alert(uuid, text, text, public.alert_severity)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.mark_notification_read(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.mark_all_notifications_read(uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.register_push_token(text, public.push_platform, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_push_token(uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'the notification RPCs grant EXECUTE to authenticated'
);

-- 45 - The private implementations grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'private.create_unit_alert(uuid, text, text, public.alert_severity)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.mark_notification_read(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.mark_all_notifications_read(uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.register_push_token(text, public.push_platform, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'private.delete_push_token(uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'the private notification implementations grant EXECUTE to authenticated'
);

-- 46 - The production cleanup removes the notifications, the alerts and the preferences
set local role postgres;
insert into public.unit_alerts (production_id, title, body, created_by)
select
  (select id from phase6b_context where kind = 'production_b'),
  'Cleanup alert',
  'Cleanup alert.',
  '62000000-0000-4000-8000-000000000000';

insert into public.notification_preferences (user_id, production_id)
select
  '62000000-0000-4000-8000-000000000000',
  (select id from phase6b_context where kind = 'production_b');

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select public.delete_production(
  (select id from phase6b_context where kind = 'production_b')
);

set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.production_id = (select id from phase6b_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the notifications'
);

-- 47
select extensions.is(
  (
    select count(*)
    from public.unit_alerts alert
    where alert.production_id = (select id from phase6b_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the unit alerts'
);

-- 48
select extensions.is(
  (
    select count(*)
    from public.notification_preferences preference
    where preference.production_id = (select id from phase6b_context where kind = 'production_b')
  ),
  0::bigint,
  'the production cleanup removes the notification preferences'
);

-- 49 - The notification body is bounded
select extensions.throws_ok(
  $$
    insert into public.notifications (
      production_id,
      recipient_id,
      kind,
      title,
      body
    )
    values (
      (select id from phase6b_context where kind = 'production_a'),
      '62000000-0000-4000-8000-000000000001',
      'MESSAGE'::public.notification_kind,
      'Too long',
      repeat('a', 2001)
    );
  $$,
  '23514',
  null,
  'a notification body of more than 2000 characters is rejected'
);

-- 50 - A member raises at most one notification per message
select extensions.is(
  (
    select count(*)
    from public.notifications notification
    where notification.recipient_id = '62000000-0000-4000-8000-000000000001'
      and notification.message_id = (select id from phase6b_context where kind = 'message_root')
  ),
  1::bigint,
  'a member raises at most one notification per message'
);

-- 51 - The preferences are scoped to the production
select extensions.is(
  (
    select count(*)
    from public.notification_preferences preference
    where preference.user_id = '62000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'the stored preferences belong to one production'
);

-- 52 - The member cannot read the preferences of another member
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.notification_preferences preference
    where preference.user_id = '62000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'a member cannot read the preferences of another member'
);

-- 53 - A non-member cannot store preferences
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"62000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.upsert_notification_preferences(
      (select id from phase6b_context where kind = 'production_a'),
      true,
      true,
      true,
      true
    );
  $$,
  '42501',
  'You do not have permission to change these preferences.',
  'a non-member cannot store notification preferences'
);

-- 54 - The unit alert body is bounded
set local role postgres;
select extensions.throws_ok(
  $$
    insert into public.unit_alerts (production_id, title, body, created_by)
    values (
      (select id from phase6b_context where kind = 'production_a'),
      'Too long',
      repeat('a', 2001),
      '62000000-0000-4000-8000-000000000000'
    );
  $$,
  '23514',
  null,
  'a unit alert body of more than 2000 characters is rejected'
);

-- 55 - The push dispatcher reads the rows with the server-only service role.
-- The default privileges of the project grant the service role only DELETE,
-- TRUNCATE, REFERENCES, and TRIGGER on a table, so the dispatcher needs the
-- privileges it uses named explicitly.
select extensions.is(
  has_table_privilege('service_role', 'public.notifications', 'SELECT'),
  true,
  'the service role may read the notifications'
);

-- 56
select extensions.is(
  has_table_privilege('service_role', 'public.notifications', 'UPDATE'),
  true,
  'the service role may mark a notification as pushed'
);

-- 57
select extensions.is(
  has_table_privilege('service_role', 'public.notification_preferences', 'SELECT'),
  true,
  'the service role may read the notification preferences'
);

-- 58
select extensions.is(
  has_table_privilege('service_role', 'public.push_tokens', 'SELECT'),
  true,
  'the service role may read the push tokens'
);

-- 59
select extensions.is(
  has_table_privilege('service_role', 'public.push_tokens', 'DELETE'),
  true,
  'the service role may remove an unregistered push token'
);

-- 60 - The service role stays read-only where it does not need more.
select extensions.is(
  has_table_privilege('service_role', 'public.notifications', 'INSERT'),
  false,
  'the service role may not create a notification'
);

select * from extensions.finish();
rollback;
