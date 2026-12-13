create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(28);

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
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'owner@phase1.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase One Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'director@phase1.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase One Director"}'::jsonb,
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    'authenticated',
    'authenticated',
    'outside@phase1.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Outside User"}'::jsonb,
    now(),
    now()
  );

select extensions.is(
  (
    select count(*)
    from public.profiles
    where id in (
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333'
    )
  ),
  3::bigint,
  'auth user trigger creates one profile per user'
);

create temporary table test_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on test_context to authenticated;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

insert into test_context (kind, id)
select
  'production',
  (public.create_production(
    'Phase One Production',
    'phase-one-production',
    'A database-authorized foundation test.'
  )).id;

select extensions.is(
  (
    select count(*)
    from public.production_members pm
    join test_context context on context.kind = 'production'
      and context.id = pm.production_id
    where pm.user_id = '11111111-1111-4111-8111-111111111111'
      and pm.role = 'OWNER'
  ),
  1::bigint,
  'production creation atomically creates the owner membership'
);

select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join test_context context on context.kind = 'production'
      and context.id = audit.production_id
    where audit.action = 'production.created'
      and audit.actor_id = '11111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'production creation writes an audit record'
);

select extensions.is(
  (
    select count(*)
    from public.production_events event
    join test_context context on context.kind = 'production'
      and context.id = event.production_id
    where event.event_type = 'production.created'
  ),
  1::bigint,
  'production creation writes a durable production event'
);

select extensions.is(
  (
    select count(*)
    from public.productions production
    join test_context context on context.kind = 'production'
      and context.id = production.id
  ),
  1::bigint,
  'a production member can select the production'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.productions production
    join test_context context on context.kind = 'production'
      and context.id = production.id
  ),
  0::bigint,
  'RLS hides a production from a non-member'
);

select extensions.throws_ok(
  $$
    insert into public.productions (name, slug, created_by)
    values (
      'Unauthorized Direct Production',
      'unauthorized-direct-production',
      '33333333-3333-4333-8333-333333333333'
    );
  $$,
  '42501',
  'permission denied for table productions',
  'direct production inserts are denied outside the transactional RPC'
);

insert into test_context (kind, id)
select
  'outsider_production',
  (public.create_production(
    'Outside Production',
    'outside-production',
    null
  )).id;

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.productions production
    join test_context context on context.kind = 'outsider_production'
      and context.id = production.id
  ),
  0::bigint,
  'RLS blocks cross-production access in both directions'
);

select extensions.lives_ok(
  $$
    select public.update_production(
      (
        select id from test_context where kind = 'production'
      ),
      new_name => 'Phase One Production Updated'
    );
  $$,
  'an owner can update a production through the transactional RPC'
);

select extensions.is(
  (
    select production.name
    from public.productions production
    join test_context context on context.kind = 'production'
      and context.id = production.id
  ),
  'Phase One Production Updated',
  'the transactional update persists the new production name'
);

select extensions.lives_ok(
  $$
    select public.create_production_invitation(
      (
        select id from test_context where kind = 'production'
      ),
      invitation_email => 'director@phase1.test',
      invitation_role => 'DIRECTOR',
      invitation_token_hash => encode(
        extensions.digest(convert_to('director-token', 'UTF8'), 'sha256'),
        'hex'
      ),
      invitation_expires_at => now() + interval '1 day'
    );
  $$,
  'an owner can create an invitation through the audited RPC'
);

select extensions.lives_ok(
  $$
    select public.create_production_invitation(
      (
        select id from test_context where kind = 'production'
      ),
      invitation_email => 'outside@phase1.test',
      invitation_role => 'CREW_MEMBER',
      invitation_token_hash => encode(
        extensions.digest(convert_to('outside-token', 'UTF8'), 'sha256'),
        'hex'
      ),
      invitation_expires_at => now() + interval '1 day'
    );
  $$,
  'an owner can create a second pending invitation'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.accept_production_invitation('outside-token');
  $$,
  '42501',
  'Invitation email does not match the authenticated user.',
  'an invitation cannot be accepted by a different authenticated email'
);

select extensions.lives_ok(
  $$
    select public.accept_production_invitation('director-token');
  $$,
  'the invited user can accept a matching invitation'
);

select extensions.is(
  (
    select count(*)
    from public.production_members pm
    join test_context context on context.kind = 'production'
      and context.id = pm.production_id
    where pm.user_id = '22222222-2222-4222-8222-222222222222'
      and pm.role = 'DIRECTOR'
  ),
  1::bigint,
  'accepting an invitation creates the assigned production membership'
);

select extensions.throws_ok(
  $$
    select public.update_production_member_role(
      (
        select id from test_context where kind = 'production'
      ),
      (
        select pm.id
        from public.production_members pm
        join test_context context on context.kind = 'production'
          and context.id = pm.production_id
        where pm.user_id = '33333333-3333-4333-8333-333333333333'
      ),
      'EDITOR'
    );
  $$,
  '42501',
  'You do not have permission to manage production members.',
  'a director cannot change production membership roles'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.accept_production_invitation('outside-token');
  $$,
  'the correctly addressed user can accept the invitation'
);

select extensions.is(
  (
    select count(*)
    from public.production_members pm
    join test_context context on context.kind = 'production'
      and context.id = pm.production_id
    where pm.user_id = '33333333-3333-4333-8333-333333333333'
      and pm.role = 'CREW_MEMBER'
  ),
  1::bigint,
  'invitation acceptance assigns the invited role'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_production_member_role(
      (
        select id from test_context where kind = 'production'
      ),
      (
        select pm.id
        from public.production_members pm
        join test_context context on context.kind = 'production'
          and context.id = pm.production_id
        where pm.user_id = '33333333-3333-4333-8333-333333333333'
      ),
      'EDITOR'
    );
  $$,
  'an owner can change a member role'
);

select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    join test_context context on context.kind = 'production'
      and context.id = audit.production_id
    where audit.action = 'production_member.role_updated'
      and audit.actor_id = '11111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'membership role changes are audited'
);

select extensions.throws_ok(
  $$
    select public.remove_production_member(
      (
        select id from test_context where kind = 'production'
      ),
      (
        select pm.id
        from public.production_members pm
        join test_context context on context.kind = 'production'
          and context.id = pm.production_id
        where pm.user_id = '11111111-1111-4111-8111-111111111111'
      )
    );
  $$,
  'P0001',
  'A production must retain at least one owner.',
  'the final production owner cannot be removed'
);

select extensions.lives_ok(
  $$
    select public.delete_production(
      (select id from test_context where kind = 'production')
    );
  $$,
  'an owner can delete a production and cascade its memberships'
);

select extensions.is(
  (
    select count(*)
    from public.productions production
    join test_context context on context.kind = 'production'
      and context.id = production.id
  ),
  0::bigint,
  'the deleted production is no longer visible'
);

select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'production.deleted'
      and audit.entity_id = (
        select id from test_context where kind = 'production'
      )
      and audit.production_id is null
  ),
  1::bigint,
  'audit history is retained after production deletion'
);

select extensions.is(
  (
    select count(*)
    from public.production_events event
    where event.event_type = 'production.deleted'
      and event.production_id is null
      and event.actor_id = '11111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'production event history is retained after production deletion'
);

select extensions.is(
  private.role_has_capability(
    'PRODUCER'::public.production_role,
    'members.manage'::text
  ),
  true,
  'producers can manage production membership'
);

select extensions.is(
  private.role_has_capability(
    'PRODUCER'::public.production_role,
    'production.delete'::text
  ),
  false,
  'producers cannot delete a production'
);

select extensions.is(
  private.role_has_capability(
    'DIRECTOR'::public.production_role,
    'shots.approve'::text
  ),
  true,
  'directors can approve shots'
);

select * from extensions.finish();
rollback;
