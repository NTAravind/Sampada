-- Granting permissions and RLS
alter table public.shots enable row level security;
alter table public.takes enable row level security;

revoke all on table public.shots from anon, authenticated;
revoke all on table public.takes from anon, authenticated;

grant select on table public.shots to authenticated;
grant select on table public.takes to authenticated;

create policy shots_select_authorized
  on public.shots
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'shooting.read')));

create policy takes_select_authorized
  on public.takes
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'shooting.read')));

-- Add publication for Realtime
alter publication supabase_realtime add table public.production_events;
alter publication supabase_realtime add table public.shots;
alter publication supabase_realtime add table public.takes;

-- Grant execution to public wrappers
revoke all on function public.create_shot(uuid, uuid, text, text, text, text, public.production_method, text, text) from public, anon;
revoke all on function public.create_take(uuid, uuid, integer, text, text, jsonb, text) from public, anon;
revoke all on function public.approve_shot(uuid, uuid, uuid) from public, anon;

grant execute on function public.create_shot(uuid, uuid, text, text, text, text, public.production_method, text, text) to authenticated;
grant execute on function public.create_take(uuid, uuid, integer, text, text, jsonb, text) to authenticated;
grant execute on function public.approve_shot(uuid, uuid, uuid) to authenticated;
