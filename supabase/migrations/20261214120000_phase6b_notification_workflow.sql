-- Phase 6B: Notification workflow (notifications, preferences, unit alerts,
-- push tokens)
-- Dependencies: public.productions, public.channels, public.messages
--
-- A notification is a personal inbox entry. It belongs to exactly one
-- recipient, is scoped to the production it was raised in, and records the
-- actor that caused it. A notification is either a message notification
-- (raised by the delivery trigger when a message is posted) or a unit alert
-- notification (raised when a producer broadcasts a unit-wide alert).
--
-- A notification preference row belongs to one member and one production and
-- decides which kinds of notification the member receives in the app and on
-- the device. A member without a preference row receives everything, so the
-- default is "everything on".
--
-- A push token is a device registration. It belongs to exactly one user and
-- is never readable by another user: the token itself is a credential that
-- can address the device.
--
-- A unit alert is the durable record of a broadcast. The alert row keeps who
-- sent it and when; the fan-out to the members is stored as one notification
-- per member.

-- Enums
create type public.notification_kind as enum (
  'MESSAGE',
  'UNIT_ALERT'
);

create type public.alert_severity as enum (
  'INFO',
  'WARNING',
  'CRITICAL'
);

create type public.push_platform as enum (
  'IOS',
  'ANDROID'
);

-- The broadcast alerts of a production.
create table public.unit_alerts (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  severity public.alert_severity not null default 'INFO',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, production_id)
);

-- The notification preferences of a member, per production.
create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  production_id uuid not null references public.productions (id) on delete cascade,
  message_notifications boolean not null default true,
  unit_alert_notifications boolean not null default true,
  push_notifications boolean not null default true,
  in_app_notifications boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, production_id)
);

-- The personal notification inbox of a member.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind public.notification_kind not null,
  channel_id uuid references public.channels (id) on delete cascade,
  message_id uuid references public.messages (id) on delete cascade,
  unit_alert_id uuid references public.unit_alerts (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  read_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, production_id),
  -- A message raises at most one notification per recipient.
  unique (recipient_id, message_id),
  -- A unit alert raises at most one notification per recipient.
  unique (recipient_id, unit_alert_id)
);

-- The device push registrations of a user.
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  platform public.push_platform not null,
  device_name text check (
    device_name is null or char_length(btrim(device_name)) <= 120
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- Indexes
create index unit_alerts_production_created_idx
  on public.unit_alerts (production_id, created_at desc);
create index notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index notifications_recipient_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;
create index notifications_production_idx
  on public.notifications (production_id);
create index notification_preferences_user_idx
  on public.notification_preferences (user_id);
create index push_tokens_user_idx
  on public.push_tokens (user_id);

-- Triggers
-- The preference and the push-token rows carry an `updated_at` column, so
-- they reuse the communication timestamp helper.
create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_communication_updated_at();

create trigger push_tokens_set_updated_at
  before update on public.push_tokens
  for each row execute function private.set_communication_updated_at();

-- A message raises a notification for every other member of the production
-- that wants message notifications in the app. The preferences are read here,
-- so they are respected at the moment the notification is raised instead of
-- being filtered later by the client.
--
-- The trigger runs inside the posting transaction, so the notification and
-- the message are committed together.
create or replace function private.deliver_message_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (
    production_id,
    recipient_id,
    actor_id,
    kind,
    channel_id,
    message_id,
    title,
    body
  )
  select
    new.production_id,
    member.user_id,
    new.author_id,
    'MESSAGE'::public.notification_kind,
    new.channel_id,
    new.id,
    coalesce(
      'Message in #' || (
        select channel.name
        from public.channels channel
        where channel.id = new.channel_id
      ),
      'Message in a channel'
    ),
    left(new.body, 200)
  from public.production_members member
  where member.production_id = new.production_id
    and member.user_id <> new.author_id
    and coalesce(
      (
        select preference.in_app_notifications
          and preference.message_notifications
        from public.notification_preferences preference
        where preference.user_id = member.user_id
          and preference.production_id = new.production_id
      ),
      true
    )
  on conflict do nothing;

  return new;
end;
$$;

create trigger messages_deliver_notifications
  after insert on public.messages
  for each row execute function private.deliver_message_notifications();

-- RLS & Grants (to be handled in the final grant block)
alter table public.unit_alerts enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
-- The notifications reference the messages and the unit alerts, so they are
-- removed first.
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

  -- Notifications reference the messages and the unit alerts, so they are
  -- removed first
  delete from public.notifications where production_id = old.id;
  delete from public.unit_alerts where production_id = old.id;
  delete from public.notification_preferences where production_id = old.id;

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
