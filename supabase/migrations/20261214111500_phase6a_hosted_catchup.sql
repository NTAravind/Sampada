-- Phase 6A hosted catch-up
--
-- The hosted project (musvexzjhqhbjvanpaus) has not received Phase 6A yet, so
-- this migration replays the complete Phase 6A schema, RPCs, grants, and
-- realtime publication membership. Every statement is idempotent (a `do` block
-- for the enum, `if not exists` for the tables and indexes, `create or replace`
-- for the functions, drop/create for the policies), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261214110000_phase6_communication_workflow.sql
--   20261214110500_phase6_communication_rpcs.sql
--   20261214111000_phase6_communication_grants.sql
--
-- The function bodies are byte-identical to the source migrations.

-- ---------------------------------------------------------------------------
-- Replay 1/3: 20261214110000_phase6_communication_workflow.sql
-- ---------------------------------------------------------------------------
-- Phase 6A: Communication (channels, messages, threads)
-- Dependencies: public.productions
--
-- A channel is a production-scoped conversation space. A message is a post in
-- a channel; a reply is a message whose `parent_message_id` points at a root
-- message of the same channel. The thread of a root message is therefore its
-- root plus its replies, and a reply can never carry replies of its own.
--
-- The channel type decides who may post. A `GENERAL` channel accepts a post
-- from every member that can read the channel. An `ANNOUNCEMENTS` channel is
-- write-once for the members: only a caller that holds `channels.manage` may
-- post there.

-- Enums
do $$
begin
  create type public.channel_type as enum (
  'GENERAL',
  'ANNOUNCEMENTS'
  );
exception
  when duplicate_object then null;
end;
$$;

-- The conversation spaces of a production.
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text check (
    description is null or char_length(btrim(description)) <= 500
  ),
  channel_type public.channel_type not null default 'GENERAL',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id)
);

-- The name of a channel is unique inside its production, compared without
-- case and without surrounding whitespace.
create unique index if not exists channels_production_name_key
  on public.channels (production_id, lower(btrim(name)));

-- The posts of a channel. `parent_message_id` is null for a root message and
-- points at the root message of its thread for a reply.
--
-- The composite foreign key `(parent_message_id, channel_id)` enforces that a
-- reply always belongs to the same channel as its parent, so a reply can
-- never be attached across channels.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null,
  production_id uuid not null references public.productions (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  parent_message_id uuid,
  reply_count integer not null default 0 check (reply_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited_at timestamptz,
  unique (id, production_id),
  unique (id, channel_id),
  foreign key (channel_id, production_id)
    references public.channels (id, production_id) on delete cascade,
  foreign key (parent_message_id, channel_id)
    references public.messages (id, channel_id) on delete cascade
);

-- Indexes
create index if not exists channels_production_updated_idx
  on public.channels (production_id, updated_at desc);
create index if not exists messages_channel_created_idx
  on public.messages (channel_id, created_at desc);
create index if not exists messages_parent_created_idx
  on public.messages (parent_message_id, created_at);
create index if not exists messages_production_idx
  on public.messages (production_id);

-- Triggers
-- A message is edited by a short request, so the timestamp has to reflect the
-- moment of the update rather than the moment the transaction began.
create or replace function private.set_communication_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

drop trigger if exists channels_set_updated_at on public.channels;
create trigger channels_set_updated_at
  before update on public.channels
  for each row execute function private.set_communication_updated_at();

drop trigger if exists messages_set_updated_at on public.messages;
create trigger messages_set_updated_at
  before update on public.messages
  for each row execute function private.set_communication_updated_at();

-- The reply count of a root message is maintained by the database rather than
-- by the application, so a reply cannot drift from the replies it counts.
create or replace function private.maintain_message_reply_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.parent_message_id is not null then
      update public.messages
      set reply_count = reply_count + 1
      where id = new.parent_message_id
        and production_id = new.production_id;
    end if;

    return new;
  end if;

  if old.parent_message_id is not null then
    update public.messages
    set reply_count = greatest(reply_count - 1, 0)
    where id = old.parent_message_id
      and production_id = old.production_id;
  end if;

  return old;
end;
$$;

drop trigger if exists messages_maintain_reply_count on public.messages;
create trigger messages_maintain_reply_count
  after insert or delete on public.messages
  for each row execute function private.maintain_message_reply_count();

-- RLS & Grants (to be handled in the final grant block)
alter table public.channels enable row level security;
alter table public.messages enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
-- The messages cascade from their channel, but the cleanup path deletes the
-- operational rows explicitly so the order stays readable and does not
-- depend on the cascade timing.
create or replace function private.cleanup_phase2_on_production_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Delete edit entries first (FK constraints: edit_entries.shot_id -> shots.id)
  delete from public.edit_entries where production_id = old.id;
  -- Delete takes first (FK constraint: takes.shot_id -> shots.id)
  delete from public.takes where production_id = old.id;
  -- Then shots, before the Phase 2 cleanup removes scenes
  delete from public.shots where production_id = old.id;

  -- Expense claims reference departments, so they are removed first
  delete from public.expense_claims where production_id = old.id;
  delete from public.departments where production_id = old.id;
  delete from public.production_budgets where production_id = old.id;

  -- Moodboard cards reference their board, so they are removed first
  delete from public.moodboard_cards where production_id = old.id;
  delete from public.moodboards where production_id = old.id;

  -- Messages reference their channel, so they are removed first
  delete from public.messages where production_id = old.id;
  delete from public.channels where production_id = old.id;

  delete from public.call_sheet_scenes where production_id = old.id;
  delete from public.call_sheet_crew where production_id = old.id;
  delete from public.call_sheet_cast where production_id = old.id;
  delete from public.call_sheets where production_id = old.id;
  delete from public.tasks where production_id = old.id;
  delete from public.casting_actors where production_id = old.id;
  delete from public.crew_members where production_id = old.id;
  delete from public.scenes where production_id = old.id;
  delete from public.task_categories where production_id = old.id;
  return old;
end;
$$;

-- ---------------------------------------------------------------------------
-- Replay 2/3: 20261214110500_phase6_communication_rpcs.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Replay 3/3: 20261214111000_phase6_communication_grants.sql
-- ---------------------------------------------------------------------------
-- Phase 6A: Communication grants and RLS
--
-- RLS -----------------------------------------------------------------------

-- Every member of a production can read the channels and the messages of
-- that production. The capability check is the same one the API applies, so
-- a member that lost access to the production loses the rows as well.
drop policy if exists channels_select_authorized on public.channels;
create policy channels_select_authorized
  on public.channels
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'channels.read')));

drop policy if exists messages_select_authorized on public.messages;
create policy messages_select_authorized
  on public.messages
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'channels.read')));

revoke all on table public.channels from anon, authenticated;
revoke all on table public.messages from anon, authenticated;

grant select on table public.channels to authenticated;
grant select on table public.messages to authenticated;

-- Function grants -----------------------------------------------------------
-- The public wrappers are security invoker, so `authenticated` also needs
-- EXECUTE on the private implementations they call.

revoke all on function private.create_channel(uuid, text, text, public.channel_type) from public, anon;
revoke all on function private.update_channel(uuid, uuid, text, text, public.channel_type) from public, anon;
revoke all on function private.delete_channel(uuid, uuid) from public, anon;
revoke all on function private.assert_can_post_in_channel(uuid, uuid) from public, anon;
revoke all on function private.create_message(uuid, uuid, text) from public, anon;
revoke all on function private.reply_to_message(uuid, uuid, uuid, text) from public, anon;
revoke all on function private.update_message(uuid, uuid, uuid, text) from public, anon;
revoke all on function private.delete_message(uuid, uuid, uuid) from public, anon;

revoke all on function public.create_channel(uuid, text, text, public.channel_type) from public, anon;
revoke all on function public.update_channel(uuid, uuid, text, text, public.channel_type) from public, anon;
revoke all on function public.delete_channel(uuid, uuid) from public, anon;
revoke all on function public.create_message(uuid, uuid, text) from public, anon;
revoke all on function public.reply_to_message(uuid, uuid, uuid, text) from public, anon;
revoke all on function public.update_message(uuid, uuid, uuid, text) from public, anon;
revoke all on function public.delete_message(uuid, uuid, uuid) from public, anon;

grant execute on function private.create_channel(uuid, text, text, public.channel_type) to authenticated;
grant execute on function private.update_channel(uuid, uuid, text, text, public.channel_type) to authenticated;
grant execute on function private.delete_channel(uuid, uuid) to authenticated;
grant execute on function private.create_message(uuid, uuid, text) to authenticated;
grant execute on function private.reply_to_message(uuid, uuid, uuid, text) to authenticated;
grant execute on function private.update_message(uuid, uuid, uuid, text) to authenticated;
grant execute on function private.delete_message(uuid, uuid, uuid) to authenticated;

grant execute on function public.create_channel(uuid, text, text, public.channel_type) to authenticated;
grant execute on function public.update_channel(uuid, uuid, text, text, public.channel_type) to authenticated;
grant execute on function public.delete_channel(uuid, uuid) to authenticated;
grant execute on function public.create_message(uuid, uuid, text) to authenticated;
grant execute on function public.reply_to_message(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.update_message(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.delete_message(uuid, uuid, uuid) to authenticated;

-- Realtime publication ------------------------------------------------------
-- The channels and the messages of a production are published, so an
-- authorized member receives the live updates of the conversation. The RLS
-- select policies above still apply to every realtime subscriber.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'channels'
  ) then
    alter publication supabase_realtime add table public.channels;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
