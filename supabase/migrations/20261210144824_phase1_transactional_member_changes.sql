create or replace function public.update_production_member_role(
  target_production_id uuid,
  target_member_id uuid,
  new_role public.production_role
)
returns public.production_members
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_role public.production_role;
  matched_member public.production_members;
  updated_member public.production_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into current_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if current_role is null
    or not private.role_has_capability(current_role, 'members.manage') then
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
    and current_role <> 'OWNER' then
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
    jsonb_build_object('previous_role', matched_member.role, 'new_role', new_role)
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

create or replace function public.remove_production_member(
  target_production_id uuid,
  target_member_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_role public.production_role;
  matched_member public.production_members;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = 'insufficient_privilege';
  end if;

  select pm.role
  into current_role
  from public.production_members pm
  where pm.production_id = target_production_id
    and pm.user_id = current_user_id;

  if current_role is null
    or not private.role_has_capability(current_role, 'members.manage') then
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

  if matched_member.role = 'OWNER' and current_role <> 'OWNER' then
    raise exception 'Only a production owner can remove an owner.'
      using errcode = 'insufficient_privilege';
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
    jsonb_build_object('member_id', target_member_id, 'role', matched_member.role)
  );

  delete from public.production_members
  where id = target_member_id
    and production_id = target_production_id;

  return target_member_id;
end;
$$;

revoke all on function public.update_production_member_role(uuid, uuid, public.production_role)
  from public, anon;
grant execute on function public.update_production_member_role(uuid, uuid, public.production_role)
  to authenticated;

revoke all on function public.remove_production_member(uuid, uuid)
  from public, anon;
grant execute on function public.remove_production_member(uuid, uuid)
  to authenticated;
