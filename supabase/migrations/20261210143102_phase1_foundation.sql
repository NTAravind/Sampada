create extension if not exists pgcrypto with schema extensions;

create type public.production_role as enum (
  'OWNER',
  'PRODUCER',
  'DIRECTOR',
  'FIRST_ASSISTANT_DIRECTOR',
  'EDITOR',
  'DOP',
  'CAMERA',
  'DIT',
  'LINE_PRODUCER',
  'CREW_MEMBER'
);

create type public.production_status as enum ('ACTIVE', 'ARCHIVED');

create type public.invitation_status as enum (
  'PENDING',
  'ACCEPTED',
  'REVOKED',
  'EXPIRED'
);

create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null check (char_length(display_name) between 2 and 80),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.productions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  logline text check (logline is null or char_length(logline) <= 500),
  status public.production_status not null default 'ACTIVE',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.production_members (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete restrict,
  role public.production_role not null,
  joined_at timestamptz not null default now(),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, user_id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  email text not null check (email = lower(email)),
  role public.production_role not null,
  token_hash text not null unique,
  status public.invitation_status not null default 'PENDING',
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete restrict,
  revoked_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (
    (status = 'ACCEPTED' and accepted_at is not null and accepted_by is not null)
    or (status <> 'ACCEPTED' and accepted_at is null and accepted_by is null)
  )
);

create unique index invitations_one_pending_per_email_idx
  on public.invitations (production_id, email)
  where status = 'PENDING';

create table public.audit_logs (
  id bigint generated always as identity primary key,
  production_id uuid references public.productions (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) > 0),
  entity_type text not null check (char_length(entity_type) > 0),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.production_events (
  id uuid primary key default gen_random_uuid(),
  production_id uuid references public.productions (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null check (char_length(event_type) > 0),
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index productions_created_by_idx on public.productions (created_by);
create index productions_status_idx on public.productions (status);
create index production_members_production_id_idx
  on public.production_members (production_id);
create index production_members_user_id_idx on public.production_members (user_id);
create index invitations_production_id_idx on public.invitations (production_id);
create index invitations_token_hash_idx on public.invitations (token_hash);
create index audit_logs_production_created_idx
  on public.audit_logs (production_id, created_at desc);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index production_events_production_occurred_idx
  on public.production_events (production_id, occurred_at desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger productions_set_updated_at
before update on public.productions
for each row execute function private.set_updated_at();

create trigger production_members_set_updated_at
before update on public.production_members
for each row execute function private.set_updated_at();

create trigger invitations_set_updated_at
before update on public.invitations
for each row execute function private.set_updated_at();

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
      'production.read',
      'members.read',
      'channels.read',
      'casting.manage',
      'tasks.manage',
      'shooting.read',
      'shooting.manage',
      'shots.approve',
      'moodboards.read',
      'moodboards.manage'
    )
    when 'FIRST_ASSISTANT_DIRECTOR' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'crew.read',
      'tasks.manage',
      'schedules.read',
      'schedules.manage',
      'shooting.read',
      'shooting.manage'
    )
    when 'EDITOR' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'shooting.read',
      'edit.read',
      'edit.manage'
    )
    when 'DOP' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'crew.read',
      'schedules.read',
      'shooting.read',
      'shooting.manage'
    )
    when 'CAMERA' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'crew.read',
      'schedules.read',
      'shooting.read',
      'shooting.manage'
    )
    when 'DIT' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'crew.read',
      'schedules.read',
      'shooting.read',
      'shooting.manage'
    )
    when 'LINE_PRODUCER' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'crew.read',
      'budgets.manage',
      'expenses.review'
    )
    when 'CREW_MEMBER' then capability in (
      'production.read',
      'members.read',
      'channels.read',
      'schedules.read',
      'expenses.submit'
    )
    else false
  end;
$$;

create or replace function private.is_production_member(target_production_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.production_members pm
    where pm.production_id = target_production_id
      and pm.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_production_capability(
  target_production_id uuid,
  capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.production_members pm
    where pm.production_id = target_production_id
      and pm.user_id = (select auth.uid())
      and private.role_has_capability(pm.role, capability)
  );
$$;

create or replace function private.shares_production(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.production_members target_member
    join public.production_members viewer_member
      on viewer_member.production_id = target_member.production_id
    where target_member.user_id = target_user_id
      and viewer_member.user_id = (select auth.uid())
  );
$$;

create or replace function private.can_assign_role(
  target_production_id uuid,
  target_role public.production_role
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.production_members pm
    where pm.production_id = target_production_id
      and pm.user_id = (select auth.uid())
      and (
        pm.role = 'OWNER'
        or (target_role <> 'OWNER' and private.role_has_capability(pm.role, 'members.manage'))
      )
  );
$$;

create or replace function private.protect_final_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  other_owner_count integer;
begin
  if tg_op = 'DELETE' and old.role = 'OWNER' then
    select count(*) into other_owner_count
    from public.production_members pm
    where pm.production_id = old.production_id
      and pm.role = 'OWNER'
      and pm.id <> old.id;

    if other_owner_count = 0 then
      raise exception 'A production must retain at least one owner.'
        using errcode = 'check_violation';
    end if;
  elsif tg_op = 'UPDATE' and old.role = 'OWNER' and new.role <> 'OWNER' then
    select count(*) into other_owner_count
    from public.production_members pm
    where pm.production_id = old.production_id
      and pm.role = 'OWNER'
      and pm.id <> old.id;

    if other_owner_count = 0 then
      raise exception 'A production must retain at least one owner.'
        using errcode = 'check_violation';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger production_members_protect_final_owner
before update of role or delete on public.production_members
for each row execute function private.protect_final_owner();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null then
    insert into public.profiles (id, email, display_name)
    values (
      new.id,
      lower(new.email),
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
        split_part(new.email, '@', 1),
        'User'
      )
    )
    on conflict (id) do update
      set email = excluded.email,
          updated_at = now();
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and new.email is distinct from old.email then
    update public.profiles
      set email = lower(new.email), updated_at = now()
      where id = new.id;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_email_changed
after update of email on auth.users
for each row execute function private.handle_user_email_change();

create or replace function public.create_production(
  production_name text,
  production_slug text,
  production_logline text default null
)
returns public.productions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  created_production public.productions;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.productions (name, slug, logline, created_by)
  values (production_name, production_slug, production_logline, current_user_id)
  returning * into created_production;

  insert into public.production_members (
    production_id,
    user_id,
    role,
    created_by
  )
  values (
    created_production.id,
    current_user_id,
    'OWNER',
    current_user_id
  );

  insert into public.audit_logs (
    production_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    created_production.id,
    current_user_id,
    'production.created',
    'production',
    created_production.id,
    jsonb_build_object('name', created_production.name)
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    created_production.id,
    current_user_id,
    'production.created',
    jsonb_build_object('name', created_production.name)
  );

  return created_production;
end;
$$;

create or replace function private.accept_production_invitation(raw_token text)
returns table (
  invitation_id uuid,
  production_id uuid,
  assigned_role public.production_role
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_user_email text;
  matched_invitation public.invitations;
  existing_member public.production_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select au.email
  into current_user_email
  from auth.users au
  where au.id = current_user_id;

  select invitation.*
  into matched_invitation
  from public.invitations invitation
  where invitation.token_hash = encode(
      extensions.digest(convert_to(raw_token, 'UTF8'), 'sha256'),
      'hex'
    )
    and invitation.status = 'PENDING'
    and invitation.expires_at > now()
  for update;

  if not found then
    raise exception 'Invitation is invalid, expired, or already used.'
      using errcode = 'no_data_found';
  end if;

  if current_user_email is null
    or lower(current_user_email) <> lower(matched_invitation.email) then
    raise exception 'Invitation email does not match the authenticated user.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.production_members (
    production_id,
    user_id,
    role,
    created_by
  )
  values (
    matched_invitation.production_id,
    current_user_id,
    matched_invitation.role,
    matched_invitation.created_by
  )
  on conflict on constraint production_members_production_id_user_id_key do nothing;

  select pm.*
  into existing_member
  from public.production_members pm
  where pm.production_id = matched_invitation.production_id
    and pm.user_id = current_user_id;

  update public.invitations
  set status = 'ACCEPTED',
      accepted_at = now(),
      accepted_by = current_user_id
  where id = matched_invitation.id;

  insert into public.audit_logs (
    production_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    matched_invitation.production_id,
    current_user_id,
    'invitation.accepted',
    'invitation',
    matched_invitation.id,
    jsonb_build_object('role', matched_invitation.role)
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    matched_invitation.production_id,
    current_user_id,
    'invitation.accepted',
    jsonb_build_object('role', matched_invitation.role)
  );

  return query
  select matched_invitation.id, matched_invitation.production_id, existing_member.role;
end;
$$;

create or replace function public.accept_production_invitation(raw_token text)
returns table (
  invitation_id uuid,
  production_id uuid,
  assigned_role public.production_role
)
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.accept_production_invitation(raw_token);
$$;

revoke all on function private.role_has_capability(public.production_role, text) from public;
revoke all on function private.is_production_member(uuid) from public;
revoke all on function private.has_production_capability(uuid, text) from public;
revoke all on function private.shares_production(uuid) from public;
revoke all on function private.can_assign_role(uuid, public.production_role) from public;
revoke all on function private.accept_production_invitation(text) from public;

grant usage on schema private to authenticated;
grant execute on function private.role_has_capability(public.production_role, text) to authenticated;
grant execute on function private.is_production_member(uuid) to authenticated;
grant execute on function private.has_production_capability(uuid, text) to authenticated;
grant execute on function private.shares_production(uuid) to authenticated;
grant execute on function private.can_assign_role(uuid, public.production_role) to authenticated;
grant execute on function private.accept_production_invitation(text) to authenticated;

revoke all on function public.create_production(text, text, text) from public, anon;
grant execute on function public.create_production(text, text, text) to authenticated;
revoke all on function public.accept_production_invitation(text) from public, anon;
grant execute on function public.accept_production_invitation(text) to authenticated;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.productions from anon, authenticated;
revoke all on table public.production_members from anon, authenticated;
revoke all on table public.invitations from anon, authenticated;
revoke all on table public.audit_logs from anon, authenticated;
revoke all on table public.production_events from anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.productions to authenticated;
grant select, insert, update, delete on table public.production_members to authenticated;
grant select, insert, update, delete on table public.invitations to authenticated;
grant select, insert on table public.audit_logs to authenticated;
grant select, insert on table public.production_events to authenticated;
grant usage, select on sequence public.audit_logs_id_seq to authenticated;

alter table public.profiles enable row level security;
alter table public.productions enable row level security;
alter table public.production_members enable row level security;
alter table public.invitations enable row level security;
alter table public.audit_logs enable row level security;
alter table public.production_events enable row level security;

create policy profiles_select_own_or_shared
on public.profiles
for select
to authenticated
using (
  (select auth.uid()) = id
  or private.shares_production(id)
);

create policy profiles_insert_own
on public.profiles
for insert
to authenticated
with check ((select auth.uid()) = id);

create policy profiles_update_own
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy productions_select_members
on public.productions
for select
to authenticated
using (private.is_production_member(id));

create policy productions_insert_creator
on public.productions
for insert
to authenticated
with check (created_by = (select auth.uid()));

create policy productions_update_capability
on public.productions
for update
to authenticated
using (private.has_production_capability(id, 'production.update'))
with check (private.has_production_capability(id, 'production.update'));

create policy productions_delete_capability
on public.productions
for delete
to authenticated
using (private.has_production_capability(id, 'production.delete'));

create policy production_members_select_members
on public.production_members
for select
to authenticated
using (private.is_production_member(production_id));

create policy production_members_insert_managers
on public.production_members
for insert
to authenticated
with check (
  private.has_production_capability(production_id, 'members.manage')
  and private.can_assign_role(production_id, role)
);

create policy production_members_update_managers
on public.production_members
for update
to authenticated
using (private.has_production_capability(production_id, 'members.manage'))
with check (
  private.has_production_capability(production_id, 'members.manage')
  and private.can_assign_role(production_id, role)
);

create policy production_members_delete_managers
on public.production_members
for delete
to authenticated
using (private.has_production_capability(production_id, 'members.manage'));

create policy invitations_select_managers
on public.invitations
for select
to authenticated
using (private.has_production_capability(production_id, 'invitations.manage'));

create policy invitations_insert_managers
on public.invitations
for insert
to authenticated
with check (
  private.has_production_capability(production_id, 'invitations.manage')
  and private.can_assign_role(production_id, role)
);

create policy invitations_update_managers
on public.invitations
for update
to authenticated
using (private.has_production_capability(production_id, 'invitations.manage'))
with check (private.has_production_capability(production_id, 'invitations.manage'));

create policy invitations_delete_managers
on public.invitations
for delete
to authenticated
using (private.has_production_capability(production_id, 'invitations.manage'));

create policy audit_logs_select_managers
on public.audit_logs
for select
to authenticated
using (
  production_id is not null
  and private.has_production_capability(production_id, 'members.manage')
);

create policy audit_logs_insert_members
on public.audit_logs
for insert
to authenticated
with check (
  actor_id = (select auth.uid())
  and production_id is not null
  and private.is_production_member(production_id)
);

create policy production_events_select_members
on public.production_events
for select
to authenticated
using (
  production_id is not null
  and private.is_production_member(production_id)
);

create policy production_events_insert_members
on public.production_events
for insert
to authenticated
with check (
  actor_id = (select auth.uid())
  and production_id is not null
  and private.is_production_member(production_id)
);
