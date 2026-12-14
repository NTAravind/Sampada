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
