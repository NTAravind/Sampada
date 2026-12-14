-- Phase 6A: Communication RPCs
--
-- Every mutation is a private `security definer` implementation behind a
-- public `security invoker` wrapper. The implementations re-resolve the
-- actor from `auth.uid()`, re-check the membership and the capability, and
-- write the audit and event rows in the same transaction as the state
-- change.
--
-- Reading and posting need `channels.read`, which every production member
-- holds. Managing the channels needs `channels.manage`, which only an owner
-- and a producer hold. Posting in an `ANNOUNCEMENTS` channel additionally
-- needs `channels.manage`, so an announcements channel stays write-once for
-- the members.
--
-- A message can only be edited or deleted by its author. The database never
-- trusts a caller-supplied author.

-- Channels ------------------------------------------------------------------

create or replace function private.create_channel(
  target_production_id uuid,
  new_name text,
  new_description text,
  new_channel_type public.channel_type
)
returns public.channels
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_channel public.channels;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.manage') then
    raise exception 'You do not have permission to manage the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_name is null or char_length(btrim(new_name)) < 2 then
    raise exception 'The channel name must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is not null and char_length(btrim(new_description)) > 500 then
    raise exception 'The channel description must be 500 characters or less.'
      using errcode = 'check_violation';
  end if;

  insert into public.channels (
    production_id,
    name,
    description,
    channel_type,
    created_by
  )
  values (
    target_production_id,
    btrim(new_name),
    nullif(btrim(new_description), ''),
    coalesce(new_channel_type, 'GENERAL'::public.channel_type),
    current_user_id
  )
  returning * into created_channel;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'channel.created',
    'channel',
    created_channel.id,
    jsonb_build_object('name', created_channel.name)
  );

  return created_channel;
end;
$$;

create or replace function public.create_channel(
  target_production_id uuid,
  new_name text,
  new_description text,
  new_channel_type public.channel_type
)
returns public.channels
language sql
security invoker
set search_path = ''
as $$
  select private.create_channel(
    target_production_id,
    new_name,
    new_description,
    new_channel_type
  );
$$;

create or replace function private.update_channel(
  target_production_id uuid,
  target_channel_id uuid,
  new_name text,
  new_description text,
  new_channel_type public.channel_type
)
returns public.channels
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_channel public.channels;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.manage') then
    raise exception 'You do not have permission to manage the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_name is null or char_length(btrim(new_name)) < 2 then
    raise exception 'The channel name must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is not null and char_length(btrim(new_description)) > 500 then
    raise exception 'The channel description must be 500 characters or less.'
      using errcode = 'check_violation';
  end if;

  update public.channels
  set name = btrim(new_name),
      description = nullif(btrim(new_description), ''),
      channel_type = coalesce(new_channel_type, channel_type)
  where id = target_channel_id
    and production_id = target_production_id
  returning * into updated_channel;

  if updated_channel.id is null then
    raise exception 'The channel was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'channel.updated',
    'channel',
    updated_channel.id,
    jsonb_build_object('name', updated_channel.name)
  );

  return updated_channel;
end;
$$;

create or replace function public.update_channel(
  target_production_id uuid,
  target_channel_id uuid,
  new_name text,
  new_description text,
  new_channel_type public.channel_type
)
returns public.channels
language sql
security invoker
set search_path = ''
as $$
  select private.update_channel(
    target_production_id,
    target_channel_id,
    new_name,
    new_description,
    new_channel_type
  );
$$;

create or replace function private.delete_channel(
  target_production_id uuid,
  target_channel_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_channel_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.manage') then
    raise exception 'You do not have permission to manage the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.channels
  where id = target_channel_id
    and production_id = target_production_id
  returning id into deleted_channel_id;

  if deleted_channel_id is null then
    raise exception 'The channel was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'channel.deleted',
    'channel',
    deleted_channel_id,
    jsonb_build_object('channelId', deleted_channel_id)
  );

  return deleted_channel_id;
end;
$$;

create or replace function public.delete_channel(
  target_production_id uuid,
  target_channel_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_channel(
    target_production_id,
    target_channel_id
  );
$$;

-- Messages ------------------------------------------------------------------

-- Resolve the channel and check that the caller may post in it. Every posting
-- path goes through this helper, so the announcements rule is applied in one
-- place.
create or replace function private.assert_can_post_in_channel(
  target_production_id uuid,
  target_channel_id uuid
)
returns public.channel_type
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  target_channel_type public.channel_type;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.read') then
    raise exception 'You do not have permission to read the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  select channel.channel_type into target_channel_type
  from public.channels channel
  where channel.id = target_channel_id
    and channel.production_id = target_production_id;

  if target_channel_type is null then
    raise exception 'The channel was not found.' using errcode = 'no_data_found';
  end if;

  if target_channel_type = 'ANNOUNCEMENTS'
    and not private.role_has_capability(actor_role, 'channels.manage') then
    raise exception 'Only a producer can post in an announcements channel.'
      using errcode = 'insufficient_privilege';
  end if;

  return target_channel_type;
end;
$$;

create or replace function private.create_message(
  target_production_id uuid,
  target_channel_id uuid,
  new_body text
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_message public.messages;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  perform private.assert_can_post_in_channel(
    target_production_id,
    target_channel_id
  );

  if new_body is null or char_length(btrim(new_body)) = 0 then
    raise exception 'The message must not be empty.'
      using errcode = 'check_violation';
  end if;

  insert into public.messages (
    channel_id,
    production_id,
    author_id,
    body
  )
  values (
    target_channel_id,
    target_production_id,
    current_user_id,
    btrim(new_body)
  )
  returning * into created_message;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'message.created',
    'message',
    created_message.id,
    jsonb_build_object(
      'channelId', created_message.channel_id,
      'parentMessageId', created_message.parent_message_id
    )
  );

  return created_message;
end;
$$;

create or replace function public.create_message(
  target_production_id uuid,
  target_channel_id uuid,
  new_body text
)
returns public.messages
language sql
security invoker
set search_path = ''
as $$
  select private.create_message(
    target_production_id,
    target_channel_id,
    new_body
  );
$$;

create or replace function private.reply_to_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid,
  new_body text
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_message public.messages;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  perform private.assert_can_post_in_channel(
    target_production_id,
    target_channel_id
  );

  -- A thread has exactly two levels: a root message and its replies. The
  -- parent therefore has to be a root message of the same channel.
  if not exists (
    select 1
    from public.messages parent
    where parent.id = target_message_id
      and parent.channel_id = target_channel_id
      and parent.production_id = target_production_id
      and parent.parent_message_id is null
  ) then
    raise exception 'The message was not found.' using errcode = 'no_data_found';
  end if;

  if new_body is null or char_length(btrim(new_body)) = 0 then
    raise exception 'The message must not be empty.'
      using errcode = 'check_violation';
  end if;

  insert into public.messages (
    channel_id,
    production_id,
    author_id,
    body,
    parent_message_id
  )
  values (
    target_channel_id,
    target_production_id,
    current_user_id,
    btrim(new_body),
    target_message_id
  )
  returning * into created_message;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'message.created',
    'message',
    created_message.id,
    jsonb_build_object(
      'channelId', created_message.channel_id,
      'parentMessageId', created_message.parent_message_id
    )
  );

  return created_message;
end;
$$;

create or replace function public.reply_to_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid,
  new_body text
)
returns public.messages
language sql
security invoker
set search_path = ''
as $$
  select private.reply_to_message(
    target_production_id,
    target_channel_id,
    target_message_id,
    new_body
  );
$$;

create or replace function private.update_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid,
  new_body text
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_author_id uuid;
  updated_message public.messages;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.read') then
    raise exception 'You do not have permission to read the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  select message.author_id into existing_author_id
  from public.messages message
  where message.id = target_message_id
    and message.channel_id = target_channel_id
    and message.production_id = target_production_id;

  if existing_author_id is null then
    raise exception 'The message was not found.' using errcode = 'no_data_found';
  end if;

  if existing_author_id <> current_user_id then
    raise exception 'You can only change your own messages.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_body is null or char_length(btrim(new_body)) = 0 then
    raise exception 'The message must not be empty.'
      using errcode = 'check_violation';
  end if;

  update public.messages
  set body = btrim(new_body),
      edited_at = clock_timestamp()
  where id = target_message_id
    and channel_id = target_channel_id
    and production_id = target_production_id
  returning * into updated_message;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'message.updated',
    'message',
    updated_message.id,
    jsonb_build_object('channelId', updated_message.channel_id)
  );

  return updated_message;
end;
$$;

create or replace function public.update_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid,
  new_body text
)
returns public.messages
language sql
security invoker
set search_path = ''
as $$
  select private.update_message(
    target_production_id,
    target_channel_id,
    target_message_id,
    new_body
  );
$$;

create or replace function private.delete_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_author_id uuid;
  deleted_message_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'channels.read') then
    raise exception 'You do not have permission to read the channels.'
      using errcode = 'insufficient_privilege';
  end if;

  select message.author_id into existing_author_id
  from public.messages message
  where message.id = target_message_id
    and message.channel_id = target_channel_id
    and message.production_id = target_production_id;

  if existing_author_id is null then
    raise exception 'The message was not found.' using errcode = 'no_data_found';
  end if;

  if existing_author_id <> current_user_id then
    raise exception 'You can only change your own messages.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.messages
  where id = target_message_id
    and channel_id = target_channel_id
    and production_id = target_production_id
  returning id into deleted_message_id;

  if deleted_message_id is null then
    raise exception 'The message was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'message.deleted',
    'message',
    deleted_message_id,
    jsonb_build_object('channelId', target_channel_id)
  );

  return deleted_message_id;
end;
$$;

create or replace function public.delete_message(
  target_production_id uuid,
  target_channel_id uuid,
  target_message_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_message(
    target_production_id,
    target_channel_id,
    target_message_id
  );
$$;
