-- Phase 5A: Grants, RLS, and private storage for the finance workflow

-- Tables ---------------------------------------------------------------------

alter table public.production_budgets enable row level security;
alter table public.departments enable row level security;
alter table public.expense_claims enable row level security;

revoke all on table public.production_budgets from anon, authenticated;
revoke all on table public.departments from anon, authenticated;
revoke all on table public.expense_claims from anon, authenticated;

grant select on table public.production_budgets to authenticated;
grant select on table public.departments to authenticated;
grant select on table public.expense_claims to authenticated;

-- RLS policies ---------------------------------------------------------------

drop policy if exists production_budgets_select_authorized on public.production_budgets;
create policy production_budgets_select_authorized
  on public.production_budgets
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'budgets.read')));

drop policy if exists departments_select_authorized on public.departments;
create policy departments_select_authorized
  on public.departments
  for select
  to authenticated
  using (
    (select private.has_production_capability(production_id, 'budgets.read'))
    or (select private.has_production_capability(production_id, 'expenses.submit'))
  );

drop policy if exists expense_claims_select_authorized on public.expense_claims;
create policy expense_claims_select_authorized
  on public.expense_claims
  for select
  to authenticated
  using (
    (select private.has_production_capability(production_id, 'expenses.review'))
    or claimant_user_id = (select auth.uid())
  );

-- Department budget totals ----------------------------------------------------
-- The view aggregates the approved and reimbursed expense claims per
-- department. `security_invoker` keeps the expense-claim RLS policy in force,
-- so a caller only ever aggregates the claims they are allowed to read.
create or replace view public.department_budget_totals
with (security_invoker = true)
as
select
  department.id,
  department.production_id,
  department.name,
  department.code,
  department.allocated_amount,
  coalesce(
    sum(claim.amount) filter (
      where claim.status in ('APPROVED', 'REIMBURSED')
    ),
    0
  )::numeric(14, 2) as spent_amount,
  department.created_at,
  department.updated_at
from public.departments department
left join public.expense_claims claim
  on claim.department_id = department.id
  and claim.production_id = department.production_id
group by department.id;

grant select on public.department_budget_totals to authenticated;

-- Private receipt bucket -----------------------------------------------------
-- Receipts are stored privately. The DTO/service layer issues short-lived
-- signed URLs; object paths are never public URLs.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'expense-receipts',
  'expense-receipts',
  false,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_path_expense_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.can_access_expense_storage(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_production_capability(
           private.storage_path_production_id(object_name),
           'expenses.review'
         )
      or exists (
        select 1
        from public.expense_claims claim
        where claim.id = private.storage_path_expense_id(object_name)
          and claim.production_id = private.storage_path_production_id(object_name)
          and claim.claimant_user_id = (select auth.uid())
      );
$$;

drop policy if exists expense_receipts_insert_authorized on storage.objects;
create policy expense_receipts_insert_authorized
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'expense-receipts'
    and (select private.has_production_capability(
      private.storage_path_production_id(name),
      'expenses.submit'
    ))
  );

drop policy if exists expense_receipts_select_authorized on storage.objects;
create policy expense_receipts_select_authorized
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'expense-receipts'
    and (select private.can_access_expense_storage(name))
  );

drop policy if exists expense_receipts_update_authorized on storage.objects;
create policy expense_receipts_update_authorized
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'expense-receipts'
    and (select private.can_access_expense_storage(name))
  )
  with check (
    bucket_id = 'expense-receipts'
    and (select private.can_access_expense_storage(name))
  );

drop policy if exists expense_receipts_delete_authorized on storage.objects;
create policy expense_receipts_delete_authorized
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'expense-receipts'
    and (select private.can_access_expense_storage(name))
  );

-- Function grants ------------------------------------------------------------
-- The public wrappers are security invoker, so `authenticated` also needs
-- EXECUTE on the private implementations they call.

revoke all on function private.seed_default_finance_settings() from public, anon;
revoke all on function private.storage_path_expense_id(text) from public, anon;
revoke all on function private.can_access_expense_storage(text) from public, anon;

revoke all on function private.update_production_budget(uuid, numeric, numeric) from public, anon;
revoke all on function private.set_shot_vfx_estimate(uuid, uuid, numeric) from public, anon;
revoke all on function private.create_department(uuid, text, text, numeric) from public, anon;
revoke all on function private.update_department(uuid, uuid, text, text, numeric) from public, anon;
revoke all on function private.delete_department(uuid, uuid) from public, anon;
revoke all on function private.create_expense_claim(uuid, uuid, text, text, numeric, public.expense_payment_mode) from public, anon;
revoke all on function private.update_expense_claim(uuid, uuid, uuid, text, text, numeric, public.expense_payment_mode) from public, anon;
revoke all on function private.attach_expense_receipt(uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function private.approve_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function private.reject_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function private.reimburse_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function private.delete_expense_claim(uuid, uuid) from public, anon;

revoke all on function public.update_production_budget(uuid, numeric, numeric) from public, anon;
revoke all on function public.set_shot_vfx_estimate(uuid, uuid, numeric) from public, anon;
revoke all on function public.create_department(uuid, text, text, numeric) from public, anon;
revoke all on function public.update_department(uuid, uuid, text, text, numeric) from public, anon;
revoke all on function public.delete_department(uuid, uuid) from public, anon;
revoke all on function public.create_expense_claim(uuid, uuid, text, text, numeric, public.expense_payment_mode) from public, anon;
revoke all on function public.update_expense_claim(uuid, uuid, uuid, text, text, numeric, public.expense_payment_mode) from public, anon;
revoke all on function public.attach_expense_receipt(uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function public.approve_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function public.reject_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function public.reimburse_expense_claim(uuid, uuid, text) from public, anon;
revoke all on function public.delete_expense_claim(uuid, uuid) from public, anon;

grant execute on function private.can_access_expense_storage(text) to authenticated;

grant execute on function private.update_production_budget(uuid, numeric, numeric) to authenticated;
grant execute on function private.set_shot_vfx_estimate(uuid, uuid, numeric) to authenticated;
grant execute on function private.create_department(uuid, text, text, numeric) to authenticated;
grant execute on function private.update_department(uuid, uuid, text, text, numeric) to authenticated;
grant execute on function private.delete_department(uuid, uuid) to authenticated;
grant execute on function private.create_expense_claim(uuid, uuid, text, text, numeric, public.expense_payment_mode) to authenticated;
grant execute on function private.update_expense_claim(uuid, uuid, uuid, text, text, numeric, public.expense_payment_mode) to authenticated;
grant execute on function private.attach_expense_receipt(uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function private.approve_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function private.reject_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function private.reimburse_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function private.delete_expense_claim(uuid, uuid) to authenticated;

grant execute on function public.update_production_budget(uuid, numeric, numeric) to authenticated;
grant execute on function public.set_shot_vfx_estimate(uuid, uuid, numeric) to authenticated;
grant execute on function public.create_department(uuid, text, text, numeric) to authenticated;
grant execute on function public.update_department(uuid, uuid, text, text, numeric) to authenticated;
grant execute on function public.delete_department(uuid, uuid) to authenticated;
grant execute on function public.create_expense_claim(uuid, uuid, text, text, numeric, public.expense_payment_mode) to authenticated;
grant execute on function public.update_expense_claim(uuid, uuid, uuid, text, text, numeric, public.expense_payment_mode) to authenticated;
grant execute on function public.attach_expense_receipt(uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function public.approve_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function public.reject_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function public.reimburse_expense_claim(uuid, uuid, text) to authenticated;
grant execute on function public.delete_expense_claim(uuid, uuid) to authenticated;

-- Realtime publication -------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'production_budgets'
  ) then
    alter publication supabase_realtime add table public.production_budgets;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'departments'
  ) then
    alter publication supabase_realtime add table public.departments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'expense_claims'
  ) then
    alter publication supabase_realtime add table public.expense_claims;
  end if;
end;
$$;
