-- Phase 4: Granting permissions and RLS for the edit workflow
alter table public.edit_entries enable row level security;

revoke all on table public.edit_entries from anon, authenticated;

grant select on table public.edit_entries to authenticated;

create policy edit_entries_select_authorized
  on public.edit_entries
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'edit.read')));

-- Add publication for Realtime
alter publication supabase_realtime add table public.edit_entries;

-- Grant execution to public wrappers
revoke all on function public.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function public.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function public.delete_edit_entry(uuid, uuid) from public, anon;

grant execute on function public.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function public.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function public.delete_edit_entry(uuid, uuid) to authenticated;

-- The private implementations are called through the public wrappers, but the
-- wrappers are security invoker, so the authenticated role also needs execute
-- on the private functions.
revoke all on function private.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function private.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) from public, anon;
revoke all on function private.delete_edit_entry(uuid, uuid) from public, anon;

grant execute on function private.create_edit_entry(uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function private.update_edit_entry(uuid, uuid, uuid, uuid, public.edit_entry_status, text, integer, text, text, text, text, text, text) to authenticated;
grant execute on function private.delete_edit_entry(uuid, uuid) to authenticated;
