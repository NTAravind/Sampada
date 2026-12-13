-- Phase 5A hosted catch-up
--
-- The hosted project (musvexzjhqhbjvanpaus) has not received Phase 5 yet, so
-- this migration replays the complete Phase 5A schema, RPCs, grants, and
-- capability matrix. Every statement is idempotent (a `do` block for the
-- enums, `if not exists` for the tables and indexes, `create or replace` for
-- the functions, drop/create for the policies), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261214090000_phase5_finance_workflow.sql
--   20261214090500_phase5_finance_rpcs.sql
--   20261214091000_phase5_finance_grants.sql

-- 1. Enums
do $$
begin
  create type public.expense_payment_mode as enum ('UPI', 'CASH', 'CARD');
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  create type public.expense_claim_status as enum (
    'PENDING',
    'APPROVED',
    'REIMBURSED',
    'REJECTED'
  );
exception
  when duplicate_object then null;
end;
$$;

-- 2. Tables
create table if not exists public.production_budgets (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null unique references public.productions (id) on delete cascade,
  vfx_cap numeric(14, 2) not null default 1500000 check (vfx_cap >= 0),
  vfx_contingency_percent numeric(5, 2) not null default 10
    check (vfx_contingency_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  code text not null check (code ~ '^[A-Z][A-Z0-9_]{1,15}$'),
  allocated_amount numeric(14, 2) not null default 0 check (allocated_amount >= 0),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (production_id, code),
  unique (id, production_id)
);

create table if not exists public.expense_claims (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions (id) on delete cascade,
  claimant_user_id uuid not null references auth.users (id) on delete restrict,
  department_id uuid not null,
  category text not null check (char_length(btrim(category)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 2 and 2000),
  amount numeric(14, 2) not null check (amount > 0),
  payment_mode public.expense_payment_mode not null,
  receipt_path text,
  receipt_filename text,
  receipt_mime_type text,
  receipt_size_bytes integer check (receipt_size_bytes is null or receipt_size_bytes >= 0),
  status public.expense_claim_status not null default 'PENDING',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  reimbursed_by uuid references auth.users (id) on delete set null,
  reimbursed_at timestamptz,
  reimbursement_reference text
    check (reimbursement_reference is null or char_length(btrim(reimbursement_reference)) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, production_id),
  foreign key (department_id, production_id)
    references public.departments (id, production_id) on delete restrict
);

alter table public.shots
  add column if not exists estimated_vfx_cost numeric(12, 2)
    check (estimated_vfx_cost is null or estimated_vfx_cost >= 0);

-- 3. Indexes
create index if not exists production_budgets_production_idx
  on public.production_budgets (production_id);
create index if not exists departments_production_name_idx
  on public.departments (production_id, name);
create index if not exists expense_claims_production_status_idx
  on public.expense_claims (production_id, status);
create index if not exists expense_claims_production_claimant_idx
  on public.expense_claims (production_id, claimant_user_id);
create index if not exists expense_claims_department_idx
  on public.expense_claims (department_id);
create index if not exists shots_production_vfx_estimate_idx
  on public.shots (production_id) where estimated_vfx_cost is not null;

-- 4. Triggers
drop trigger if exists production_budgets_set_updated_at on public.production_budgets;
create trigger production_budgets_set_updated_at
  before update on public.production_budgets
  for each row execute function private.set_updated_at();

drop trigger if exists departments_set_updated_at on public.departments;
create trigger departments_set_updated_at
  before update on public.departments
  for each row execute function private.set_updated_at();

drop trigger if exists expense_claims_set_updated_at on public.expense_claims;
create trigger expense_claims_set_updated_at
  before update on public.expense_claims
  for each row execute function private.set_updated_at();

-- 5. Cleanup trigger extension
-- Expense claims reference departments with ON DELETE RESTRICT, so the claims
-- are removed before the departments. The Phase 2 trigger already owns the
-- production cleanup path, so its function is extended here instead of adding
-- a second trigger.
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

-- 6. Seeding
-- Every production receives its budget settings and the four default
-- departments. The Marketing department starts with the campaign/marketing
-- cap from the product spec (INR 20,00,000).
create or replace function private.seed_default_finance_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.production_budgets (production_id)
  values (new.id)
  on conflict (production_id) do nothing;

  insert into public.departments (
    production_id,
    name,
    code,
    allocated_amount,
    created_by
  )
  values
    (new.id, 'Camera', 'CAMERA', 0, new.created_by),
    (new.id, 'Art', 'ART', 0, new.created_by),
    (new.id, 'Sound', 'SOUND', 0, new.created_by),
    (new.id, 'Marketing', 'MARKETING', 2000000, new.created_by)
  on conflict (production_id, code) do nothing;

  return new;
end;
$$;

drop trigger if exists productions_seed_finance_settings on public.productions;
create trigger productions_seed_finance_settings
  after insert on public.productions
  for each row execute function private.seed_default_finance_settings();

insert into public.production_budgets (production_id)
select production.id
from public.productions production
on conflict (production_id) do nothing;

insert into public.departments (
  production_id,
  name,
  code,
  allocated_amount,
  created_by
)
select
  production.id,
  seed.name,
  seed.code,
  seed.allocated_amount,
  production.created_by
from public.productions production
cross join (
  values
    ('Camera', 'CAMERA', 0::numeric),
    ('Art', 'ART', 0::numeric),
    ('Sound', 'SOUND', 0::numeric),
    ('Marketing', 'MARKETING', 2000000::numeric)
) as seed(name, code, allocated_amount)
on conflict (production_id, code) do nothing;

-- 7. Capability matrix (mirror of packages/types)
-- Producers and owners manage the budgets and approve expenses, the line
-- producer tracks the departmental budgets and approves reimbursements, and
-- every crew member can submit an expense claim. The new `budgets.read`
-- capability keeps financial visibility separate from budget management.
create or replace function private.role_has_capability(
  member_role public.production_role,
  capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case member_role
    when 'OWNER' then true
    when 'PRODUCER' then capability <> 'production.delete'
    when 'DIRECTOR' then capability in (
      'production.read', 'production.update', 'members.read', 'channels.read',
      'crew.read', 'casting.read', 'casting.manage',
      'tasks.read', 'tasks.manage', 'tasks.assigned.read',
      'scenes.read', 'scenes.manage', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage', 'shots.approve',
      'edit.read', 'edit.manage',
      'moodboards.read', 'moodboards.manage'
    )
    when 'FIRST_ASSISTANT_DIRECTOR' then capability in (
      'production.read', 'production.update', 'members.read', 'channels.read',
      'crew.read', 'crew.manage', 'crew.availability.manage',
      'casting.read', 'tasks.read', 'tasks.manage', 'tasks.assigned.read',
      'scenes.read', 'scenes.manage', 'schedules.read', 'schedules.manage', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage', 'shots.approve',
      'edit.read'
    )
    when 'EDITOR' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'casting.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'edit.read', 'edit.manage'
    )
    when 'DOP' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage'
    )
    when 'CAMERA' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage'
    )
    when 'DIT' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read', 'shooting.manage',
      'edit.read'
    )
    when 'LINE_PRODUCER' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.read', 'tasks.read', 'tasks.assigned.read',
      'scenes.read', 'schedules.read', 'schedules.assigned.read',
      'shooting.read',
      'budgets.read', 'budgets.manage',
      'expenses.submit', 'expenses.review'
    )
    when 'CREW_MEMBER' then capability in (
      'production.read', 'members.read', 'channels.read',
      'crew.self.read', 'crew.availability.manage',
      'tasks.assigned.read', 'schedules.assigned.read', 'expenses.submit'
    )
    else false
  end;
$$;

-- 8. RPCs
-- Budget settings -----------------------------------------------------------

create or replace function private.update_production_budget(
  target_production_id uuid,
  new_vfx_cap numeric,
  new_vfx_contingency_percent numeric
)
returns public.production_budgets
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_budget public.production_budgets;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'budgets.manage') then
    raise exception 'You do not have permission to manage the budgets.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_vfx_cap is null or new_vfx_cap < 0 then
    raise exception 'The VFX budget cap must be zero or greater.'
      using errcode = 'check_violation';
  end if;

  if new_vfx_contingency_percent is null
    or new_vfx_contingency_percent < 0
    or new_vfx_contingency_percent > 100 then
    raise exception 'The VFX contingency must be between 0 and 100 percent.'
      using errcode = 'check_violation';
  end if;

  update public.production_budgets
  set vfx_cap = new_vfx_cap,
      vfx_contingency_percent = new_vfx_contingency_percent
  where production_id = target_production_id
  returning * into updated_budget;

  if updated_budget.id is null then
    raise exception 'The production budget was not found.'
      using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'production_budget.updated',
    'production_budget',
    updated_budget.id,
    jsonb_build_object(
      'vfx_cap', updated_budget.vfx_cap,
      'vfx_contingency_percent', updated_budget.vfx_contingency_percent
    )
  );

  return updated_budget;
end;
$$;

create or replace function public.update_production_budget(
  target_production_id uuid,
  new_vfx_cap numeric,
  new_vfx_contingency_percent numeric
)
returns public.production_budgets
language sql
security invoker
set search_path = ''
as $$
  select private.update_production_budget(
    target_production_id,
    new_vfx_cap,
    new_vfx_contingency_percent
  );
$$;

-- Shot VFX estimates --------------------------------------------------------

create or replace function private.set_shot_vfx_estimate(
  target_production_id uuid,
  target_shot_id uuid,
  new_estimated_vfx_cost numeric
)
returns public.shots
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_shot public.shots;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'budgets.manage') then
    raise exception 'You do not have permission to manage the budgets.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_estimated_vfx_cost is not null and new_estimated_vfx_cost < 0 then
    raise exception 'The VFX estimate must be zero or greater.'
      using errcode = 'check_violation';
  end if;

  update public.shots
  set estimated_vfx_cost = new_estimated_vfx_cost
  where id = target_shot_id
    and production_id = target_production_id
  returning * into updated_shot;

  if updated_shot.id is null then
    raise exception 'The shot was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'shot.vfx_estimate_updated',
    'shot',
    updated_shot.id,
    jsonb_build_object('estimated_vfx_cost', updated_shot.estimated_vfx_cost)
  );

  return updated_shot;
end;
$$;

create or replace function public.set_shot_vfx_estimate(
  target_production_id uuid,
  target_shot_id uuid,
  new_estimated_vfx_cost numeric
)
returns public.shots
language sql
security invoker
set search_path = ''
as $$
  select private.set_shot_vfx_estimate(
    target_production_id,
    target_shot_id,
    new_estimated_vfx_cost
  );
$$;

-- Departments ---------------------------------------------------------------

create or replace function private.create_department(
  target_production_id uuid,
  new_name text,
  new_code text,
  new_allocated_amount numeric
)
returns public.departments
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_department public.departments;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'budgets.manage') then
    raise exception 'You do not have permission to manage the budgets.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_name is null or char_length(btrim(new_name)) < 2 then
    raise exception 'The department name must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_code is null or new_code !~ '^[A-Z][A-Z0-9_]{1,15}$' then
    raise exception 'The department code must be uppercase letters, digits, or underscores.'
      using errcode = 'check_violation';
  end if;

  if new_allocated_amount is null or new_allocated_amount < 0 then
    raise exception 'The allocated amount must be zero or greater.'
      using errcode = 'check_violation';
  end if;

  insert into public.departments (
    production_id,
    name,
    code,
    allocated_amount,
    created_by
  )
  values (
    target_production_id,
    btrim(new_name),
    btrim(new_code),
    new_allocated_amount,
    current_user_id
  )
  returning * into created_department;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'department.created',
    'department',
    created_department.id,
    jsonb_build_object(
      'name', created_department.name,
      'code', created_department.code,
      'allocated_amount', created_department.allocated_amount
    )
  );

  return created_department;
exception
  when unique_violation then
    raise exception 'This production already has a department with that code.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function public.create_department(
  target_production_id uuid,
  new_name text,
  new_code text,
  new_allocated_amount numeric
)
returns public.departments
language sql
security invoker
set search_path = ''
as $$
  select private.create_department(
    target_production_id,
    new_name,
    new_code,
    new_allocated_amount
  );
$$;

create or replace function private.update_department(
  target_production_id uuid,
  target_department_id uuid,
  new_name text,
  new_code text,
  new_allocated_amount numeric
)
returns public.departments
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  updated_department public.departments;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'budgets.manage') then
    raise exception 'You do not have permission to manage the budgets.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_name is null or char_length(btrim(new_name)) < 2 then
    raise exception 'The department name must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_code is null or new_code !~ '^[A-Z][A-Z0-9_]{1,15}$' then
    raise exception 'The department code must be uppercase letters, digits, or underscores.'
      using errcode = 'check_violation';
  end if;

  if new_allocated_amount is null or new_allocated_amount < 0 then
    raise exception 'The allocated amount must be zero or greater.'
      using errcode = 'check_violation';
  end if;

  update public.departments
  set name = btrim(new_name),
      code = btrim(new_code),
      allocated_amount = new_allocated_amount
  where id = target_department_id
    and production_id = target_production_id
  returning * into updated_department;

  if updated_department.id is null then
    raise exception 'The department was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'department.updated',
    'department',
    updated_department.id,
    jsonb_build_object(
      'name', updated_department.name,
      'code', updated_department.code,
      'allocated_amount', updated_department.allocated_amount
    )
  );

  return updated_department;
exception
  when unique_violation then
    raise exception 'This production already has a department with that code.'
      using errcode = 'unique_violation';
end;
$$;

create or replace function public.update_department(
  target_production_id uuid,
  target_department_id uuid,
  new_name text,
  new_code text,
  new_allocated_amount numeric
)
returns public.departments
language sql
security invoker
set search_path = ''
as $$
  select private.update_department(
    target_production_id,
    target_department_id,
    new_name,
    new_code,
    new_allocated_amount
  );
$$;

create or replace function private.delete_department(
  target_production_id uuid,
  target_department_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  deleted_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'budgets.manage') then
    raise exception 'You do not have permission to manage the budgets.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.departments
  where id = target_department_id
    and production_id = target_production_id
  returning id into deleted_id;

  if deleted_id is null then
    raise exception 'The department was not found.' using errcode = 'no_data_found';
  end if;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'department.deleted',
    'department',
    deleted_id,
    jsonb_build_object('department_id', deleted_id)
  );

  return deleted_id;
exception
  when foreign_key_violation then
    raise exception 'This department still has expense claims and cannot be deleted.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.delete_department(
  target_production_id uuid,
  target_department_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_department(target_production_id, target_department_id);
$$;

-- Expense claims ------------------------------------------------------------

create or replace function private.create_expense_claim(
  target_production_id uuid,
  target_department_id uuid,
  new_category text,
  new_description text,
  new_amount numeric,
  new_payment_mode public.expense_payment_mode
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  created_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'expenses.submit') then
    raise exception 'You do not have permission to submit expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  if new_category is null or char_length(btrim(new_category)) < 2 then
    raise exception 'The expense category must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is null or char_length(btrim(new_description)) < 2 then
    raise exception 'The expense description must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_amount is null or new_amount <= 0 then
    raise exception 'The expense amount must be greater than zero.'
      using errcode = 'check_violation';
  end if;

  if new_payment_mode is null then
    raise exception 'The expense payment mode is required.'
      using errcode = 'check_violation';
  end if;

  insert into public.expense_claims (
    production_id,
    claimant_user_id,
    department_id,
    category,
    description,
    amount,
    payment_mode,
    status,
    created_at,
    updated_at
  )
  values (
    target_production_id,
    current_user_id,
    target_department_id,
    btrim(new_category),
    btrim(new_description),
    new_amount,
    new_payment_mode,
    'PENDING',
    now(),
    now()
  )
  returning * into created_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.created',
    'expense_claim',
    created_claim.id,
    jsonb_build_object(
      'amount', created_claim.amount,
      'department_id', created_claim.department_id,
      'status', created_claim.status
    )
  );

  return created_claim;
exception
  when foreign_key_violation then
    raise exception 'The selected department does not exist in this production.'
      using errcode = 'foreign_key_violation';
  when check_violation then
    raise exception 'One or more expense values are invalid.'
      using errcode = 'check_violation';
end;
$$;

create or replace function public.create_expense_claim(
  target_production_id uuid,
  target_department_id uuid,
  new_category text,
  new_description text,
  new_amount numeric,
  new_payment_mode public.expense_payment_mode
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.create_expense_claim(
    target_production_id,
    target_department_id,
    new_category,
    new_description,
    new_amount,
    new_payment_mode
  );
$$;

create or replace function private.update_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_department_id uuid,
  new_category text,
  new_description text,
  new_amount numeric,
  new_payment_mode public.expense_payment_mode
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  existing_claim public.expense_claims;
  updated_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.claimant_user_id <> current_user_id then
    raise exception 'You can only edit your own expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  if existing_claim.status <> 'PENDING' then
    raise exception 'Only pending expense claims can be edited.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if new_category is null or char_length(btrim(new_category)) < 2 then
    raise exception 'The expense category must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_description is null or char_length(btrim(new_description)) < 2 then
    raise exception 'The expense description must be at least 2 characters.'
      using errcode = 'check_violation';
  end if;

  if new_amount is null or new_amount <= 0 then
    raise exception 'The expense amount must be greater than zero.'
      using errcode = 'check_violation';
  end if;

  if new_payment_mode is null then
    raise exception 'The expense payment mode is required.'
      using errcode = 'check_violation';
  end if;

  update public.expense_claims
  set department_id = new_department_id,
      category = btrim(new_category),
      description = btrim(new_description),
      amount = new_amount,
      payment_mode = new_payment_mode
  where id = target_expense_id
    and production_id = target_production_id
  returning * into updated_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.updated',
    'expense_claim',
    updated_claim.id,
    jsonb_build_object('amount', updated_claim.amount)
  );

  return updated_claim;
exception
  when foreign_key_violation then
    raise exception 'The selected department does not exist in this production.'
      using errcode = 'foreign_key_violation';
end;
$$;

create or replace function public.update_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_department_id uuid,
  new_category text,
  new_description text,
  new_amount numeric,
  new_payment_mode public.expense_payment_mode
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.update_expense_claim(
    target_production_id,
    target_expense_id,
    new_department_id,
    new_category,
    new_description,
    new_amount,
    new_payment_mode
  );
$$;

create or replace function private.attach_expense_receipt(
  target_production_id uuid,
  target_expense_id uuid,
  new_receipt_path text,
  new_receipt_filename text,
  new_receipt_mime_type text,
  new_receipt_size_bytes integer
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  existing_claim public.expense_claims;
  updated_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.claimant_user_id <> current_user_id then
    raise exception 'You can only attach receipts to your own expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  if existing_claim.status <> 'PENDING' then
    raise exception 'Receipts can only be attached to pending expense claims.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if new_receipt_path is null or char_length(btrim(new_receipt_path)) = 0 then
    raise exception 'The receipt path is required.' using errcode = 'check_violation';
  end if;

  update public.expense_claims
  set receipt_path = btrim(new_receipt_path),
      receipt_filename = nullif(btrim(new_receipt_filename), ''),
      receipt_mime_type = nullif(btrim(new_receipt_mime_type), ''),
      receipt_size_bytes = new_receipt_size_bytes
  where id = target_expense_id
    and production_id = target_production_id
  returning * into updated_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.receipt_updated',
    'expense_claim',
    updated_claim.id,
    jsonb_build_object('receipt_filename', updated_claim.receipt_filename)
  );

  return updated_claim;
end;
$$;

create or replace function public.attach_expense_receipt(
  target_production_id uuid,
  target_expense_id uuid,
  new_receipt_path text,
  new_receipt_filename text,
  new_receipt_mime_type text,
  new_receipt_size_bytes integer
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.attach_expense_receipt(
    target_production_id,
    target_expense_id,
    new_receipt_path,
    new_receipt_filename,
    new_receipt_mime_type,
    new_receipt_size_bytes
  );
$$;

create or replace function private.approve_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_review_note text
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_claim public.expense_claims;
  updated_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'expenses.review') then
    raise exception 'You do not have permission to review expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.status <> 'PENDING' then
    raise exception 'Only pending expense claims can be approved.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  update public.expense_claims
  set status = 'APPROVED',
      reviewed_by = current_user_id,
      reviewed_at = now(),
      review_note = nullif(btrim(new_review_note), '')
  where id = target_expense_id
    and production_id = target_production_id
  returning * into updated_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.approved',
    'expense_claim',
    updated_claim.id,
    jsonb_build_object(
      'amount', updated_claim.amount,
      'status', updated_claim.status
    )
  );

  return updated_claim;
end;
$$;

create or replace function public.approve_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_review_note text
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.approve_expense_claim(
    target_production_id,
    target_expense_id,
    new_review_note
  );
$$;

create or replace function private.reject_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_review_note text
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_claim public.expense_claims;
  updated_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'expenses.review') then
    raise exception 'You do not have permission to review expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.status <> 'PENDING' then
    raise exception 'Only pending expense claims can be rejected.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  update public.expense_claims
  set status = 'REJECTED',
      reviewed_by = current_user_id,
      reviewed_at = now(),
      review_note = nullif(btrim(new_review_note), '')
  where id = target_expense_id
    and production_id = target_production_id
  returning * into updated_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.rejected',
    'expense_claim',
    updated_claim.id,
    jsonb_build_object(
      'amount', updated_claim.amount,
      'status', updated_claim.status
    )
  );

  return updated_claim;
end;
$$;

create or replace function public.reject_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_review_note text
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.reject_expense_claim(
    target_production_id,
    target_expense_id,
    new_review_note
  );
$$;

create or replace function private.reimburse_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_reimbursement_reference text
)
returns public.expense_claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  actor_role public.production_role;
  existing_claim public.expense_claims;
  updated_claim public.expense_claims;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select member.role into actor_role
  from public.production_members member
  where member.production_id = target_production_id
    and member.user_id = current_user_id;

  if actor_role is null
    or not private.role_has_capability(actor_role, 'expenses.review') then
    raise exception 'You do not have permission to reimburse expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.status <> 'APPROVED' then
    raise exception 'Only approved expense claims can be reimbursed.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if new_reimbursement_reference is null
    or char_length(btrim(new_reimbursement_reference)) = 0 then
    raise exception 'A reimbursement reference is required.'
      using errcode = 'check_violation';
  end if;

  update public.expense_claims
  set status = 'REIMBURSED',
      reimbursed_by = current_user_id,
      reimbursed_at = now(),
      reimbursement_reference = btrim(new_reimbursement_reference)
  where id = target_expense_id
    and production_id = target_production_id
  returning * into updated_claim;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.reimbursed',
    'expense_claim',
    updated_claim.id,
    jsonb_build_object(
      'amount', updated_claim.amount,
      'status', updated_claim.status,
      'reimbursement_reference', updated_claim.reimbursement_reference
    )
  );

  return updated_claim;
end;
$$;

create or replace function public.reimburse_expense_claim(
  target_production_id uuid,
  target_expense_id uuid,
  new_reimbursement_reference text
)
returns public.expense_claims
language sql
security invoker
set search_path = ''
as $$
  select private.reimburse_expense_claim(
    target_production_id,
    target_expense_id,
    new_reimbursement_reference
  );
$$;

create or replace function private.delete_expense_claim(
  target_production_id uuid,
  target_expense_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  existing_claim public.expense_claims;
  deleted_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = 'insufficient_privilege';
  end if;

  select claim.* into existing_claim
  from public.expense_claims claim
  where claim.id = target_expense_id
    and claim.production_id = target_production_id;

  if existing_claim.id is null then
    raise exception 'The expense claim was not found.' using errcode = 'no_data_found';
  end if;

  if existing_claim.claimant_user_id <> current_user_id then
    raise exception 'You can only delete your own expense claims.'
      using errcode = 'insufficient_privilege';
  end if;

  if existing_claim.status <> 'PENDING' then
    raise exception 'Only pending expense claims can be deleted.'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  delete from public.expense_claims
  where id = target_expense_id
    and production_id = target_production_id
  returning id into deleted_id;

  perform private.write_phase2_audit(
    target_production_id,
    current_user_id,
    'expense_claim.deleted',
    'expense_claim',
    deleted_id,
    jsonb_build_object('amount', existing_claim.amount)
  );

  return deleted_id;
end;
$$;

create or replace function public.delete_expense_claim(
  target_production_id uuid,
  target_expense_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_expense_claim(target_production_id, target_expense_id);
$$;

-- 9. Grants and RLS
alter table public.production_budgets enable row level security;
alter table public.departments enable row level security;
alter table public.expense_claims enable row level security;

revoke all on table public.production_budgets from anon, authenticated;
revoke all on table public.departments from anon, authenticated;
revoke all on table public.expense_claims from anon, authenticated;

grant select on table public.production_budgets to authenticated;
grant select on table public.departments to authenticated;
grant select on table public.expense_claims to authenticated;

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

-- 10. Realtime publication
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
