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
create type public.channel_type as enum (
  'GENERAL',
  'ANNOUNCEMENTS'
);

-- The conversation spaces of a production.
create table public.channels (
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
create unique index channels_production_name_key
  on public.channels (production_id, lower(btrim(name)));

-- The posts of a channel. `parent_message_id` is null for a root message and
-- points at the root message of its thread for a reply.
--
-- The composite foreign key `(parent_message_id, channel_id)` enforces that a
-- reply always belongs to the same channel as its parent, so a reply can
-- never be attached across channels.
create table public.messages (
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
create index channels_production_updated_idx
  on public.channels (production_id, updated_at desc);
create index messages_channel_created_idx
  on public.messages (channel_id, created_at desc);
create index messages_parent_created_idx
  on public.messages (parent_message_id, created_at);
create index messages_production_idx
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

create trigger channels_set_updated_at
  before update on public.channels
  for each row execute function private.set_communication_updated_at();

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
