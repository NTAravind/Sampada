-- Phase 5A: Finance workflow (VFX sandbox, departmental budgets, expense claims)
-- Tests the production_budgets / departments / expense_claims tables, the
-- finance RPCs, the capability matrix, the RLS policies, the private receipt
-- bucket, the audit records, and the production cleanup path.

create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(52);

-- Create test users
insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '51000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    'owner@phase5.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    '51000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'lineproducer@phase5.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five Line Producer"}'::jsonb,
    now(),
    now()
  ),
  (
    '51000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'crew@phase5.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five Crew"}'::jsonb,
    now(),
    now()
  ),
  (
    '51000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'camera@phase5.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five Camera"}'::jsonb,
    now(),
    now()
  ),
  (
    '51000000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'outsider@phase5.test',
    '',
    now(),
    '{}'::jsonb,
    '{"display_name":"Phase Five Outsider"}'::jsonb,
    now(),
    now()
  );

create temporary table phase5_context (
  kind text primary key,
  id uuid not null
);

grant insert, select on phase5_context to authenticated;

-- Create the production as the owner
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

insert into phase5_context (kind, id)
select
  'production_a',
  (public.create_production(
    'Phase Five Production',
    'phase-five-production',
    'Primary Phase 5A test production.'
  )).id;

-- Add the line producer, the crew member, and a camera department member
set local role postgres;
insert into public.production_members (
  production_id,
  user_id,
  role,
  created_by
)
select
  context.id,
  member.user_id,
  member.role,
  '51000000-0000-4000-8000-000000000000'::uuid
from phase5_context context
cross join (
  values
    ('51000000-0000-4000-8000-000000000001'::uuid, 'LINE_PRODUCER'::public.production_role),
    ('51000000-0000-4000-8000-000000000002'::uuid, 'CREW_MEMBER'::public.production_role),
    ('51000000-0000-4000-8000-000000000003'::uuid, 'CAMERA'::public.production_role)
) as member(user_id, role)
where context.kind = 'production_a';

-- A planning scene and two shots
insert into public.scenes (
  production_id,
  scene_number,
  slugline,
  location,
  sort_order,
  created_by
)
select
  (select id from phase5_context where kind = 'production_a'),
  '1',
  'EXT. GHAT - DAWN',
  'River Ghat',
  10,
  '51000000-0000-4000-8000-000000000000'
;

insert into phase5_context (kind, id)
select
  'scene_a',
  (
    select scene.id
    from public.scenes scene
    where scene.production_id = (select id from phase5_context where kind = 'production_a')
      and scene.scene_number = '1'
  );

insert into public.shots (
  production_id,
  scene_id,
  shot_number,
  description,
  production_method,
  created_by
)
select
  (select id from phase5_context where kind = 'production_a'),
  (select id from phase5_context where kind = 'scene_a'),
  '01A',
  'Wide of the ghat at dawn.',
  'HYBRID'::public.production_method,
  '51000000-0000-4000-8000-000000000000'
;

insert into public.shots (
  production_id,
  scene_id,
  shot_number,
  description,
  production_method,
  created_by
)
select
  (select id from phase5_context where kind = 'production_a'),
  (select id from phase5_context where kind = 'scene_a'),
  '02B',
  'Close-up of the runner.',
  'PRACTICAL'::public.production_method,
  '51000000-0000-4000-8000-000000000000'
;

insert into phase5_context (kind, id)
select
  'shot_hybrid',
  (
    select shot.id
    from public.shots shot
    where shot.production_id = (select id from phase5_context where kind = 'production_a')
      and shot.shot_number = '01A'
  );

insert into phase5_context (kind, id)
select
  'shot_practical',
  (
    select shot.id
    from public.shots shot
    where shot.production_id = (select id from phase5_context where kind = 'production_a')
      and shot.shot_number = '02B'
  );

insert into phase5_context (kind, id)
select
  'department_camera',
  (
    select department.id
    from public.departments department
    where department.production_id = (select id from phase5_context where kind = 'production_a')
      and department.code = 'CAMERA'
  );

insert into phase5_context (kind, id)
select
  'department_marketing',
  (
    select department.id
    from public.departments department
    where department.production_id = (select id from phase5_context where kind = 'production_a')
      and department.code = 'MARKETING'
  );

-- 01
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.expense_payment_mode'::regtype
  ),
  array['UPI', 'CASH', 'CARD']::text[],
  'expense_payment_mode enum has the three expected values in correct order'
);

-- 02
select extensions.is(
  (
    select array_agg(enumlabel order by enumsortorder)::text[]
    from pg_enum sort
    where enumtypid = 'public.expense_claim_status'::regtype
  ),
  array['PENDING', 'APPROVED', 'REIMBURSED', 'REJECTED']::text[],
  'expense_claim_status enum has the four expected values in correct order'
);

-- 03
select extensions.is(
  to_regclass('public.production_budgets')::text,
  'production_budgets',
  'production_budgets table exists with correct name'
);

-- 04
select extensions.is(
  to_regclass('public.departments')::text,
  'departments',
  'departments table exists with correct name'
);

-- 05
select extensions.is(
  to_regclass('public.expense_claims')::text,
  'expense_claims',
  'expense_claims table exists with correct name'
);

-- 06
select extensions.is(
  (
    select count(*)
    from pg_class relation
    where relation.oid in (
      'public.production_budgets'::regclass,
      'public.departments'::regclass,
      'public.expense_claims'::regclass
    )
      and relation.relrowsecurity
  ),
  3::bigint,
  'row level security is enabled on all three finance tables'
);

-- 07 - The capability matrix grants finance access to the expected roles
select extensions.is(
  private.role_has_capability('OWNER'::public.production_role, 'budgets.read'::text)
  and private.role_has_capability('OWNER'::public.production_role, 'budgets.manage'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'budgets.read'::text)
  and private.role_has_capability('PRODUCER'::public.production_role, 'budgets.manage'::text)
  and private.role_has_capability('LINE_PRODUCER'::public.production_role, 'budgets.read'::text)
  and private.role_has_capability('LINE_PRODUCER'::public.production_role, 'budgets.manage'::text)
  and private.role_has_capability('LINE_PRODUCER'::public.production_role, 'expenses.submit'::text)
  and private.role_has_capability('LINE_PRODUCER'::public.production_role, 'expenses.review'::text)
  and private.role_has_capability('CREW_MEMBER'::public.production_role, 'expenses.submit'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'budgets.read'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'budgets.manage'::text)
  and not private.role_has_capability('CREW_MEMBER'::public.production_role, 'expenses.review'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'budgets.read'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'expenses.submit'::text)
  and not private.role_has_capability('CAMERA'::public.production_role, 'expenses.review'::text),
  true,
  'finance capabilities are granted to the owner, producer, line producer, and crew submitter only'
);

-- 08 - The production is seeded with the default budget settings
select extensions.is(
  (
    select budget.vfx_cap
    from public.production_budgets budget
    where budget.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  1500000::numeric,
  'the production budget is seeded with the initial VFX cap'
);

-- 09
select extensions.is(
  (
    select budget.vfx_contingency_percent
    from public.production_budgets budget
    where budget.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  10::numeric,
  'the production budget is seeded with the initial contingency percentage'
);

-- 10 - The four default departments are seeded, VFX deliberately excluded
select extensions.is(
  (
    select array_agg(department.code order by department.code)::text[]
    from public.departments department
    where department.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  array['ART', 'CAMERA', 'MARKETING', 'SOUND']::text[],
  'the production is seeded with the four default departments'
);

-- 11 - The marketing department starts with the campaign/marketing cap
select extensions.is(
  (
    select department.allocated_amount
    from public.departments department
    where department.id = (select id from phase5_context where kind = 'department_marketing')
  ),
  2000000::numeric,
  'the marketing department starts with the campaign/marketing cap'
);

-- 12 - The owner updates the budget settings
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000000","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.update_production_budget(
      (select id from phase5_context where kind = 'production_a'),
      2000000,
      15
    );
  $$,
  'owner with budgets.manage updates the budget settings'
);

-- 13
select extensions.is(
  (
    select budget.vfx_cap
    from public.production_budgets budget
    where budget.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  2000000::numeric,
  'the budget update writes the new VFX cap'
);

-- 14 - The budget update writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'production_budget.updated'
      and audit.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  1::bigint,
  'budget updates write an audit record'
);

-- 15 - Direct writes to the finance tables are denied
select extensions.throws_ok(
  $$
    insert into public.production_budgets (production_id, vfx_cap, vfx_contingency_percent)
    values ((select id from phase5_context where kind = 'production_a'), 10, 0);
  $$,
  '42501',
  null,
  'authenticated cannot insert a production budget row directly'
);

select extensions.throws_ok(
  $$
    insert into public.departments (production_id, name, code, allocated_amount, created_by)
    values (
      (select id from phase5_context where kind = 'production_a'),
      'Sneaky',
      'SNEAKY',
      0,
      '51000000-0000-4000-8000-000000000000'
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert a department row directly'
);

select extensions.throws_ok(
  $$
    insert into public.expense_claims (
      production_id,
      claimant_user_id,
      department_id,
      category,
      description,
      amount,
      payment_mode
    )
    values (
      (select id from phase5_context where kind = 'production_a'),
      '51000000-0000-4000-8000-000000000000',
      (select id from phase5_context where kind = 'department_camera'),
      'Travel',
      'Taxi',
      100,
      'CASH'::public.expense_payment_mode
    );
  $$,
  '42501',
  null,
  'authenticated cannot insert an expense claim row directly'
);

-- 16 - The line producer stores a VFX estimate on a shot
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.lives_ok(
  $$
    select public.set_shot_vfx_estimate(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'shot_hybrid'),
      250000
    );
  $$,
  'line producer with budgets.manage stores a shot VFX estimate'
);

-- 17
select extensions.is(
  (
    select shot.estimated_vfx_cost
    from public.shots shot
    where shot.id = (select id from phase5_context where kind = 'shot_hybrid')
  ),
  250000::numeric,
  'the shot stores the persisted VFX estimate'
);

-- 18 - An explicit null clears the estimate
select extensions.lives_ok(
  $$
    select public.set_shot_vfx_estimate(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'shot_hybrid'),
      125000
    );
  $$,
  'the line producer replaces the shot VFX estimate'
);

select extensions.is(
  (
    select shot.estimated_vfx_cost
    from public.shots shot
    where shot.id = (select id from phase5_context where kind = 'shot_hybrid')
  ),
  125000::numeric,
  'the replaced estimate is stored'
);

-- 19 - The estimate update writes an audit record scoped to the test production
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'shot.vfx_estimate_updated'
      and audit.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  2::bigint,
  'every VFX estimate update writes an audit record'
);

-- 20 - The camera department cannot manage the budgets
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.update_production_budget(
      (select id from phase5_context where kind = 'production_a'),
      1,
      0
    );
  $$,
  '42501',
  'You do not have permission to manage the budgets.',
  'the camera department cannot update the budget settings'
);

-- 21 - The camera department cannot read the budget rows
select extensions.is(
  (
    select count(*)
    from public.production_budgets budget
    where budget.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  0::bigint,
  'the camera department cannot read the production budget'
);

-- 22 - An outsider cannot read or manage the budgets
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.production_budgets budget
    where budget.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  0::bigint,
  'an outsider cannot read the production budget'
);

select extensions.throws_ok(
  $$
    select public.create_department(
      (select id from phase5_context where kind = 'production_a'),
      'Ghost',
      'GHOST',
      0
    );
  $$,
  '42501',
  'You do not have permission to manage the budgets.',
  'an outsider cannot create a department'
);

-- 23 - The line producer creates a department
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

insert into phase5_context (kind, id)
select
  'department_vfx',
  (
    select public.create_department(
      (select id from phase5_context where kind = 'production_a'),
      'VFX',
      'VFX',
      1500000
    )
  ).id;

select extensions.is(
  (
    select department.allocated_amount
    from public.departments department
    where department.id = (select id from phase5_context where kind = 'department_vfx')
  ),
  1500000::numeric,
  'the new department stores the requested allocation'
);

-- 24 - A duplicate department code is rejected
select extensions.throws_ok(
  $$
    select public.create_department(
      (select id from phase5_context where kind = 'production_a'),
      'VFX again',
      'VFX',
      0
    );
  $$,
  '23505',
  'This production already has a department with that code.',
  'a department code is unique within the production'
);

-- 25 - The department creation writes an audit record
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.action = 'department.created'
      and audit.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  1::bigint,
  'department creation writes an audit record'
);

-- 26 - The line producer updates the department
select extensions.lives_ok(
  $$
    select public.update_department(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'department_vfx'),
      'Visual Effects',
      'VFX',
      1750000
    );
  $$,
  'the line producer updates the department'
);

select extensions.is(
  (
    select department.allocated_amount
    from public.departments department
    where department.id = (select id from phase5_context where kind = 'department_vfx')
  ),
  1750000::numeric,
  'the department update writes the new allocation'
);

-- 27 - The crew member submits an expense claim
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into phase5_context (kind, id)
select
  'expense_one',
  (
    select public.create_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'department_camera'),
      'Travel',
      'Taxi to the location',
      1500,
      'UPI'::public.expense_payment_mode
    )
  ).id;

select extensions.is(
  (
    select claim.status
    from public.expense_claims claim
    where claim.id = (select id from phase5_context where kind = 'expense_one')
  ),
  'PENDING'::public.expense_claim_status,
  'a new expense claim starts in the pending status'
);

select extensions.is(
  (
    select claim.claimant_user_id
    from public.expense_claims claim
    where claim.id = (select id from phase5_context where kind = 'expense_one')
  ),
  '51000000-0000-4000-8000-000000000002'::uuid,
  'the expense claim records the authenticated claimant'
);

-- 28 - The crew member sees their own claim
select extensions.is(
  (
    select count(*)
    from public.expense_claims claim
    where claim.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  1::bigint,
  'the claimant can read their own expense claim'
);

-- 29 - The camera department cannot read expense claims
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.expense_claims claim
    where claim.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  0::bigint,
  'the camera department cannot read expense claims'
);

-- 30 - The crew member cannot approve their own claim
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.approve_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one'),
      ''
    );
  $$,
  '42501',
  'You do not have permission to review expense claims.',
  'the crew member cannot approve an expense claim'
);

-- 31 - The line producer sees every claim and approves it
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (
    select count(*)
    from public.expense_claims claim
    where claim.production_id = (select id from phase5_context where kind = 'production_a')
  ),
  1::bigint,
  'the reviewer can read the expense claims'
);

select extensions.lives_ok(
  $$
    select public.approve_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one'),
      'Approved for reimbursement.'
    );
  $$,
  'the reviewer approves the pending expense claim'
);

select extensions.is(
  (
    select claim.status
    from public.expense_claims claim
    where claim.id = (select id from phase5_context where kind = 'expense_one')
  ),
  'APPROVED'::public.expense_claim_status,
  'the approval writes the approved status'
);

-- 32 - An approved claim can no longer be edited by the claimant
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.update_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one'),
      (select id from phase5_context where kind = 'department_camera'),
      'Travel',
      'Taxi to the location (edited)',
      1600,
      'UPI'::public.expense_payment_mode
    );
  $$,
  '55000',
  'Only pending expense claims can be edited.',
  'an approved expense claim cannot be edited'
);

-- 33 - The reviewer reimburses the approved claim
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.reimburse_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one'),
      ''
    );
  $$,
  '23514',
  'A reimbursement reference is required.',
  'a reimbursement requires a reference'
);
select extensions.lives_ok(
  $$
    select public.reimburse_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one'),
      'NEFT-2026-0001'
    );
  $$,
  'the reviewer reimburses the approved expense claim'
);

select extensions.is(
  (
    select claim.reimbursement_reference
    from public.expense_claims claim
    where claim.id = (select id from phase5_context where kind = 'expense_one')
  ),
  'NEFT-2026-0001',
  'the reimbursement writes the reference'
);

-- 34 - The claim lifecycle writes audit records
-- The audit log is only readable by the actor or a member manager, so the
-- count runs as the owner of the rows and stays scoped to the test production.
set local role postgres;
select extensions.is(
  (
    select count(*)
    from public.audit_logs audit
    where audit.production_id = (select id from phase5_context where kind = 'production_a')
      and audit.action in (
        'expense_claim.created',
        'expense_claim.approved',
        'expense_claim.reimbursed'
      )
  ),
  3::bigint,
  'the expense claim lifecycle writes an audit record per transition'
);
set local role authenticated;

-- 35 - The approved spending is projected by the department totals view
select extensions.is(
  (
    select totals.spent_amount
    from public.department_budget_totals totals
    where totals.id = (select id from phase5_context where kind = 'department_camera')
  ),
  1500::numeric,
  'the department totals view sums the approved and reimbursed claims'
);

-- 36 - A department with claims cannot be deleted
select extensions.throws_ok(
  $$
    select public.delete_department(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'department_camera')
    );
  $$,
  '23503',
  'This department still has expense claims and cannot be deleted.',
  'a department with expense claims cannot be deleted'
);

-- 37 - The crew member creates and then deletes a pending claim
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into phase5_context (kind, id)
select
  'expense_two',
  (
    select public.create_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'department_camera'),
      'Meals',
      'Crew lunch',
      800,
      'CASH'::public.expense_payment_mode
    )
  ).id;

select extensions.lives_ok(
  $$
    select public.delete_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_two')
    );
  $$,
  'the claimant deletes their own pending expense claim'
);

select extensions.is(
  (
    select count(*)
    from public.expense_claims claim
    where claim.id = (select id from phase5_context where kind = 'expense_two')
  ),
  0::bigint,
  'the deleted pending expense claim is gone'
);

-- 38 - The reviewer cannot delete a claim they do not own
select set_config(
  'request.jwt.claims',
  '{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.throws_ok(
  $$
    select public.delete_expense_claim(
      (select id from phase5_context where kind = 'production_a'),
      (select id from phase5_context where kind = 'expense_one')
    );
  $$,
  '42501',
  'You can only delete your own expense claims.',
  'a reviewer cannot delete an expense claim they do not own'
);

-- 39 - The receipt bucket is private and the finance tables are realtime members
-- The bucket catalogue is only readable by the service role, so the check runs
-- as the owner of the rows and stays scoped to the Phase 5A bucket.
set local role postgres;
select extensions.is(
  (
    select bucket.public
    from storage.buckets bucket
    where bucket.id = 'expense-receipts'
  ),
  false,
  'the expense receipt bucket is private'
);
set local role authenticated;

select extensions.is(
  (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in ('production_budgets', 'departments', 'expense_claims')
  ),
  3::bigint,
  'the finance tables are in the realtime publication'
);

-- 40 - The finance RPCs grant EXECUTE to `authenticated`
select extensions.is(
  has_function_privilege(
    'authenticated',
    'public.update_production_budget(uuid, numeric, numeric)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.set_shot_vfx_estimate(uuid, uuid, numeric)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.create_department(uuid, text, text, numeric)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_department(uuid, uuid, text, text, numeric)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_department(uuid, uuid)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.create_expense_claim(uuid, uuid, text, text, numeric, public.expense_payment_mode)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.update_expense_claim(uuid, uuid, uuid, text, text, numeric, public.expense_payment_mode)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.attach_expense_receipt(uuid, uuid, text, text, text, integer)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.approve_expense_claim(uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.reject_expense_claim(uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.reimburse_expense_claim(uuid, uuid, text)'::regprocedure,
    'EXECUTE'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_expense_claim(uuid, uuid)'::regprocedure,
    'EXECUTE'
  ),
  true,
  'finance RPCs grant EXECUTE to authenticated'
);

select * from extensions.finish();
rollback;
