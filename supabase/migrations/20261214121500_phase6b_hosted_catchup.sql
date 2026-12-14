-- Phase 6B hosted catch-up
--
-- The hosted project (musvexzjhqvbjvanpaus) has not received Phase 6B yet, so
-- this migration replays the complete Phase 6B schema, RPCs, grants, and
-- realtime publication membership. Every statement is idempotent (a `do` block
-- for the enums, `if not exists` for the tables and indexes, `create or replace`
-- for the functions, drop/create for the policies), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261214120000_phase6b_notification_workflow.sql
--   20261214120500_phase6b_notification_rpcs.sql
--   20261214121000_phase6b_notification_grants.sql
--
-- The function bodies are byte-identical to the source migrations.

-- ---------------------------------------------------------------------------
-- Replay 1/3: 20261214120000_phase6b_notification_workflow.sql
-- ---------------------------------------------------------------------------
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
do $$
begin
  create type public.notification_kind as enum (
  'MESSAGE',
  'UNIT_ALERT'
  );
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  create type public.alert_severity as enum (
  'INFO',
  'WARNING',
  'CRITICAL'
  );
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  create type public.push_platform as enum (
  'IOS',
  'ANDROID'
  );
exception
  when duplicate_object then null;
end;
$$;

-- The broadcast alerts of a production.
create table if not exists public.unit_alerts (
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
create table if not exists public.notification_preferences (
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
create table if not exists public.notifications (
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
create table if not exists public.push_tokens (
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
create index if not exists unit_alerts_production_created_idx
  on public.unit_alerts (production_id, created_at desc);
create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_recipient_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;
create index if not exists notifications_production_idx
  on public.notifications (production_id);
create index if not exists notification_preferences_user_idx
  on public.notification_preferences (user_id);
create index if not exists push_tokens_user_idx
  on public.push_tokens (user_id);

-- Triggers
-- The preference and the push-token rows carry an `updated_at` column, so
-- they reuse the communication timestamp helper.
drop trigger if exists notification_preferences_set_updated_at on public.notification_preferences;
create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_communication_updated_at();

drop trigger if exists push_tokens_set_updated_at on public.push_tokens;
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

drop trigger if exists messages_deliver_notifications on public.messages;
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

-- ---------------------------------------------------------------------------
-- Replay 2/3: 20261214120500_phase6b_notification_rpcs.sql
-- ---------------------------------------------------------------------------
-- Phase 6B: Notification RPCs
--
-- Every mutation is a private `security definer` implementation behind a
-- public `security invoker` wrapper. The implementations re-resolve the actor
-- from `auth.uid()`, re-check the membership and the capability, and write
-- the audit rows in the same transaction as the state change.
--
-- Reading the inbox and the preferences needs nothing but the membership:
-- the inbox of a member belongs to that member. Sending a unit alert needs
-- `alerts.manage`, which only an owner and a producer hold.
--
-- A push token is registered and removed by its owner only. The token itself
-- is a credential that can address the device, so it is never readable by
-- another member.

-- Unit alerts ----------------------------------------------------------------

create or replace function private.create_unit_alert(
  target_production_id uuid,
  alert_title text,
  alert_body text,
  alert_severity public.alert_severity
)
returns public.unit_alerts
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_alert public.unit_alerts;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'alerts.manage') then
    raise exception 'You do not have permission to send unit alerts.'
      using errcode = 'insufficient_privilege';
  end if;

  if alert_title is null or char_length(btrim(alert_title)) = 0 then
    raise exception 'The alert title must not be empty.'
      using errcode = 'check_violation';
  end if;

  if alert_body is null or char_length(btrim(alert_body)) = 0 then
    raise exception 'The alert body must not be empty.'
      using errcode = 'check_violation';
  end if;

  insert into public.unit_alerts (
    production_id,
    title,
    body,
    severity,
    created_by
  )
  values (
    target_production_id,
    btrim(alert_title),
    btrim(alert_body),
    coalesce(alert_severity, 'INFO'::public.alert_severity),
    current_user_id
  )
  returning * into created_alert;

  -- The alert reaches every other member that wants unit alerts in the app.
  -- The preferences are read here, so they are respected at the moment the
  -- alert is raised.
  insert into public.notifications (
    production_id,
    recipient_id,
    actor_id,
    kind,
    unit_alert_id,
    title,
    body
  )
  select
    created_alert.production_id,
    member.user_id,
    current_user_id,
    'UNIT_ALERT'::public.notification_kind,
    created_alert.id,
    created_alert.title,
    left(created_alert.body, 200)
  from public.production_members member
  where member.production_id = created_alert.production_id
    and member.user_id <> current_user_id
    and coalesce(
      (
        select preference.in_app_notifications
          and preference.unit_alert_notifications
        from public.notification_preferences preference
        where preference.user_id = member.user_id
          and preference.production_id = created_alert.production_id
      ),
      true
    )
  on conflict do nothing;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'unit_alert.created',
    'unit_alert',
    created_alert.id,
    jsonb_build_object(
      'title', created_alert.title,
      'severity', created_alert.severity
    )
  );

  return created_alert;
end;
$$;

create or replace function public.create_unit_alert(
  target_production_id uuid,
  alert_title text,
  alert_body text,
  alert_severity public.alert_severity
)
returns public.unit_alerts
language sql
security invoker
set search_path = ''
as $$
  select private.create_unit_alert(
    target_production_id,
    alert_title,
    alert_body,
    alert_severity
  );
$$;

-- Notifications --------------------------------------------------------------

create or replace function private.mark_notification_read(
  target_production_id uuid,
  target_notification_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  updated_notification_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  -- The recipient is read from the stored row, so a caller can only mark a
  -- notification of their own inbox as read.
  update public.notifications
  set read_at = coalesce(read_at, clock_timestamp())
  where id = target_notification_id
    and production_id = target_production_id
    and recipient_id = current_user_id
  returning id into updated_notification_id;

  if updated_notification_id is null then
    raise exception 'The notification was not found.' using errcode = 'no_data_found';
  end if;

  return updated_notification_id;
end;
$$;

create or replace function public.mark_notification_read(
  target_production_id uuid,
  target_notification_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.mark_notification_read(
    target_production_id,
    target_notification_id
  );
$$;

create or replace function private.mark_all_notifications_read(
  target_production_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  affected_count integer := 0;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  update public.notifications
  set read_at = clock_timestamp()
  where production_id = target_production_id
    and recipient_id = current_user_id
    and read_at is null;

  get diagnostics affected_count = row_count;

  return affected_count;
end;
$$;

create or replace function public.mark_all_notifications_read(
  target_production_id uuid
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.mark_all_notifications_read(target_production_id);
$$;

-- Notification preferences ---------------------------------------------------

create or replace function private.upsert_notification_preferences(
  target_production_id uuid,
  new_message_notifications boolean,
  new_unit_alert_notifications boolean,
  new_push_notifications boolean,
  new_in_app_notifications boolean
)
returns public.notification_preferences
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  updated_preferences public.notification_preferences;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  -- The preferences belong to the caller, so the only requirement is the
  -- membership of the production.
  if not exists (
    select 1
    from public.production_members member
    where member.production_id = target_production_id
      and member.user_id = current_user_id
  ) then
    raise exception 'You do not have permission to change these preferences.'
      using errcode = 'insufficient_privilege';
  end if;

  insert into public.notification_preferences (
    user_id,
    production_id,
    message_notifications,
    unit_alert_notifications,
    push_notifications,
    in_app_notifications
  )
  values (
    current_user_id,
    target_production_id,
    coalesce(new_message_notifications, true),
    coalesce(new_unit_alert_notifications, true),
    coalesce(new_push_notifications, true),
    coalesce(new_in_app_notifications, true)
  )
  on conflict (user_id, production_id) do update
  set message_notifications = excluded.message_notifications,
      unit_alert_notifications = excluded.unit_alert_notifications,
      push_notifications = excluded.push_notifications,
      in_app_notifications = excluded.in_app_notifications,
      updated_at = clock_timestamp()
  returning * into updated_preferences;

  return updated_preferences;
end;
$$;

create or replace function public.upsert_notification_preferences(
  target_production_id uuid,
  new_message_notifications boolean,
  new_unit_alert_notifications boolean,
  new_push_notifications boolean,
  new_in_app_notifications boolean
)
returns public.notification_preferences
language sql
security invoker
set search_path = ''
as $$
  select private.upsert_notification_preferences(
    target_production_id,
    new_message_notifications,
    new_unit_alert_notifications,
    new_push_notifications,
    new_in_app_notifications
  );
$$;

-- Push tokens ---------------------------------------------------------------

create or replace function private.register_push_token(
  new_token text,
  new_platform public.push_platform,
  new_device_name text
)
returns public.push_tokens
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  registered_token public.push_tokens;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  if new_token is null or char_length(btrim(new_token)) < 8 then
    raise exception 'The push token is not valid.'
      using errcode = 'check_violation';
  end if;

  -- A device that signs in as another user hands its token over: the token
  -- is unique, so the existing row is re-assigned to the current user.
  insert into public.push_tokens (
    user_id,
    token,
    platform,
    device_name,
    last_seen_at
  )
  values (
    current_user_id,
    btrim(new_token),
    coalesce(new_platform, 'ANDROID'::public.push_platform),
    nullif(btrim(new_device_name), ''),
    clock_timestamp()
  )
  on conflict (token) do update
  set user_id = excluded.user_id,
      platform = excluded.platform,
      device_name = excluded.device_name,
      updated_at = clock_timestamp(),
      last_seen_at = clock_timestamp()
  returning * into registered_token;

  return registered_token;
end;
$$;

create or replace function public.register_push_token(
  new_token text,
  new_platform public.push_platform,
  new_device_name text
)
returns public.push_tokens
language sql
security invoker
set search_path = ''
as $$
  select private.register_push_token(
    new_token,
    new_platform,
    new_device_name
  );
$$;

create or replace function private.delete_push_token(
  target_push_token_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  deleted_token_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  -- The owner is read from the stored row, so a caller can only remove a
  -- token of their own devices.
  delete from public.push_tokens
  where id = target_push_token_id
    and user_id = current_user_id
  returning id into deleted_token_id;

  if deleted_token_id is null then
    raise exception 'The push token was not found.' using errcode = 'no_data_found';
  end if;

  return deleted_token_id;
end;
$$;

create or replace function public.delete_push_token(
  target_push_token_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_push_token(target_push_token_id);
$$;

-- ---------------------------------------------------------------------------
-- Replay 3/3: 20261214121000_phase6b_notification_grants.sql
-- ---------------------------------------------------------------------------
-- Phase 6B: Notification grants and RLS
--
-- RLS -----------------------------------------------------------------------

-- The inbox of a member belongs to that member. The policy does not depend
-- on a capability: a notification is personal, and the recipient decides
-- what is in it.
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own
  on public.notifications
  for select
  to authenticated
  using (recipient_id = (select auth.uid()));

-- The preferences belong to their owner, and the push tokens belong to the
-- device that registered them. A push token can address the device, so it is
-- never readable by another member.
drop policy if exists notification_preferences_select_own
  on public.notification_preferences;
create policy notification_preferences_select_own
  on public.notification_preferences
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists push_tokens_select_own on public.push_tokens;
create policy push_tokens_select_own
  on public.push_tokens
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- The unit alerts of a production are readable by the members of that
-- production, with the same capability the channels use.
drop policy if exists unit_alerts_select_authorized on public.unit_alerts;
create policy unit_alerts_select_authorized
  on public.unit_alerts
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'channels.read')));

revoke all on table public.notifications from anon, authenticated;
revoke all on table public.notification_preferences from anon, authenticated;
revoke all on table public.unit_alerts from anon, authenticated;
revoke all on table public.push_tokens from anon, authenticated;

grant select on table public.notifications to authenticated;
grant select on table public.notification_preferences to authenticated;
grant select on table public.unit_alerts to authenticated;
grant select on table public.push_tokens to authenticated;

-- The server-only service role reads the rows of the push dispatcher. The
-- default privileges of the project grant the service role only DELETE,
-- TRUNCATE, REFERENCES, and TRIGGER on a table, so the dispatcher needs the
-- privileges it uses named explicitly. The role bypasses the row-level
-- security, and it never leaves the server.
grant select, update on table public.notifications to service_role;
grant select on table public.notification_preferences to service_role;
grant select, delete on table public.push_tokens to service_role;

-- Function grants -----------------------------------------------------------
-- The public wrappers are security invoker, so `authenticated` also needs
-- EXECUTE on the private implementations they call.

revoke all on function private.create_unit_alert(uuid, text, text, public.alert_severity) from public, anon;
revoke all on function private.mark_notification_read(uuid, uuid) from public, anon;
revoke all on function private.mark_all_notifications_read(uuid) from public, anon;
revoke all on function private.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean) from public, anon;
revoke all on function private.register_push_token(text, public.push_platform, text) from public, anon;
revoke all on function private.delete_push_token(uuid) from public, anon;
revoke all on function private.deliver_message_notifications() from public, anon;

revoke all on function public.create_unit_alert(uuid, text, text, public.alert_severity) from public, anon;
revoke all on function public.mark_notification_read(uuid, uuid) from public, anon;
revoke all on function public.mark_all_notifications_read(uuid) from public, anon;
revoke all on function public.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean) from public, anon;
revoke all on function public.register_push_token(text, public.push_platform, text) from public, anon;
revoke all on function public.delete_push_token(uuid) from public, anon;

grant execute on function private.create_unit_alert(uuid, text, text, public.alert_severity) to authenticated;
grant execute on function private.mark_notification_read(uuid, uuid) to authenticated;
grant execute on function private.mark_all_notifications_read(uuid) to authenticated;
grant execute on function private.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function private.register_push_token(text, public.push_platform, text) to authenticated;
grant execute on function private.delete_push_token(uuid) to authenticated;

grant execute on function public.create_unit_alert(uuid, text, text, public.alert_severity) to authenticated;
grant execute on function public.mark_notification_read(uuid, uuid) to authenticated;
grant execute on function public.mark_all_notifications_read(uuid) to authenticated;
grant execute on function public.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.register_push_token(text, public.push_platform, text) to authenticated;
grant execute on function public.delete_push_token(uuid) to authenticated;

-- Realtime publication ------------------------------------------------------
-- The inbox of a member is published, so an authorized member receives the
-- live notifications of the production. The RLS select policy above still
-- applies to every realtime subscriber, so a member only receives the
-- notifications of their own inbox.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
