-- Phase 4: RPCs for the edit workflow (editor cut list)
-- Follows the Phase 3 convention: private security-definer implementations
-- behind public security-invoker wrappers, complete-replacement updates where
-- the API service merges a partial payload with the persisted row, and
-- SQL NULL / empty-string sentinels clear nullable columns.

create or replace function private.create_edit_entry(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid default null,
  entry_status public.edit_entry_status default 'PENDING',
  entry_notes text default null,
  entry_sort_order integer default 0,
  entry_reel text default null,
  entry_transition text default null,
  entry_source_in text default null,
  entry_source_out text default null,
  entry_record_in text default null,
  entry_record_out text default null
)
returns public.edit_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_entry public.edit_entries;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  if target_take_id is not null and not exists (
    select 1 from public.takes take
    where take.id = target_take_id
      and take.shot_id = target_shot_id
      and take.production_id = target_production_id
  ) then
    raise exception 'The selected take does not belong to this shot.'
      using errcode = 'foreign_key_violation';
  end if;

  -- The insert is wrapped in its own block so the constraint violations it
  -- raises are reported with the right message, while the checks above keep
  -- their own (more specific) errors.
  begin
    insert into public.edit_entries (
      production_id,
      shot_id,
      take_id,
      status,
      notes,
      sort_order,
      reel,
      transition,
      source_in,
      source_out,
      record_in,
      record_out,
      created_by
    )
    values (
      target_production_id,
      target_shot_id,
      target_take_id,
      coalesce(entry_status, 'PENDING'),
      nullif(entry_notes, ''),
      coalesce(entry_sort_order, 0),
      nullif(btrim(entry_reel), ''),
      nullif(btrim(entry_transition), ''),
      nullif(btrim(entry_source_in), ''),
      nullif(btrim(entry_source_out), ''),
      nullif(btrim(entry_record_in), ''),
      nullif(btrim(entry_record_out), ''),
      current_user_id
    )
    returning * into created_entry;
  exception
    when unique_violation then
      raise exception 'This shot already has a cut list entry.'
        using errcode = 'unique_violation';
    when foreign_key_violation then
      raise exception 'The target shot does not exist in this production.'
        using errcode = 'foreign_key_violation';
    when check_violation then
      raise exception 'One or more cut list values are invalid.'
        using errcode = 'check_violation';
  end;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.created',
    'edit_entry',
    created_entry.id,
    jsonb_build_object('status', created_entry.status)
  );

  return created_entry;
end;
$$;

create or replace function public.create_edit_entry(
  target_production_id uuid,
  target_shot_id uuid,
  target_take_id uuid default null,
  entry_status public.edit_entry_status default 'PENDING',
  entry_notes text default null,
  entry_sort_order integer default 0,
  entry_reel text default null,
  entry_transition text default null,
  entry_source_in text default null,
  entry_source_out text default null,
  entry_record_in text default null,
  entry_record_out text default null
)
returns public.edit_entries
language sql
security invoker
set search_path = ''
as $$
  select private.create_edit_entry(target_production_id, target_shot_id, target_take_id, entry_status, entry_notes, entry_sort_order, entry_reel, entry_transition, entry_source_in, entry_source_out, entry_record_in, entry_record_out);
$$;

create or replace function private.update_edit_entry(
  target_production_id uuid,
  target_entry_id uuid,
  new_shot_id uuid,
  new_take_id uuid,
  new_status public.edit_entry_status,
  new_notes text,
  new_sort_order integer,
  new_reel text,
  new_transition text,
  new_source_in text,
  new_source_out text,
  new_record_in text,
  new_record_out text
)
returns public.edit_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_entry public.edit_entries;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_take_id is not null and not exists (
    select 1 from public.takes take
    where take.id = new_take_id
      and take.shot_id = new_shot_id
      and take.production_id = target_production_id
  ) then
    raise exception 'The selected take does not belong to this shot.'
      using errcode = 'foreign_key_violation';
  end if;

  -- The update is wrapped in its own block so the constraint violations it
  -- raises are reported with the right message, while the checks above keep
  -- their own (more specific) errors.
  begin
    update public.edit_entries
    set shot_id = new_shot_id,
        take_id = new_take_id,
        status = coalesce(new_status, 'PENDING'),
        notes = nullif(new_notes, ''),
        sort_order = coalesce(new_sort_order, 0),
        reel = nullif(btrim(new_reel), ''),
        transition = nullif(btrim(new_transition), ''),
        source_in = nullif(btrim(new_source_in), ''),
        source_out = nullif(btrim(new_source_out), ''),
        record_in = nullif(btrim(new_record_in), ''),
        record_out = nullif(btrim(new_record_out), '')
    where id = target_entry_id
      and production_id = target_production_id
    returning * into updated_entry;
  exception
    when unique_violation then
      raise exception 'This shot already has a cut list entry.'
        using errcode = 'unique_violation';
    when foreign_key_violation then
      raise exception 'The target shot does not exist in this production.'
        using errcode = 'foreign_key_violation';
    when check_violation then
      raise exception 'One or more cut list values are invalid.'
        using errcode = 'check_violation';
  end;

  if updated_entry.id is null then
    raise exception 'Cut list entry was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.updated',
    'edit_entry',
    updated_entry.id,
    jsonb_build_object('status', updated_entry.status)
  );

  return updated_entry;
end;
$$;

create or replace function public.update_edit_entry(
  target_production_id uuid,
  target_entry_id uuid,
  new_shot_id uuid,
  new_take_id uuid,
  new_status public.edit_entry_status,
  new_notes text,
  new_sort_order integer,
  new_reel text,
  new_transition text,
  new_source_in text,
  new_source_out text,
  new_record_in text,
  new_record_out text
)
returns public.edit_entries
language sql
security invoker
set search_path = ''
as $$
  select private.update_edit_entry(target_production_id, target_entry_id, new_shot_id, new_take_id, new_status, new_notes, new_sort_order, new_reel, new_transition, new_source_in, new_source_out, new_record_in, new_record_out);
$$;

create or replace function private.delete_edit_entry(
  target_production_id uuid,
  target_entry_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'edit.manage') then
    raise exception 'You do not have permission to manage the cut list.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.edit_entries
  where id = target_entry_id
    and production_id = target_production_id
  returning id into deleted_id;

  if not found then
    raise exception 'Cut list entry was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'edit_entry.deleted',
    'edit_entry',
    deleted_id,
    jsonb_build_object('shot_id', target_entry_id)
  );

  return deleted_id;
end;
$$;

create or replace function public.delete_edit_entry(
  target_production_id uuid,
  target_entry_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_edit_entry(target_production_id, target_entry_id);
$$;
