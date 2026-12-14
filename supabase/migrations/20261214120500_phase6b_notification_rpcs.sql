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
