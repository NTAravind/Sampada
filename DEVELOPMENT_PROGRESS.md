# Development Progress

Last updated: 2026-12-14

## Current phase

**Phase 5 — Finance and creative. Phase 5A (finance and budgets) is implemented and verified; Phase 5B (moodboard canvas) is the next implementation task.**

The implemented Phase 5A scope is:

- `production_budgets` scoped by `production_id`, with a VFX cap (default `1500000`) and a VFX contingency percentage (default `10`);
- `departments` scoped by `production_id`, with a name, a unique uppercase code, and an allocated amount, seeded per production with Camera, Art, Sound, and Marketing;
- `expense_claims` scoped by `production_id`, with a claimant, department, category, description, amount, payment mode, private receipt metadata, and a `PENDING`/`APPROVED`/`REIMBURSED`/`REJECTED` status;
- `shots.estimated_vfx_cost`, the per-shot estimate that feeds the VFX sandbox projection;
- a server-computed VFX sandbox: projected expenditure, remaining budget, remaining budget after contingency, and the over-cap and contingency-exceeded flags, counting only `HYBRID` and `FULL_VFX` shots;
- capability-gated RPCs, `/api/v1` routes, shared typed-client methods, OpenAPI schemas, private receipt storage, and web/mobile budget and expense screens.

Phase 5A is an estimate sandbox, not an accounting ledger: nothing is posted to a bank, no invoice is issued, and no money moves. The departmental budgets track approved and reimbursed claims.

Phase 1, Phase 2, Phase 3, and Phase 4 remain fully implemented as described below.

## Implemented modules

### Phase 1 — Foundation

- Converted the original Next.js scaffold to a pnpm 12 + Turborepo workspace.
- Added `apps/web`, `apps/mobile`, and shared `api-client`, `types`, `validators`, `config`, and `design-tokens` packages.
- Added root ESLint/TypeScript/Prettier configuration and removed the obsolete npm lockfile.
- Added shared source exports, Next `transpilePackages`, and Expo Metro workspace watching.
- Resolved workspace peer-dependency conflicts.
- Added Supabase Auth profile triggers, production/membership/invitation schema, RLS, and audited transactional operations.
- Added final-owner protection, cascade-safe deletion, and retained audit/event history.
- Added web sign-up/sign-in, production/member/invitation workflows, mobile sign-in/session persistence/production selection, and the shared bearer-authenticated API client.
- Added the OpenAPI 3.1 contract and generated client types.

### Phase 2 — Database and authorization

- Added `supabase/migrations/20261211085648_phase2_production_management.sql`.
- Added 11 production-scoped tables: crew, task categories, tasks, task assignees, task steps, casting actors, planning scenes, call sheets, and the three call-sheet child tables.
- Added seven Phase 2 enums for crew departments/availability, task/casting/call-sheet states, scene completion, and participant confirmation.
- Added production-aware composite foreign keys, uniqueness constraints, indexes, updated-at triggers, and production-delete cleanup.
- Seeded exactly four default task categories for every new and existing production.
- Extended the centralized TypeScript and PostgreSQL capability matrices.
- Added narrow `crew.self.read` and separate `tasks.assigned.read` / `schedules.assigned.read` capabilities.
- Added production isolation and assigned-scope RLS for all Phase 2 tables and child rows.
- Revoked direct authenticated writes to Phase 2 tables.
- Added public `security invoker` mutation wrappers backed by private `security definer` implementations with fixed `search_path`.
- Added transactional Phase 2 audit/event writes and call-sheet duplication history.
- Added the private `casting-photos` storage bucket with MIME/size limits and production-scoped storage policies.

### Phase 2 — API and shared client

- Added crew list/create/self/get/update/availability/delete routes.
- Added task-category list/create/get/update/delete routes.
- Added task list/create/get/update/delete routes with assignee and step replacement semantics.
- Added casting list/create/get/update/delete routes and multipart photo upload.
- Added planning-scene list/create/get/update/delete routes.
- Added call-sheet list/create/get/update/delete and duplication routes with nested assignment semantics.
- Added shared Zod request/query validation for all Phase 2 resources.
- Added Phase 2 methods to `@sampada/api-client`, including `FormData` photo upload.
- Kept the OpenAPI contract and generated client types synchronized.

### Phase 2 — Web and mobile clients

- Added a production-scoped web shell with role-aware navigation for overview, crew, tasks, casting, planning scenes, and call sheets.
- Added functional web CRUD flows for crew records and availability, task categories/tasks, casting profiles, planning scenes, and call sheets, including call-sheet duplication and private photo upload.
- Preserved the Phase 1 member/invitation workspace beneath the new production shell.
- Added a mobile production hub with role-aware resource navigation.
- Added mobile list, create, edit, and delete flows for crew, tasks, casting, planning scenes, and call sheets through the same shared typed client.
- Mobile task and call-sheet entry accepts production-scoped IDs where compact forms cannot present a full relationship picker.

### Phase 2 — Tests

- Added seven focused production-management unit tests across service and repository files.
- Added seven Phase 2 API integration tests using real local Supabase Auth users and the shared typed client.
- Added 94 pgTAP assertions in `supabase/tests/phase2_production_management.test.sql`.

### Phase 3 — Database and authorization

- Added `shots` and `takes` tables scoped by `production_id`, with `shots.scene_id` `ON DELETE RESTRICT`, `takes.shot_id` `ON DELETE CASCADE`, uniqueness per scene/shot, and check constraints.
- Added `shooting_status` and `production_method` enums plus indexes on `(production_id, scene_id)`, `(production_id, shooting_status)`, and `takes(shot_id)`.
- Extended the single production-delete cleanup path to remove takes, then shots, then scenes (the `shots.scene_id` restriction forces this order; a separate Phase 3 trigger would fire too late).
- Added public `security invoker` wrappers over private `security definer` implementations for `create_shot`, `update_shot`, `delete_shot`, `create_take`, `update_take`, and `delete_take`, each with a fixed empty `search_path`.
- Added `approve_shot`, which derives the approver from `auth.uid()`, requires `shots.approve`, requires the take to belong to the shot, marks the take final, sets `FINAL_OK`, and writes `shot.approved` audit/event rows; re-approval of an already-approved shot with its final take is a no-op.
- Extended `create_take` with an optional `take_is_final` argument (the earlier seven-argument signature is dropped in the same migration).
- Granted `SELECT` only on `shots`/`takes` with `shooting.read` RLS policies; direct writes stay revoked.
- Added `shots` and `takes` to the `supabase_realtime` publication.
- Added `20261213093000_phase3_hosted_catchup.sql`, an idempotent replay of the Phase 3 deltas the hosted project is missing.
- Added `20261213100000_phase3_private_grants.sql`, restoring `EXECUTE` on the five private shooting RPCs for `authenticated` (the update/delete migration had revoked the default `PUBLIC` grant without re-granting it, so `security invoker` wrappers failed with `permission denied for function`).

### Phase 3 — API and shared client

- Added shot list/create/get/update/delete and approval routes under `/api/v1/productions/{productionId}/shots`.
- Added take list/create/get/update/delete routes under `/api/v1/productions/{productionId}/takes`.
- Gated reads with `shooting.read`, writes with `shooting.manage`, and approval with `shots.approve`; non-members receive `404`, capability failures `403`.
- Added `shotCreateSchema`, `shotUpdateSchema`, `shotListQuerySchema`, `takeCreateSchema`, `takeUpdateSchema`, `takeListQuerySchema`, and `shotApprovalSchema` (`{ takeId }` only) to `@sampada/validators`.
- Added `Shots`/`Takes` tags, five path items, and the `Shot`/`Take` schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added `shots` and `takes` resource groups to `@sampada/api-client`.
- Added rate limits (60 create/delete/approve, 120 update per user per minute) to every Phase 3 mutating route.

### Phase 3 — Web and mobile clients

- Added the web `Shooting` screen at `/productions/{productionId}/shots`: status filter, search, shot create/edit, expandable take list with take create/edit/delete, and an approval action on each take row.
- Registered the `shooting.read` navigation item and the `shooting.manage`/`shots.approve` action gating in the web production shell.
- Added the mobile **Shooting** resource: shot list, shot form resolved by typing a scene number, expandable takes with take CRUD, and approval.
- Added `ShotCard`/`TakeCard` mobile components and shot/take payload helpers alongside the existing Phase 2 cards/forms.

### Browser end-to-end tests

- Added `@playwright/test` at the workspace root with a shared configuration that builds and starts `apps/web` against the local Supabase stack; the local Supabase URL and publishable key are read from `supabase status -o env`, so no key material is stored in the repository.
- Added four Playwright specs: sign-up and production creation (Phase 1), crew member and task creation (Phase 2), and shot creation, take recording, approval, and status filtering (Phase 3).
- The suite caught a real defect: the web shot form always sent `shootingStatus`, which `ShotCreate` rejects, so every shot creation from the browser failed with a validation error. The payload builders now live in `apps/web/src/components/production-management/shot-payloads.ts`, omit the status on creation, and are covered by unit tests.
- A second, intermittent defect surfaced when the task categories resolved after the form mounted: the form captured its default category once, so the select displayed a category while the submitted payload kept an empty id and the form rejected its own input. The task and shot forms now resolve their default category/scene at render and submit time, so a late-arriving list no longer breaks the form.

### Phase 3 — Tests

- Added 47 pgTAP assertions in `supabase/tests/phase3_shooting_workflow.test.sql` covering schema/enums, wrapper security attributes, direct-write denial, capability gates, CRUD, cross-production rejection, approval semantics/idempotency, cleanup order, publication membership, and execute grants. Approval audit/event counts are scoped to the test production and shot because the file runs with `set local role postgres` (RLS bypassed); the Phase 1 production-deletion event count is scoped to the test owner for the same reason.
- Added seven Phase 3 API integration tests covering isolation, shot/take CRUD, invalid payloads, approval capability denial, cross-shot take rejection, approval success/idempotency, and deletion.
- Added four Phase 3 service unit tests (capability gating, shot/take partial-update merging, final-take flag, removals) and two repository unit tests (`take_is_final` forwarding, `approve_shot` argument shape).

### Phase 4 — Database and authorization

- Added the `edit_entries` table scoped by `production_id`, with `shot_id` `ON DELETE CASCADE`, `take_id` `ON DELETE SET NULL`, a `(production_id, shot_id)` unique constraint, and timecode/reel/transition check constraints.
- Added the `edit_entry_status` enum (`PENDING`, `SELECTED`, `REJECTED`, `ARCHIVED`) plus indexes on `(production_id, status)`, `(production_id, sort_order)`, and `shot_id`.
- Extended the single production-delete cleanup path to remove edit entries before takes and shots.
- Added public `security invoker` wrappers over private `security definer` implementations for `create_edit_entry`, `update_edit_entry`, and `delete_edit_entry`, each with a fixed empty `search_path`.
- Validated the optional take reference inside the create/update implementations, so a take from another shot or production is rejected with a foreign-key error that the API maps to `409 CONFLICT`.
- Granted `SELECT` only on `edit_entries` with an `edit.read` RLS policy; direct writes stay revoked.
- Extended the shared TypeScript and PostgreSQL capability matrices: `edit.read` and `edit.manage`; `DIRECTOR` gained read and manage, `FIRST_ASSISTANT_DIRECTOR` and `DIT` gained read.
- Added `edit_entries` to the `supabase_realtime` publication.
- Added `20261213120000_phase4_hosted_catchup.sql`, an idempotent replay of the whole Phase 4 delta for the hosted project.

### Phase 4 — API and shared client

- Added edit-entry list/create/get/update/delete routes under `/api/v1/productions/{productionId}/edit-entries`.
- Added `summary.csv` and `summary.edl` routes that stream the generated CSV and CMX3600 EDL summaries.
- Gated reads with `edit.read` and writes with `edit.manage`; non-members receive `404`, capability failures `403`.
- Added `editEntryCreateSchema`, `editEntryUpdateSchema`, and `editEntryListQuerySchema` to `@sampada/validators`, including timecode, reel, and transition validation.
- Added the `Edit` tag, four path items, and the `EditEntry` schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added the `editEntries` resource group to `@sampada/api-client`, including the `summaryCsv` and `summaryEdl` text helpers.
- Added rate limits (60 create/delete, 120 update per user per minute) to every Phase 4 mutating route.

### Phase 4 — Web and mobile clients

- Added the web `Edit` screen at `/productions/{productionId}/edit`: status filter, search, entry create/edit form, and entry deletion.
- Registered the `edit.read` navigation item and the `edit.manage` action gating in the web production shell.
- Added the mobile **Edit** resource: entry list, entry form, and entry CRUD through the shared client.
- Added `EditEntryCard` mobile components and entry payload helpers alongside the existing Phase 2/3 cards and forms.
- Added `edit-payloads.ts` with unit tests so the web and mobile clients build the same cut list payload.

### Phase 4 — Tests

- Added 30 pgTAP assertions in `supabase/tests/phase4_edit_workflow.test.sql` covering schema/enums, wrapper security attributes, direct-write denial, capability gates, CRUD, duplicate-shot conflicts, take/shot mismatch rejection, cleanup order, and publication membership.
- Added seven Phase 4 API integration tests covering isolation, entry CRUD, duplicate and take-mismatch conflicts, summary exports, and deletion.
- Added service, repository, payload, and summary unit tests.

### Phase 5A — Database and authorization

- Added the `production_budgets` table with one row per production (`vfx_cap` default `1500000`, `vfx_contingency_percent` default `10`).
- Added the `departments` table with a per-production unique code constrained to `^[A-Z][A-Z0-9_]{1,15}$` and a non-negative allocation.
- Added the `expense_claims` table with a claimant, a composite `(department_id, production_id)` reference to `departments` (`ON DELETE RESTRICT`), a category, a description, a positive amount, a payment mode, receipt metadata, the review and reimbursement metadata, and a status.
- Added the `expense_payment_mode` (`UPI`, `CASH`, `CARD`) and `expense_claim_status` (`PENDING`, `APPROVED`, `REIMBURSED`, `REJECTED`) enums.
- Added `shots.estimated_vfx_cost numeric(12,2)`.
- Added a production seeding trigger that gives every production its budget row and the four default departments (Camera `CAMERA`, Art `ART`, Sound `SOUND`, and Marketing `MARKETING` at `2000000`). **VFX is deliberately not seeded**: VFX spend is tracked by the per-shot estimates in the sandbox.
- Extended the single production-delete cleanup path to remove expense claims, then departments, then the production budget. The claims must go first because `expense_claims.department_id` is `ON DELETE RESTRICT`.
- Added public `security invoker` wrappers over private `security definer` implementations for `update_production_budget`, `set_shot_vfx_estimate`, `create_department`, `update_department`, `delete_department`, `create_expense_claim`, `update_expense_claim`, `attach_expense_receipt`, `approve_expense_claim`, `reject_expense_claim`, `reimburse_expense_claim`, and `delete_expense_claim`, each with a fixed empty `search_path`.
- The expense-claim transition RPCs raise `object_not_in_prerequisite_state` (`55000`) for an invalid transition, so the API maps it to `409 CONFLICT` rather than to a validation error.
- Extended the shared TypeScript and PostgreSQL capability matrices with `budgets.read`, `budgets.manage`, `expenses.submit`, and `expenses.review`.
- `LINE_PRODUCER` holds all four finance capabilities and also gained `shooting.read`, because the budget screen must list the shots of the production to attach a VFX estimate to, and the `shots` RLS policy requires `shooting.read`. No other role's shooting access changed.
- `CREW_MEMBER` keeps `expenses.submit` only, so it can file a claim without seeing the budget figures or anyone else's claims.
- Granted `SELECT` only on the three Phase 5 tables, with RLS policies: budgets need `budgets.read`, departments need `budgets.read` or `expenses.submit`, and expense claims need `expenses.review` or claim ownership.
- Added the `department_budget_totals` view with `security_invoker = true`, so the expense-claim RLS policy stays in force while the view aggregates.
- Added the private `expense-receipts` Supabase Storage bucket (5 MiB; JPEG, PNG, WebP, PDF) with production-scoped storage policies that derive the production and the claim from the object path.
- Added the three Phase 5 tables to the `supabase_realtime` publication.
- Added `20261214092000_phase5_hosted_catchup.sql`, an idempotent replay of the whole Phase 5A delta for the hosted project. All fifteen function bodies it replays are byte-identical to the corresponding definitions in the Phase 5A migrations.

### Phase 5A — API and shared client

- Added budget routes under `/api/v1/productions/{productionId}/budget` (`GET` with `budgets.read`, `PATCH` with `budgets.manage`) and the shot estimate route `/shots/{shotId}/vfx-estimate`.
- Added department list/create/get/update/delete routes under `/departments`.
- Added expense-claim list/create/get/update/delete routes under `/expenses`, the multipart `/expenses/{expenseId}/receipt` route, and the `/approve`, `/reject`, and `/reimburse` transition routes.
- Added `budgetUpdateSchema`, `shotVfxEstimateSchema`, `departmentCreateSchema`, `departmentUpdateSchema`, `expenseClaimCreateSchema`, `expenseClaimUpdateSchema`, `expenseClaimReviewSchema`, `expenseClaimReimbursementSchema`, and `expenseClaimListQuerySchema` to `@sampada/validators`.
- Added the `Finance` tag, the Phase 5A path items, and the `Budget`/`Department`/`ExpenseClaim` schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added the `budget`, `departments`, and `expenses` resource groups to `@sampada/api-client`, plus the `ApiFile` type and the `createFileFormData` helper.
- Added rate limits (60 create/delete, 120 update per user per minute; 30 receipt uploads) to every Phase 5A mutating route.

### Phase 5A — Web and mobile clients

- Added the web **Budget** screen at `/productions/{productionId}/budget`: the VFX sandbox summary, the cap and contingency editor, the per-shot estimate list, and the departmental budgets.
- Added the web **Expenses** screen at `/productions/{productionId}/expenses`: the claim list with filters, the submit form, the review and reimburse actions, and the receipt upload.
- Registered the `budgets.read` and `expenses.submit` navigation items and the corresponding action gating in the web production shell. The two screens are separate routes so a role that can file a claim without reading budgets is still routed somewhere useful.
- Added the mobile **Budget** and **Expenses** resources: the sandbox summary, the department and estimate cards, and the claim cards with the submit/review/reimburse actions.
- Added `finance-payloads.ts` with unit tests so the web and mobile clients build the same finance payloads.

### Phase 5A — Tests

- Added 52 pgTAP assertions in `supabase/tests/phase5_finance_workflow.test.sql` covering the schema and enums, the seeded departments, wrapper security attributes, direct-write denial, the capability gates across owner/producer/line-producer/crew/director roles, budget and department CRUD, the expense-claim state machine, receipt metadata, the cleanup order, and publication membership.
- Added 13 Phase 5A API integration tests covering isolation, the budget overview and update, the shot estimate, the VFX projection, department CRUD, the claim lifecycle, the receipt upload, and the invalid-transition conflict.
- Added unit tests for the VFX sandbox projection (`budget-summary.test.ts`), the finance service capability gates and partial-update merging, the finance payload builders, and the receipt cleanup on claim deletion.

### Phase 5A — Deployment

- Applied `20261214092000_phase5_hosted_catchup.sql` to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection, in a single transaction, after a `pg_dump` schema-and-data backup.
- Verified the hosted Phase 5A contract in place: the three tables and two enums, RLS enabled with three policies, the `department_budget_totals` view with `security_invoker`, twelve public wrappers over twelve private implementations, `EXECUTE` granted to `authenticated` on both layers, the private storage helper grants, the private `expense-receipts` bucket with its four storage policies, Realtime publication membership, the capability matrix, and the seeded budget and departments for all ten hosted productions.
- Exercised the hosted HTTP path end to end: hosted Auth sign-in, production/scene/shot creation, the budget overview, a cap update, a shot VFX estimate, the projection, department creation, an expense claim, a private receipt upload with a signed URL, approve, reimburse, the invalid-transition conflict, the departmental spend projection, and the production cleanup.
- Removed every verification record afterwards. Hosted operational counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `expense_claims=0`, `receipt objects=0`).

### Documentation

- Updated `README.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `SECURITY.md`, `DEVELOPMENT.md`, and `DEVELOPMENT_PROGRESS.md` for the actual Phase 2, Phase 3, and Phase 4 implementations.
- Added the tracked `.env.example` with placeholders only.

## Verification record

The following local checks were run during the Phase 5A implementation and documentation verification pass:

| Check                     | Result                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`          | Passed; 6 workspace typecheck tasks successful                                                                                                                      |
| `pnpm lint`               | Passed; all workspace lint tasks successful with zero warnings                                                                                                      |
| `pnpm test`               | Passed; 11 web unit test files, 74 tests                                                                                                                            |
| `pnpm test:integration`   | Passed; 5 integration files, 36 tests against local Supabase Auth and the route handlers (`.env.integration.local`)                                                 |
| `pnpm db:test`            | Passed; 5 pgTAP files, 251 assertions total                                                                                                                         |
| `pnpm build`              | Passed; Next.js production build (including `/productions/[productionId]/budget` and `/expenses`) and Expo web export                                               |
| `pnpm format:check`       | Passed; all matched files use Prettier code style                                                                                                                   |
| `supabase db lint`        | Passed; no schema errors on the local database                                                                                                                      |
| `supabase db advisors`    | Passed; no local issues reported                                                                                                                                    |
| `git diff --check`        | Passed                                                                                                                                                              |
| Hosted Phase 5A migration | Applied to `musvexzjhqhbjvanpaus` over the Postgres connection after a `pg_dump` schema-and-data backup; verified in place with a CRUD and capability round trip    |
| `pnpm test:e2e`           | Passed; 8 Playwright browser tests against the local stack and a production build of the web app                                                                    |
| Hosted HTTP smoke test    | Passed; hosted Auth sign-in → hosted PostgREST → `/api/v1` production, scene, shot, budget, estimate, department, expense, receipt, approve, reimburse, and cleanup |

The Phase 5A hosted verification confirmed, against the live hosted database: the three Phase 5 tables with RLS enabled and their three policies, the `department_budget_totals` view with `security_invoker = true`, twelve public `security invoker` wrappers over twelve private `security definer` implementations with `search_path = ''`, `EXECUTE` granted to `authenticated` on both layers, the private storage helper grants, the private `expense-receipts` bucket with its four storage policies, Realtime publication membership, the extended capability matrix (`LINE_PRODUCER` holds the finance capabilities and `shooting.read`, `CREW_MEMBER` holds `expenses.submit` only), and the seeded budget row and four departments for every hosted production. The hosted HTTP smoke test then exercised the full hosted path with a production build of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), the `/api/v1` routes for production, scene, and shot creation, the budget overview, a cap update, a shot VFX estimate, the VFX projection, department creation, an expense claim, a private receipt upload that returned a signed URL, approve, reimburse, the invalid-transition conflict (`409 CONFLICT`), the departmental spend projection, and the production cleanup. Every verification record was removed afterwards, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `expense_claims=0`, `receipt objects=0`).

Two defects were found and fixed during the Phase 5A work. First, the storage upload failed with `permission denied for function can_access_expense_storage`: the private storage helper was revoked from `PUBLIC` and `anon` but never re-granted to `authenticated`, and the same gap broke the Phase 2 casting-photo upload. Second, an expense-claim transition conflict was surfaced as a `400 VALIDATION_ERROR` because the RPCs raised `check_violation` for a state that the current status does not allow; they now raise `object_not_in_prerequisite_state` (`55000`), which the API maps to `409 CONFLICT`.

The following local checks were run during the Phase 4 implementation and documentation verification pass:

| Check                    | Result                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`         | Passed; 6 workspace typecheck tasks successful                                                                                                                   |
| `pnpm lint`              | Passed; all workspace lint tasks successful with zero warnings                                                                                                   |
| `pnpm test`              | Passed; 10 workspace test tasks successful (web: 52 unit tests)                                                                                                  |
| `pnpm test:integration`  | Passed; 4 integration files, 23 tests against local Supabase Auth and the route handlers (`.env.integration.local`)                                              |
| `pnpm db:test`           | Passed; 4 pgTAP files, 199 assertions total                                                                                                                      |
| `pnpm build`             | Passed; Next.js production build (including `/productions/[productionId]/edit`) and Expo web export                                                              |
| `pnpm format:check`      | Passed; all matched files use Prettier code style                                                                                                                |
| `supabase db lint`       | Passed; no schema errors on the local database                                                                                                                   |
| `supabase db advisors`   | Passed; no local issues reported                                                                                                                                 |
| `git diff --check`       | Passed                                                                                                                                                           |
| Hosted Phase 4 migration | Applied to `musvexzjhqhbjvanpaus` over the Postgres connection after a `pg_dump` schema-and-data backup; verified in place with a CRUD and capability round trip |
| `pnpm test:e2e`          | Passed; 6 Playwright browser tests against the local stack and a production build of the web app                                                                 |
| Hosted HTTP smoke test   | Passed; hosted Auth sign-in → hosted PostgREST → `/api/v1` production, scene, shot, take, cut list, CSV/EDL summaries, and cleanup                               |

The hosted verification confirmed, against the live hosted database: all seven public Phase 3 wrappers with the expected signatures, `security invoker` over `security definer` implementations with `search_path = ''`, `EXECUTE` granted to `authenticated` on both layers, the approval idempotency guard (one audit row and one production event after a repeated approval), the consolidated production cleanup with the superseded `productions_cleanup_phase3` trigger and function removed, `CAMERA` denial of approval while `shooting.manage` updates succeed, outsider denial of deletes, and `delete_take`/`delete_shot`/`delete_production` returning the deleted identifiers. The verification transaction was rolled back, so hosted row counts are unchanged.

The Phase 4 hosted verification confirmed, against the live hosted database: the `edit_entry_status` enum values, the `edit_entries` table with RLS enabled, the `edit_entries_select_authorized` policy, Realtime publication membership, three public `security invoker` wrappers over three private `security definer` implementations, `EXECUTE` granted to `authenticated` on both layers, the extended capability matrix (`EDITOR` and `DIRECTOR` can manage the cut list, `DIT` can read it, `CAMERA` cannot read it), and the cleanup trigger removing edit entries before takes and shots.

The hosted HTTP smoke test then exercised the full hosted path with a production build of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), a hosted PostgREST RPC call (`POST /rest/v1/rpc/create_production`), and the `/api/v1` routes for production, scene, shot, and take creation, listing, shot approval (`FINAL_OK`, `approvedBy` = the calling user, the take marked `is_final`), an idempotent second approval, and take/shot/scene/production deletion. The take and shot rows were re-read directly through hosted PostgREST to confirm the final state, and every record was deleted afterwards: hosted operational counts are back to the pre-verification values (`productions=10`, `shots=4`, `takes=2`, `production_members=18`, `scenes=12`), and the temporary Auth users were removed. The append-only audit trail keeps the verification records by design — `audit_logs` and `production_events` grew from 123 to 152 rows, with `production_id` set to `NULL` for the deleted verification productions.

The Phase 4 hosted HTTP smoke test repeated that path for the cut list: hosted Auth sign-in, production/scene/shot/take creation, cut list entry creation with a selected take, a duplicate entry for the same shot rejected with `409 CONFLICT`, listing, status filtering, a partial update that cleared nullable columns, the CSV and CMX3600 EDL summary downloads, and deletion of the entry and the production. The verification records were deleted afterwards, so hosted operational counts are unchanged (`productions=10`, `shots=4`, `takes=2`, `scenes=12`, `production_members=18`, `edit_entries=0`); the append-only audit trail keeps the three verification rows (`edit_entry.created`, `edit_entry.updated`, `edit_entry.deleted`) with `production_id` set to `NULL`.

The hosted HTTP smoke test then exercised the full hosted path with a production build of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), a hosted PostgREST RPC call (`POST /rest/v1/rpc/create_production`), and the `/api/v1` routes for production, scene, shot, and take creation, listing, shot approval (`FINAL_OK`, `approvedBy` = the calling user, the take marked `is_final`), an idempotent second approval, and take/shot/scene/production deletion. The take and shot rows were re-read directly through hosted PostgREST to confirm the final state, and every record was deleted afterwards: hosted operational counts are back to the pre-verification values (`productions=10`, `shots=4`, `takes=2`, `production_members=18`, `scenes=12`), and the temporary Auth users were removed. The append-only audit trail keeps the verification records by design — `audit_logs` and `production_events` grew from 123 to 152 rows, with `production_id` set to `NULL` for the deleted verification productions.

The Phase 3 integration suite covers authentication and production isolation for shots/takes, shot and take CRUD, invalid payloads, cross-production references, approval capability denial, cross-shot take rejection, approval success with final-take marking, idempotent re-approval, and deletion.

The pgTAP suite independently covers Phase 1 foundation, Phase 2 schema/RLS/RPC/audit behavior, Phase 3 schema shape, wrapper/function security attributes, direct-write denial, capability gates, approval semantics, cleanup order, and publication membership, and Phase 4 cut list schema, capability gates, conflict handling, cleanup order, and publication membership.

The Phase 4 integration suite covers authentication and production isolation for cut list entries, entry CRUD, complete-replacement updates, duplicate-shot and take-mismatch conflicts, the CSV/EDL summary downloads, and deletion.

Hosted advisors were also read for project `musvexzjhqhbjvanpaus`: security shows one pre-existing warning (leaked-password protection disabled in Auth settings), performance shows the pre-existing unindexed-FK/unused-index findings plus the Phase 3 foreign keys, and health reports no issues.

## Client/UI status

| Surface                                    | Implemented                                                                        | Verification / implementation status                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Phase 1 web workflows                      | Sign-in, productions, members, roles, invitations                                  | Browser E2E covers sign-up and production creation; member and invitation flows are untested                           |
| Phase 1 mobile workflows                   | Sign-in, secure session, production selection                                      | Code-level checks only; native-device behavior was not run                                                             |
| Phase 2 backend/API/database/client        | Database, API, service/repository, and shared client                               | Local unit, integration, database, type, lint, and build checks; hosted Phase 3 contract verified in place             |
| Phase 2 web management screens             | Role-aware shell and CRUD flows for all Phase 2 resources                          | Browser E2E covers crew and task creation; typecheck, lint, and build pass                                             |
| Phase 2 mobile management screens          | Production hub and list/create/edit/delete resource flows                          | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                          |
| Phase 3 backend/API/database/client        | Shots/takes/approval database, API, service/repository, and client                 | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified           |
| Phase 3 web shooting screen                | Shot list/filter/form, take panel, approval action                                 | Browser E2E covers shot creation, take recording, approval, and status filtering                                       |
| Phase 3 mobile shooting screen             | Shot list/form, nested takes, approval action                                      | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                          |
| Phase 4 backend/API/database/client        | Cut list database, API, service/repository, summaries, and client                  | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified           |
| Phase 4 web cut list screen                | Entry list/filter/form, status edits, deletion                                     | Browser E2E covers entry creation, status update, status filtering, and deletion                                       |
| Phase 4 mobile cut list screen             | Entry list/form and entry CRUD                                                     | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                          |
| Phase 5A backend/API/database/client       | Budget/department/expense database, API, service/repository, and client            | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified           |
| Phase 5A web budget and expense screens    | VFX sandbox, shot estimates, departmental budgets, claim lifecycle, receipt upload | Browser E2E covers the projection, the cap update, the shot estimate, the departmental budget, and the claim lifecycle |
| Phase 5A mobile budget and expense screens | Sandbox summary, department/estimate/claim cards                                   | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                          |

Both clients invoke the same `@sampada/api-client` methods. The web client supports full nested call-sheet relationship editing; the compact mobile forms expose core call-sheet fields and copy/duplicate existing call sheets. The mobile shot form resolves a scene by typing its scene number because no picker component exists.

## Acceptance checklist

### Phase 1

- [x] User can sign in.
- [x] User can create a production.
- [x] User can invite and add a member through the supported workflow.
- [x] Membership roles are enforced by the API.
- [x] Web and mobile retrieve the same Phase 1 production data through the shared API client.
- [x] Cross-production access is blocked by API, RLS, and database authorization.

### Phase 2 backend/API

- [x] Crew records can be managed with production isolation.
- [x] A crew member can read only their linked self profile and manage only their own availability.
- [x] Task categories and tasks support CRUD, assignees, and ordered steps.
- [x] Casting profiles support CRUD and private photo upload.
- [x] Planning scenes support CRUD and reject cross-production references.
- [x] Call sheets support nested assignments, retained/replacement update semantics, and duplication.
- [x] Crew members receive assigned task/category and call-sheet scope without broad directory access.
- [x] Phase 2 mutations are transactional and audited.
- [x] The OpenAPI contract, generated types, and shared client cover the implemented routes.

### Phase 3 backend/API

- [x] Shots support CRUD under a planning scene with production isolation.
- [x] Takes support CRUD under a shot, with cross-production shot references rejected.
- [x] Shot approval requires `shots.approve`, accepts only a take of that shot, and is idempotent.
- [x] Shot/take mutations are transactional and audited (`shot.*`, `take.*` actions).
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 3 routes.
- [x] Web and mobile expose the shooting workflow through the shared client.

### Phase 3 UI and deployment

- [x] The web shooting screen implements shot and take CRUD plus approval.
- [x] The mobile shooting resource implements shot and take CRUD plus approval.
- [x] Browser E2E covers the Phase 1, Phase 2, and Phase 3 web workflows.
- [ ] Native-device behavior is verified.
- [x] Hosted Phase 3 catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP (hosted Auth → hosted PostgREST → `/api/v1`, with cleanup).
- [ ] Transactional invitation email is configured and verified.

### Phase 4 backend/API

- [x] Cut list entries support CRUD with production isolation and one entry per shot.
- [x] A selected take must belong to the referenced shot and production.
- [x] Reads require `edit.read` and writes require `edit.manage`.
- [x] Cut list mutations are transactional and audited (`edit_entry.*` actions).
- [x] CSV and CMX3600 EDL summaries are generated server-side from the stored cut order.
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 4 routes.
- [x] Web and mobile expose the cut list through the shared client.

### Phase 4 UI and deployment

- [x] The web cut list screen implements entry CRUD plus status editing.
- [x] The mobile cut list resource implements entry CRUD.
- [x] Browser E2E covers the Phase 1-4 web workflows.
- [x] Hosted Phase 4 catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP for the cut list, with cleanup.
- [ ] Native-device behavior is verified.
- [ ] Transactional invitation email is configured and verified.

### Phase 5A backend/API

- [x] Every production has a VFX cap, a contingency percentage, and the four seeded departments.
- [x] The VFX sandbox projects only the hybrid and full-VFX shots and reports the over-cap and contingency-exceeded flags.
- [x] A shot carries a VFX estimate that is written through a budget-scoped RPC.
- [x] Departmental budgets support CRUD with a unique per-production code.
- [x] Expense claims support submission, editing, and deletion while `PENDING`, and the `PENDING` → `APPROVED` → `REIMBURSED` / `REJECTED` lifecycle.
- [x] Only the claimant can edit or delete their own claim; an invalid transition returns `409 CONFLICT`.
- [x] Reads require `budgets.read`/`expenses.submit` and writes require `budgets.manage`/`expenses.review`.
- [x] Receipts are stored privately and served through short-lived signed URLs.
- [x] Finance mutations are transactional and audited (`production_budget.*`, `shot.vfx_estimate_updated`, `department.*`, `expense_claim.*`).
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 5A routes.
- [x] Web and mobile expose the budgets and expenses through the shared client.

### Phase 5A UI and deployment

- [x] The web budget screen implements the VFX sandbox, the cap editor, the shot estimates, and the departmental budgets.
- [x] The web expense screen implements the claim list, submission, review, reimbursement, and the receipt upload.
- [x] The mobile budget and expense resources implement the same flows.
- [x] Browser E2E covers the Phase 1-5A web workflows.
- [x] Hosted Phase 5A catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP for the finance workflow, with cleanup.
- [ ] Native-device behavior is verified.
- [ ] Transactional invitation email is configured and verified.

## Pending work

### Next client task

1. Implement Phase 5B — the moodboard canvas: `moodboards`/`moodboard_cards` tables, pan/zoom (55–150%), drag, snap-to-grid, image/text/colour-swatch cards, and a persisted layout.
2. Extend the browser suite to casting photo upload, call-sheet duplication, and invitation acceptance.
3. Verify the mobile flows on a physical iOS and Android device.
4. Add richer mobile relationship pickers and native casting-photo selection when those platform interactions are validated on-device.

### Later phases

- Phase 5B: moodboard canvas.
- Phase 6: channels, messages, threads, notifications, Expo push notifications (and Realtime subscriptions for `shots`/`takes`/`edit_entries`/`expense_claims`).
- Phase 7: storage abstraction, R2, Google Drive, and general signed upload/download workflows.
- Phase 8: production security/performance review, monitoring, backup/recovery, deployment.

## Known issues and limitations

1. **Invitation email is not implemented.** No email provider credentials or selected provider are configured. The authorized inviter receives the token and acceptance URL directly. This is intentionally documented, not presented as email delivery.
2. **The hosted project is not CLI-managed.** `20261213093000_phase3_hosted_catchup.sql`, `20261213100000_phase3_private_grants.sql`, `20261213120000_phase4_hosted_catchup.sql`, and `20261214092000_phase5_hosted_catchup.sql` were applied to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection after a `pg_dump` schema-and-data backup, and the hosted database contract was verified in place (signatures, `security invoker`/`security definer` split, execute grants, capability matrix, and a CRUD plus capability-denial round trip). The hosted project has no Supabase CLI migration ledger, so future schema changes must be applied as reviewed SQL rather than `supabase db push`. The hosted publishable key in `apps/web/.env.local` was stale (auth requests returned `401 Invalid API key`) and was replaced with the currently enabled key.
3. **Rate limiting is process-local.** It is not suitable as a distributed production limiter without shared storage.
4. **Browser E2E is limited to the core workflows.** Playwright covers sign-up, production creation, crew and task creation, the shooting workflow, the editorial cut list, and the Phase 5A budget and expense flows. Casting photo upload, call-sheet duplication, invitation acceptance, and mobile flows are not covered by browser tests yet.
5. **No native-device test run was performed.** Mobile typecheck, lint, unit checks, and Expo web export are not native-device verification.
6. **Browser coverage is partial and native-device behavior is unverified.** Playwright covers sign-up, production creation, crew and task creation, the shooting workflow, the cut list, and the finance workflow. Casting photo upload, call-sheet duplication, invitation acceptance, and all native-device flows remain untested.
7. **External media providers are deferred.** Casting photos and expense receipts use private Supabase Storage; R2 and Google Drive are not configured or implemented. Shot clip filenames are metadata only.
8. **No Realtime client subscriptions.** `shots`, `takes`, `edit_entries`, `production_budgets`, `departments`, `expense_claims`, and `production_events` are published, but no application code subscribes yet.
9. **Hosted Auth hardening is untouched.** Leaked-password protection is disabled on the hosted project; enabling it is a dashboard setting, not a repository change.
10. **Deleting a production does not delete its storage objects.** The casting photos and expense receipts stay in their private buckets, unreachable because the storage policies resolve the production from the object path and the production no longer exists, but they are still billed storage. Deleting an expense claim does remove its receipt. The same gap already existed for casting photos in Phase 2; fixing it for both buckets requires an app-level or service-role cleanup path that does not exist yet.
11. **The VFX sandbox is an estimate sandbox, not an accounting ledger.** It projects persisted per-shot estimates against a cap. It does not book, post, or settle money, and it has no notion of invoices, vendors, or payment runs.

## Architectural decisions

- Next.js Route Handlers host the API.
- Every API database operation uses a caller-scoped Supabase client, preserving RLS and avoiding service-role credentials.
- Authorization uses explicit centralized capabilities mirrored in PostgreSQL.
- Audited state transitions use `security definer` implementations in `private` and `security invoker` public wrappers.
- Production creation atomically creates the owner membership, audit row, and event.
- Phase 2 mutations use the same transactional wrapper/implementation pattern.
- Assigned task/schedule scope is separate from broad task/schedule scope.
- Call-sheet nested arrays use replacement semantics when supplied and retention semantics when omitted.
- Planning scenes stay separate from shooting records: `scenes` anchor `shots`, and approval state lives on the shot.
- Shot approval derives the approver from `auth.uid()`; the API never accepts a caller-supplied approver.
- Shooting rows carry `production_id` directly so they are production-scoped without joining through `scenes`.
- Cut list entries carry `production_id` directly, are unique per shot, and validate their optional take reference inside the database transaction.
- CSV and EDL summaries are generated server-side from the stored cut order so the handoff files match the editor's view.
- Casting photos use a private Supabase Storage bucket and short-lived signed URLs.
- Expense receipts use a second private Supabase Storage bucket and short-lived signed URLs, because a receipt is financial evidence.
- The VFX sandbox projects persisted per-shot estimates; it never books, posts, or settles money.
- Financial read, financial management, claim submission, and claim review are four separate capabilities.
- The budget and expense screens are separate navigation entries so a role that can file a claim without reading budgets is still routed somewhere useful.
- Audit/event history survives production deletion.
- Shared packages export TypeScript source.
- `docs/openapi.yaml` is the contract source and generated client types are committed.
- The strict four-color design system contains only `#111111`, `#191919`, `#7F7F7F`, and `#FFFFFF`, with zero radius and Manrope.

## Required external credentials

| Integration                          | Status                                   | Requirement                                                                                               |
| ------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Hosted Supabase project              | Reachable; Phase 5A applied and verified | Keep the hosted schema in sync as reviewed SQL and re-run the hosted HTTP smoke test after schema changes |
| Transactional email provider         | Unconfigured                             | Provider selection, account, sender/domain, API credentials                                               |
| Cloudflare R2                        | Deferred to Phase 7                      | Account ID, bucket, endpoint, access/secret keys                                                          |
| Google Drive OAuth                   | Deferred to Phase 7                      | OAuth client ID/secret and redirect configuration                                                         |
| Production monitoring/error tracking | Deferred to Phase 8                      | Vendor selection and project credentials                                                                  |

## Next implementation tasks

1. Keep all changes uncommitted unless the repository owner explicitly requests a commit.
2. Implement Phase 5B — the moodboard canvas.
3. Re-run the hosted HTTP smoke test (hosted Auth → hosted PostgREST → `/api/v1`) after any further hosted schema change.
4. Extend browser E2E coverage to casting, call sheets, and invitations.
5. Verify the mobile flows on physical iOS and Android devices.
6. Keep browser, native-device, and hosted checks explicitly blocked until they are actually run.
