-- Phase 5A: Finance workflow (VFX budget sandbox, departmental budgets, expense claims)
-- Dependencies: public.productions, public.shots
--
-- The VFX sandbox and the departmental budgets stay separate accounting
-- models, as the product spec requires:
--   * the VFX sandbox projects *estimates* from the shots of a production
--     against a fixed VFX cap (initial cap INR 15,00,000);
--   * the departmental budgets track *actual* allocations against approved
--     expense claims.

-- Enums
create type public.expense_payment_mode as enum ('UPI', 'CASH', 'CARD');
create type public.expense_claim_status as enum (
  'PENDING',
  'APPROVED',
  'REIMBURSED',
  'REJECTED'
);

-- The per-production VFX budget settings. One row per production, seeded with
-- the initial cap from the product spec.
create table public.production_budgets (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null unique references public.productions (id) on delete cascade,
  vfx_cap numeric(14, 2) not null default 1500000 check (vfx_cap >= 0),
  vfx_contingency_percent numeric(5, 2) not null default 10
    check (vfx_contingency_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Departmental budget allocations. Spending is derived from the approved and
-- reimbursed expense claims of the same department.
create table public.departments (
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

-- Expense claims. The receipt is stored privately in Supabase Storage; only
-- the internal object path is stored here.
create table public.expense_claims (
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

-- The per-shot VFX estimate. Estimates are financial data, so they are
-- written through a budget-scoped RPC rather than the shooting RPCs.
alter table public.shots
  add column if not exists estimated_vfx_cost numeric(12, 2)
    check (estimated_vfx_cost is null or estimated_vfx_cost >= 0);

-- Indexes
create index production_budgets_production_idx
  on public.production_budgets (production_id);
create index departments_production_name_idx
  on public.departments (production_id, name);
create index expense_claims_production_status_idx
  on public.expense_claims (production_id, status);
create index expense_claims_production_claimant_idx
  on public.expense_claims (production_id, claimant_user_id);
create index expense_claims_department_idx
  on public.expense_claims (department_id);
create index shots_production_vfx_estimate_idx
  on public.shots (production_id) where estimated_vfx_cost is not null;

-- Triggers
create trigger production_budgets_set_updated_at
  before update on public.production_budgets
  for each row execute function private.set_updated_at();

create trigger departments_set_updated_at
  before update on public.departments
  for each row execute function private.set_updated_at();

create trigger expense_claims_set_updated_at
  before update on public.expense_claims
  for each row execute function private.set_updated_at();

-- RLS & Grants (to be handled in the final grant block)
alter table public.production_budgets enable row level security;
alter table public.departments enable row level security;
alter table public.expense_claims enable row level security;

-- Cleanup Trigger (extend Phase 2 cleanup)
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

-- Seeding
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

-- Capability matrix (mirror of packages/types)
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
