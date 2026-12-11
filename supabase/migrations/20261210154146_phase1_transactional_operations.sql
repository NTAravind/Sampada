create or replace function private.create_production(
  production_name text,
  production_slug text,
  production_logline text default null
)
returns public.productions
language plpgsql
security definer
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

  if production_name is null
    or char_length(btrim(production_name)) not between 2 and 120 then
    raise exception 'Production name must contain between 2 and 120 characters.'
      using errcode = 'invalid_parameter_value';
  end if;

  if production_slug is null
    or production_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    or char_length(production_slug) > 80 then
    raise exception 'Production slug is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  if production_logline is not null
    and char_length(production_logline) > 500 then
    raise exception 'Production logline must contain at most 500 characters.'
      using errcode = 'invalid_parameter_value';
  end if;

  insert into public.productions (name, slug, logline, created_by)
  values (btrim(production_name), production_slug, production_logline, current_user_id)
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

create or replace function public.create_production(
  production_name text,
  production_slug text,
  production_logline text default null
)
returns public.productions
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.create_production(
    production_name,
    production_slug,
    production_logline
  );
$$;

create or replace function private.update_production(
  target_production_id uuid,
  new_name text default null,
  new_slug text default null,
  new_logline text default null,
  new_status public.production_status default null,
  clear_logline boolean default false
)
returns public.productions
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_production public.productions;
  updated_production public.productions;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into actor_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'production.update') then
    raise exception 'You do not have permission to update this production.'
      using errcode = 'insufficient_privilege';
  end if;

  select production.*
  into existing_production
  from public.productions production
  where production.id = target_production_id;

  if not found then
    raise exception 'Production was not found.'
      using errcode = 'no_data_found';
  end if;

  if new_name is null
    and new_slug is null
    and new_status is null
    and not clear_logline then
    raise exception 'Provide at least one field to update.'
      using errcode = 'invalid_parameter_value';
  end if;

  if new_name is not null
    and char_length(btrim(new_name)) not between 2 and 120 then
    raise exception 'Production name must contain between 2 and 120 characters.'
      using errcode = 'invalid_parameter_value';
  end if;

  if new_slug is not null
    and (
      new_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
      or char_length(new_slug) > 80
    ) then
    raise exception 'Production slug is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  if new_logline is not null and char_length(new_logline) > 500 then
    raise exception 'Production logline must contain at most 500 characters.'
      using errcode = 'invalid_parameter_value';
  end if;

  update public.productions
  set name = coalesce(btrim(new_name), name),
      slug = coalesce(new_slug, slug),
      logline = case
        when clear_logline then null
        else coalesce(new_logline, logline)
      end,
      status = coalesce(new_status, status),
      updated_at = now()
  where id = target_production_id
  returning * into updated_production;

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
    current_user_id,
    'production.updated',
    'production',
    target_production_id,
    jsonb_build_object(
      'previous_name', existing_production.name,
      'new_name', updated_production.name,
      'previous_slug', existing_production.slug,
      'new_slug', updated_production.slug,
      'previous_status', existing_production.status,
      'new_status', updated_production.status
    )
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    current_user_id,
    'production.updated',
    jsonb_build_object(
      'production_id', target_production_id,
      'status', updated_production.status
    )
  );

  return updated_production;
end;
$$;

create or replace function public.update_production(
  target_production_id uuid,
  new_name text default null,
  new_slug text default null,
  new_logline text default null,
  new_status public.production_status default null,
  clear_logline boolean default false
)
returns public.productions
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.update_production(
    target_production_id,
    new_name,
    new_slug,
    new_logline,
    new_status,
    clear_logline
  );
$$;

create or replace function private.delete_production(
  target_production_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_production public.productions;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into actor_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'production.delete') then
    raise exception 'You do not have permission to delete this production.'
      using errcode = 'insufficient_privilege';
  end if;

  select production.*
  into deleted_production
  from public.productions production
  where production.id = target_production_id;

  if not found then
    raise exception 'Production was not found.'
      using errcode = 'no_data_found';
  end if;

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
    current_user_id,
    'production.deleted',
    'production',
    target_production_id,
    jsonb_build_object('name', deleted_production.name)
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    current_user_id,
    'production.deleted',
    jsonb_build_object('name', deleted_production.name)
  );

  perform set_config(
    'sampada.deleting_production',
    target_production_id::text,
    true
  );

  delete from public.productions where id = target_production_id;

  return target_production_id;
end;
$$;

create or replace function public.delete_production(
  target_production_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_production(target_production_id);
$$;

create or replace function private.update_production_member_role(
  target_production_id uuid,
  target_member_id uuid,
  new_role public.production_role
)
returns public.production_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  matched_member public.production_members;
  updated_member public.production_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into actor_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'members.manage') then
    raise exception 'You do not have permission to manage production members.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.*
  into matched_member
  from public.production_members pm
  where pm.id = target_member_id
    and pm.production_id = target_production_id;

  if not found then
    raise exception 'Production member was not found.'
      using errcode = 'no_data_found';
  end if;

  if (matched_member.role = 'OWNER' or new_role = 'OWNER')
    and actor_role <> 'OWNER' then
    raise exception 'Only a production owner can change owner membership.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.production_members
  set role = new_role,
      updated_at = now()
  where id = target_member_id
    and production_id = target_production_id
  returning * into updated_member;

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
    current_user_id,
    'production_member.role_updated',
    'production_member',
    target_member_id,
    jsonb_build_object(
      'previous_role', matched_member.role,
      'new_role', new_role
    )
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    current_user_id,
    'production_member.role_updated',
    jsonb_build_object(
      'member_id', target_member_id,
      'previous_role', matched_member.role,
      'new_role', new_role
    )
  );

  return updated_member;
end;
$$;

create or replace function public.update_production_member_role(
  target_production_id uuid,
  target_member_id uuid,
  new_role public.production_role
)
returns public.production_members
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.update_production_member_role(
    target_production_id,
    target_member_id,
    new_role
  );
$$;

create or replace function private.remove_production_member(
  target_production_id uuid,
  target_member_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  matched_member public.production_members;
  other_owner_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into actor_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'members.manage') then
    raise exception 'You do not have permission to manage production members.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.*
  into matched_member
  from public.production_members pm
  where pm.id = target_member_id
    and pm.production_id = target_production_id;

  if not found then
    raise exception 'Production member was not found.'
      using errcode = 'no_data_found';
  end if;

  if matched_member.role = 'OWNER' and actor_role <> 'OWNER' then
    raise exception 'Only a production owner can remove an owner.'
      using errcode = 'insufficient_privilege';
  end if;

  if matched_member.role = 'OWNER' then
    select count(*)
    into other_owner_count
    from public.production_members pm
    where pm.production_id = target_production_id
      and pm.role = 'OWNER'
      and pm.id <> target_member_id;

    if other_owner_count = 0 then
      raise exception 'A production must retain at least one owner.'
        using errcode = 'P0001';
    end if;
  end if;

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
    current_user_id,
    'production_member.removed',
    'production_member',
    target_member_id,
    jsonb_build_object('role', matched_member.role)
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    current_user_id,
    'production_member.removed',
    jsonb_build_object(
      'member_id', target_member_id,
      'role', matched_member.role
    )
  );

  delete from public.production_members
  where id = target_member_id
    and production_id = target_production_id;

  return target_member_id;
end;
$$;

create or replace function public.remove_production_member(
  target_production_id uuid,
  target_member_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.remove_production_member(
    target_production_id,
    target_member_id
  );
$$;

create or replace function private.create_production_invitation(
  target_production_id uuid,
  invitation_email text,
  invitation_role public.production_role,
  invitation_token_hash text,
  invitation_expires_at timestamptz
)
returns public.invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  normalized_email text := lower(btrim(invitation_email));
  existing_invitation public.invitations;
  created_invitation public.invitations;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into actor_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'invitations.manage') then
    raise exception 'You do not have permission to invite production members.'
      using errcode = 'insufficient_privilege';
  end if;

  if invitation_role = 'OWNER' and actor_role <> 'OWNER' then
    raise exception 'Only a production owner can invite another owner.'
      using errcode = 'insufficient_privilege';
  end if;

  if normalized_email = ''
    or normalized_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Invitation email is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  if invitation_token_hash is null
    or char_length(invitation_token_hash) <> 64 then
    raise exception 'Invitation token hash is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  if invitation_expires_at is null
    or invitation_expires_at <= now() then
    raise exception 'Invitation expiry is invalid.'
      using errcode = 'invalid_parameter_value';
  end if;

  select invitation.*
  into existing_invitation
  from public.invitations invitation
  where invitation.production_id = target_production_id
    and invitation.email = normalized_email
    and invitation.status = 'PENDING'
  for update;

  if found then
    if existing_invitation.expires_at > now() then
      raise exception 'A pending invitation already exists for this email.'
        using errcode = 'unique_violation',
              constraint = 'invitations_one_pending_per_email_idx';
    end if;

    update public.invitations
    set status = 'EXPIRED',
        updated_at = now()
    where id = existing_invitation.id;
  end if;

  insert into public.invitations (
    production_id,
    email,
    role,
    token_hash,
    status,
    expires_at,
    created_by
  )
  values (
    target_production_id,
    normalized_email,
    invitation_role,
    invitation_token_hash,
    'PENDING',
    invitation_expires_at,
    current_user_id
  )
  returning * into created_invitation;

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
    current_user_id,
    'invitation.created',
    'invitation',
    created_invitation.id,
    jsonb_build_object(
      'email', created_invitation.email,
      'role', created_invitation.role
    )
  );

  insert into public.production_events (
    production_id,
    actor_id,
    event_type,
    payload
  )
  values (
    target_production_id,
    current_user_id,
    'invitation.created',
    jsonb_build_object(
      'invitation_id', created_invitation.id,
      'role', created_invitation.role
    )
  );

  return created_invitation;
end;
$$;

create or replace function public.create_production_invitation(
  target_production_id uuid,
  invitation_email text,
  invitation_role public.production_role,
  invitation_token_hash text,
  invitation_expires_at timestamptz
)
returns public.invitations
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.create_production_invitation(
    target_production_id,
    invitation_email,
    invitation_role,
    invitation_token_hash,
    invitation_expires_at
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
  deleting_production_id text;
begin
  if tg_op = 'DELETE' and old.role = 'OWNER' then
    deleting_production_id := current_setting(
      'sampada.deleting_production',
      true
    );

    if deleting_production_id = old.production_id::text then
      return old;
    end if;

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

revoke all on function private.create_production(text, text, text) from public, anon;
revoke all on function private.update_production(uuid, text, text, text, public.production_status, boolean) from public, anon;
revoke all on function private.delete_production(uuid) from public, anon;
revoke all on function private.update_production_member_role(uuid, uuid, public.production_role) from public, anon;
revoke all on function private.remove_production_member(uuid, uuid) from public, anon;
revoke all on function private.create_production_invitation(uuid, text, public.production_role, text, timestamptz) from public, anon;

grant execute on function private.create_production(text, text, text) to authenticated;
grant execute on function private.update_production(uuid, text, text, text, public.production_status, boolean) to authenticated;
grant execute on function private.delete_production(uuid) to authenticated;
grant execute on function private.update_production_member_role(uuid, uuid, public.production_role) to authenticated;
grant execute on function private.remove_production_member(uuid, uuid) to authenticated;
grant execute on function private.create_production_invitation(uuid, text, public.production_role, text, timestamptz) to authenticated;

revoke all on function public.create_production(text, text, text) from public, anon;
revoke all on function public.update_production(uuid, text, text, text, public.production_status, boolean) from public, anon;
revoke all on function public.delete_production(uuid) from public, anon;
revoke all on function public.update_production_member_role(uuid, uuid, public.production_role) from public, anon;
revoke all on function public.remove_production_member(uuid, uuid) from public, anon;
revoke all on function public.create_production_invitation(uuid, text, public.production_role, text, timestamptz) from public, anon;

grant execute on function public.create_production(text, text, text) to authenticated;
grant execute on function public.update_production(uuid, text, text, text, public.production_status, boolean) to authenticated;
grant execute on function public.delete_production(uuid) to authenticated;
grant execute on function public.update_production_member_role(uuid, uuid, public.production_role) to authenticated;
grant execute on function public.remove_production_member(uuid, uuid) to authenticated;
grant execute on function public.create_production_invitation(uuid, text, public.production_role, text, timestamptz) to authenticated;

revoke insert, update, delete on table public.productions from authenticated;
revoke insert, update, delete on table public.production_members from authenticated;
revoke insert, update, delete on table public.invitations from authenticated;
revoke insert on table public.audit_logs from authenticated;
revoke insert on table public.production_events from authenticated;
revoke insert on table public.profiles from authenticated;
revoke update on table public.profiles from authenticated;
revoke all on sequence public.audit_logs_id_seq from authenticated;

grant select on table public.productions to authenticated;
grant select on table public.production_members to authenticated;
grant select on table public.invitations to authenticated;
grant select on table public.audit_logs to authenticated;
grant select on table public.production_events to authenticated;
grant update (display_name, avatar_url) on table public.profiles to authenticated;

create policy audit_logs_select_actor
on public.audit_logs
for select
to authenticated
using ((select auth.uid()) = actor_id);

create policy production_events_select_actor
on public.production_events
for select
to authenticated
using ((select auth.uid()) = actor_id);
