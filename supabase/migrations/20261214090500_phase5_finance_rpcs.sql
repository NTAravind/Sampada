-- Phase 5A: RPCs for the finance workflow
-- Follows the Phase 3/4 convention: private security-definer implementations
-- behind public security-invoker wrappers, complete-replacement updates where
-- the API service merges a partial body with the persisted row, and SQL
-- NULL / empty-string sentinels clear nullable columns.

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
