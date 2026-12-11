drop policy if exists audit_logs_select_actor on public.audit_logs;
drop policy if exists audit_logs_select_managers on public.audit_logs;
drop policy if exists production_events_select_actor on public.production_events;
drop policy if exists production_events_select_members on public.production_events;

create policy audit_logs_select_authorized
on public.audit_logs
for select
to authenticated
using (
  (select auth.uid()) = actor_id
  or (
    production_id is not null
    and private.has_production_capability(production_id, 'members.manage')
  )
);

create policy production_events_select_authorized
on public.production_events
for select
to authenticated
using (
  (select auth.uid()) = actor_id
  or (
    production_id is not null
    and private.is_production_member(production_id)
  )
);
