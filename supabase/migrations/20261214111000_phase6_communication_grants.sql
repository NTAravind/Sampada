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
