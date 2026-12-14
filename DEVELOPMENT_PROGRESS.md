# Development Progress

Last updated: 2026-12-14

## Current phase

**Phase 6 — Communication. Phase 6A (channels, messages, and threads) and Phase 6B (notifications, preferences, unit alerts, and Expo push tokens) are implemented and verified. Phase 7 (the storage abstraction) is the next implementation task.**

The implemented Phase 6B scope is:

- `notifications` scoped by `production_id`, with a recipient, an optional actor, a `MESSAGE`/`UNIT_ALERT` kind, the message or the unit alert that caused it, a title, a body, a read marker, and a push marker;
- a personal inbox: the select policy is `recipient_id = auth.uid()`, so a member never sees another member's inbox, and a notification of another member is reported as `404 NOT_FOUND`;
- `notification_preferences` scoped by `production_id`, one row per member and production, with independent switches for message notifications, unit-alert notifications, push notifications, and in-app notifications. A member without a stored row has the effective defaults (everything on);
- `unit_alerts` scoped by `production_id`, with a title, a body, and an `INFO`/`WARNING`/`CRITICAL` severity;
- `push_tokens`, the device registrations, owned by the member that registered them. The API returns only a masked suffix of the token, a token is handed over when the device signs in as another user, and only the owner may remove it;
- the notification fan-out is raised **by the database**: the trigger `private.deliver_message_notifications()` writes one notification per other member after a message insert, and `private.create_unit_alert()` does the same for a broadcast. Both read the preferences of the recipient in the same transaction, so a member that turned a kind off is not notified at all, and the author or the sender is never notified about their own action;
- the new capability `alerts.manage`, held by `OWNER` and `PRODUCER` only, guards the unit-alert broadcast;
- `/api/v1` routes for the inbox, the unread count, the read markers, the preferences, the unit alerts, and the push tokens, plus shared typed-client methods, OpenAPI schemas, a web notification screen, and a mobile notification resource;
- a real push delivery: the dispatcher reads the rows of the recipients with a server-only service-role client, posts to `https://exp.host/--/api/v2/push/send`, marks the notifications that Expo accepted as pushed, and removes a token that Expo reports as `DeviceNotRegistered`. A server without the push configuration answers `503 CONFIGURATION_ERROR` with an explicit message instead of a fake success.

Phase 6B does **not** add email delivery, a push scheduler, or a delivery to a physical device: the transport was exercised against the real Expo endpoint with a synthetic token, which proves the rejection path and the dead-token cleanup, but a delivery to a real phone needs a physical device with an Expo token. The dispatch runs after a mutation and through the `push-dispatch` route, but no cron job calls the route on a schedule yet.

The implemented Phase 6A scope is:

- `channels` scoped by `production_id`, with a name, a description, and a `GENERAL`/`ANNOUNCEMENTS` channel type;
- a unique channel name per production, compared without case and without surrounding whitespace;
- `messages` scoped by `production_id`, with a body, an author, and an optional parent message;
- threads of exactly two levels: a root message and its replies. The composite foreign key `(parent_message_id, channel_id)` enforces that a reply always belongs to the same channel as its parent, and a reply can never carry replies of its own;
- a database-maintained `reply_count` on every root message, so the thread badge never drifts from the replies it counts;
- capability-gated RPCs, `/api/v1` routes, shared typed-client methods, OpenAPI schemas, a web channel screen with a live Realtime subscription, and a mobile channel resource;
- the announcements rule (posting in an `ANNOUNCEMENTS` channel additionally requires `channels.manage`) and the author-only rule (only the author of a message can edit or delete it), both enforced in the database.

The Realtime subscription covers the channels, the messages, and the notifications of the active production only; every other published table is still read on demand.

The implemented Phase 5A scope is:

- `production_budgets` scoped by `production_id`, with a VFX cap (default `1500000`) and a VFX contingency percentage (default `10`);
- `departments` scoped by `production_id`, with a name, a unique uppercase code, and an allocated amount, seeded per production with Camera, Art, Sound, and Marketing;
- `expense_claims` scoped by `production_id`, with a claimant, department, category, description, amount, payment mode, private receipt metadata, and a `PENDING`/`APPROVED`/`REIMBURSED`/`REJECTED` status;
- `shots.estimated_vfx_cost`, the per-shot estimate that feeds the VFX sandbox projection;
- a server-computed VFX sandbox: projected expenditure, remaining budget, remaining budget after contingency, and the over-cap and contingency-exceeded flags, counting only `HYBRID` and `FULL_VFX` shots;
- capability-gated RPCs, `/api/v1` routes, shared typed-client methods, OpenAPI schemas, private receipt storage, and web/mobile budget and expense screens.

Phase 5A is an estimate sandbox, not an accounting ledger: nothing is posted to a bank, no invoice is issued, and no money moves. The departmental budgets track approved and reimbursed claims.

The implemented Phase 5B scope is:

- `moodboards` scoped by `production_id`, with a title, a description, and a card count;
- `moodboard_cards` scoped by `production_id`, with an `IMAGE`/`TEXT`/`COLOUR_SWATCH` type, a position, a size, a layer, the content, the image metadata, a colour, and a `version`;
- an infinite canvas: a position is stored in canvas units rather than pixels, so the same layout renders correctly at every zoom level;
- a shared snap-to-grid step of 8 canvas units, mirrored in `MOODBOARD_GRID_SIZE` and in `private.snap_to_moodboard_grid`, so the client and the database agree on where a card lands;
- pan and zoom between 55% and 150%, drag-to-move, and keyboard nudging;
- optimistic concurrency through the per-card `version`: a move or an edit that carries a stale `expected_version` is rejected with `409 CONFLICT`;
- a dedicated drag RPC that writes only the position, the layer, and the version, so a drag never rewrites the content of a card;
- private moodboard images in the `moodboard-images` bucket, served through short-lived signed URLs;
- capability-gated RPCs, `/api/v1` routes, shared typed-client methods, OpenAPI schemas, and web/mobile moodboard screens.

Phase 5B does **not** add realtime collaboration or live cursors: the board is refreshed on demand, and the version column only protects against silent overwrites.

Phase 1, Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B remain fully implemented as described below.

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

### Phase 5B — Database and authorization

- Added the `moodboards` table with a title, a nullable description, a creator, and a `(id, production_id)` unique key for the composite foreign key.
- Added the `moodboard_cards` table with a composite `(moodboard_id, production_id)` reference to `moodboards` (`ON DELETE CASCADE`), the card type, the position and the size in canvas units, the layer, the content, the image metadata, the colour, and the `version`.
- Added the `moodboard_card_type` enum (`IMAGE`, `TEXT`, `COLOUR_SWATCH`).
- The position is stored in **canvas units**, not pixels, so the same layout renders correctly at every zoom level. The server snaps a position to the shared eight-unit grid through `private.snap_to_moodboard_grid(value) = round(value / 8) * 8`, which mirrors `MOODBOARD_GRID_SIZE` in `@sampada/types`. The step is duplicated on purpose: the client snaps for a responsive drag, the database snaps for canonical storage.
- The `version` column is the optimistic-concurrency token. Every update increments it, and an update that carries a stale `expected_version` raises `object_not_in_prerequisite_state` (`55000`), which the API maps to `409 CONFLICT`. The same SQLSTATE the expense-claim state machine uses, so the API needed no new error mapping.
- Added `private.set_moodboard_updated_at()`, which stamps `clock_timestamp()` rather than `now()`, because a moodboard card is updated by short, frequent drag requests and the timestamp must reflect the moment of the update.
- Extended the single production-delete cleanup path to remove moodboard cards, then moodboards.
- Added public `security invoker` wrappers over private `security definer` implementations for `create_moodboard`, `update_moodboard`, `delete_moodboard`, `create_moodboard_card`, `update_moodboard_card`, `move_moodboard_card`, `attach_moodboard_card_image`, and `delete_moodboard_card`, each with a fixed empty `search_path`.
- `move_moodboard_card` writes only the position, the layer, and the version, so a drag never rewrites the content of a card; it still writes a `moodboard_card.updated` audit row.
- Granted `SELECT` only on the two Phase 5B tables, with RLS policies that read the `moodboards.read` capability; direct writes stay revoked.
- The Phase 5B capabilities (`moodboards.read`, `moodboards.manage`) already existed in the Phase 1 matrix, so **no capability-matrix change was needed**. `OWNER`, `PRODUCER`, and `DIRECTOR` hold them.
- Added the private `moodboard-images` Supabase Storage bucket (5 MiB; JPEG, PNG, WebP) with object paths `{productionId}/{moodboardId}/{cardId}/{uuid}.{ext}` and four production-scoped storage policies that resolve the production from the first path segment.
- Added the two Phase 5B tables to the `supabase_realtime` publication.
- Added `20261214101500_phase5b_hosted_catchup.sql`, an idempotent replay of the whole Phase 5B delta for the hosted project. All twenty-two function bodies it replays are byte-identical to the corresponding definitions in the Phase 5B migrations; `scripts/build-phase5b-hosted-catchup.py` generates the file and fails when a body drifts.

### Phase 5B — API and shared client

- Added moodboard list/create/get/update/delete routes under `/api/v1/productions/{productionId}/moodboards`.
- Added card list/create/update/delete routes under `/moodboards/{moodboardId}/cards`, the `/cards/{cardId}/move` drag route, and the multipart `/cards/{cardId}/image` upload route.
- Added `moodboardCreateSchema`, `moodboardUpdateSchema`, `moodboardCardCreateSchema`, `moodboardCardUpdateSchema`, `moodboardCardMoveSchema`, and `moodboardListQuerySchema` to `@sampada/validators`.
- Added the `Moodboards` tag, the Phase 5B path items, and the `Moodboard`/`MoodboardCard` schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added the `moodboards` resource group to `@sampada/api-client`, including the `uploadCardImage` multipart helper.
- Added rate limits (60 create/delete, 120 update per user per minute; 240 card writes, 600 moves, 30 image uploads) to every Phase 5B mutating route.

### Phase 5B — Web and mobile clients

- Added the web **Moodboards** screen at `/productions/{productionId}/moodboards`: the board list, the board form, the infinite canvas, the card form, and the card inspector.
- The canvas pans by dragging the background, zooms between 55% and 150% with the scroll wheel or the zoom buttons, moves a card by dragging it, and nudges the selected card with the arrow keys. Every position is snapped to the eight-unit grid.
- A drag is committed once, when the pointer is released, and it sends the card's `version` as the `expectedVersion`, so a concurrent edit is reported as a conflict rather than silently overwritten.
- Registered the `moodboards.read` navigation item and the `moodboards.manage` action gating in the web production shell.
- Added the mobile **Moodboards** resource: the board list, the board form, the canvas viewport with zoom controls, and the card list with the card form.
- Added `moodboard-payloads.ts` with unit tests so the web and mobile clients build the same moodboard payloads, and `moodboardCreatePayload`/`moodboardCardCreatePayload`/`moodboardCardUpdatePayload` helpers in the shared mobile form module.

### Phase 5B — Tests

- Added 52 pgTAP assertions in `supabase/tests/phase5_moodboard_workflow.test.sql` covering the schema and enum, the wrapper security attributes, direct-write denial, the capability gates across owner/producer/director/crew roles, board and card CRUD, the grid snap, the stale-version conflict, the image metadata and storage controls, the cleanup order, and publication membership.
- Added 11 Phase 5B API integration tests covering isolation, board and card CRUD, the grid-snapped move, the stale-version conflict, the private image upload, and deletion.
- Added unit tests for the moodboard payload builders, the shared grid snap, the zoom clamp, the moodboard service capability gates and partial-update merging, the card defaults, the drag path, and the image cleanup on card and board deletion.

### Phase 5B — Deployment

- Applied `20261214101500_phase5b_hosted_catchup.sql` to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection, in a single transaction, after a `pg_dump` schema-and-data backup.
- Verified the hosted Phase 5B contract in place: the two tables and the enum, RLS enabled with two policies, the private `moodboard-images` bucket and its four storage policies, eight public wrappers over eight private implementations, the execute grants, the Realtime publication membership, the grid-snap helper, and the extended production cleanup.
- Exercised the hosted HTTP path end to end: hosted Auth sign-in, board creation, the board list, a text card, a colour-swatch card, the board detail, a grid-snapped move, the stale-version conflict, a card edit, a private image upload with a signed URL, the audit trail, and the cleanup.
- Removed every verification record afterwards, including the orphaned image object and the temporary Auth users. Hosted operational counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `moodboards=0`, `moodboard_cards=0`, `moodboard image objects=0`).

### Phase 6A — Database and authorization

- Added the `channels` table with a name, a nullable description, a `channel_type`, a creator, and a `(id, production_id)` unique key for the composite foreign key.
- Added the `messages` table with a composite `(channel_id, production_id)` reference to `channels` (`ON DELETE CASCADE`), the author, the body, the optional parent message, the maintained `reply_count`, and the `edited_at` timestamp.
- Added the `channel_type` enum (`GENERAL`, `ANNOUNCEMENTS`).
- The channel name is unique inside its production, compared without case and without surrounding whitespace: `create unique index channels_production_name_key on public.channels (production_id, lower(btrim(name)))`.
- The thread is exactly two levels deep. The composite foreign key `(parent_message_id, channel_id)` references `messages (id, channel_id)`, so a reply always belongs to the same channel as its parent, and deleting a root message cascades to its replies.
- The reply count is maintained by the `private.maintain_message_reply_count()` trigger, not by the application: inserting a reply increments the counter of its root and deleting a reply decrements it.
- Added `private.set_communication_updated_at()`, which stamps `clock_timestamp()` rather than `now()`, because a message is edited by a short request.
- Extended the single production-delete cleanup path to remove messages, then channels.
- Added public `security invoker` wrappers over private `security definer` implementations for `create_channel`, `update_channel`, `delete_channel`, `create_message`, `reply_to_message`, `update_message`, and `delete_message`, each with a fixed empty `search_path`.
- Added the private `private.assert_can_post_in_channel` helper. Every posting path calls it, so the announcements rule is applied in exactly one place: a `GENERAL` channel accepts a post from any member that can read it, while an `ANNOUNCEMENTS` channel additionally requires `channels.manage`.
- The message update and delete implementations resolve the author from the stored row and refuse a caller who is not the author, so the API never trusts a caller-supplied author.
- Granted `SELECT` only on the two Phase 6A tables, with RLS policies that read the `channels.read` capability; direct writes stay revoked.
- The Phase 6A capabilities (`channels.read`, `channels.manage`) already existed in the Phase 1 matrix, so **no capability-matrix change was needed**. `channels.read` is held by every production role; `channels.manage` is held by `OWNER` and `PRODUCER`.
- Added the two Phase 6A tables to the `supabase_realtime` publication.
- Added `20261214111500_phase6a_hosted_catchup.sql`, an idempotent replay of the whole Phase 6A delta for the hosted project. All eighteen function bodies it replays are byte-identical to the corresponding definitions in the Phase 6A migrations; `scripts/build-phase6a-hosted-catchup.py` generates the file and fails when a body drifts.

### Phase 6A — API and shared client

- Added channel list/create/get/update/delete routes under `/api/v1/productions/{productionId}/channels`.
- Added message list/create/get/update/delete routes under `/channels/{channelId}/messages` and `/channels/{channelId}/messages/{messageId}`.
- Added the thread reply routes under `/channels/{channelId}/messages/{messageId}/replies`.
- Gated channel reads and posting with `channels.read`, and channel management with `channels.manage`; non-members receive `404`, capability failures `403`.
- Added `channelCreateSchema`, `channelUpdateSchema`, `messageCreateSchema`, `messageUpdateSchema`, `channelListQuerySchema`, and `messageListQuerySchema` to `@sampada/validators`.
- Added the `Channels` tag, five path items, and the `Channel`/`Message` schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added the `channels` resource group to `@sampada/api-client`, including the message and reply methods.
- Added rate limits (30 create/delete, 60 update per user per minute; 120 message create/reply/update, 60 message delete) to every Phase 6A mutating route.

### Phase 6A — Web and mobile clients

- Added the web **Channels** screen at `/productions/{productionId}/channels`: the channel list, the channel composer, the message list, the message composer, and a thread panel for the replies of a root message.
- The screen subscribes to the `channels` and the `messages` of the active production over Supabase Realtime, so a new post or reply appears without a manual refresh. The RLS select policies still filter every Realtime payload.
- Registered the `channels.read` navigation item and the `channels.manage` action gating in the web production shell.
- Added the mobile **Channels** resource: the channel list, the channel form, the message list, and the message composer.
- Added `channel-payloads.ts` with unit tests so the web and mobile clients build the same channel and message payloads.

### Phase 6A — Tests

- Added 53 pgTAP assertions in `supabase/tests/phase6_communication_workflow.test.sql` covering the schema and enum, the unique channel name, the wrapper security attributes, direct-write denial, the capability gates across owner/producer/crew roles, channel and message CRUD, the duplicate-channel conflict, the announcements rule, the author-only message rule, the two-level thread rule, the maintained reply count, the cleanup order, and publication membership.
- Added seven Phase 6A API integration tests covering isolation, channel CRUD, the duplicate-channel conflict, message posting, the thread reply and the maintained reply count, the announcements denial, the author-only denial, and deletion.
- Added service unit tests for the channel capability gates and the partial-update merging, and repository unit tests for the channel and message RPC argument shapes.

### Phase 6A — Deployment

- Applied `20261214111500_phase6a_hosted_catchup.sql` to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection, in a single transaction, after a `pg_dump` schema-and-data backup.
- Verified the hosted Phase 6A contract in place: the two tables and the `channel_type` enum, RLS enabled with two policies, seven public `security invoker` wrappers over eight private `security definer` implementations, the execute grants on both layers, the Realtime publication membership, the capability matrix, the reply-count trigger, and the extended production cleanup.
- Exercised the hosted HTTP path end to end: hosted Auth sign-in, a hosted PostgREST call, channel creation, the duplicate-channel conflict, the channel list, a message, a thread reply, the maintained reply count, a message edit, the thread-depth rejection, a post in an announcements channel, the audit trail, and the cleanup.
- Removed every verification record afterwards, including the temporary Auth users. Hosted operational counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `channels=0`, `messages=0`). The append-only audit trail keeps the nine communication rows by design, with `production_id` set to `NULL` for the deleted verification production.

### Phase 6B — Database and authorization

- Added the `notifications` table with a recipient, an optional actor, a `notification_kind`, the optional message or unit alert that caused it, a title, a body, a read marker, and a push marker. The row is unique per recipient and cause.
- Added the `notification_preferences` table with one row per member and production and four independent switches. A member without a stored row has the effective defaults (everything on).
- Added the `unit_alerts` table with a title, a body, a severity, and a creator.
- Added the `push_tokens` table with a unique token, a platform, an optional device name, and a `last_seen_at` timestamp.
- Added the `notification_kind` (`MESSAGE`, `UNIT_ALERT`), `alert_severity` (`INFO`, `WARNING`, `CRITICAL`), and `push_platform` (`IOS`, `ANDROID`) enums.
- Added the `private.deliver_message_notifications()` trigger. It runs after a message insert and writes one notification per other member of the production, and it reads the preferences of the recipient in the same transaction, so a member that turned message notifications off is not notified at all. The author is never notified about their own message.
- Added public `security invoker` wrappers over private `security definer` implementations for `create_unit_alert`, `mark_notification_read`, `mark_all_notifications_read`, `upsert_notification_preferences`, `register_push_token`, and `delete_push_token`, each with a fixed empty `search_path`.
- The unit-alert broadcast reads the `alerts.manage` capability and fans the alert out to the other members of the production in the same transaction. The new capability is held by `OWNER` and `PRODUCER` only.
- The read markers and the push-token removal only ever touch the rows of the caller. A notification or a token of another member is reported as "not found" rather than as a permission error.
- Granted `SELECT` only on the four Phase 6B tables, with RLS policies that keep the inbox personal (`recipient_id = auth.uid()`) and the preferences and the push tokens private to their owner.
- Granted the server-only `service_role` the narrow privileges of the push dispatcher: `SELECT`/`UPDATE` on `notifications`, `SELECT` on `notification_preferences`, and `SELECT`/`DELETE` on `push_tokens`. The default privileges of the project grant the service role only `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER` on a table, so the dispatcher needs its privileges named explicitly.
- Extended the single production-delete cleanup path to remove the notifications, then the unit alerts and the notification preferences.
- Added the `notifications` table to the `supabase_realtime` publication.
- Added `20261214121500_phase6b_hosted_catchup.sql`, an idempotent replay of the whole Phase 6B delta for the hosted project. All fourteen function bodies it replays are byte-identical to the corresponding definitions in the Phase 6B migrations; `scripts/build-phase6b-hosted-catchup.py` generates the file and fails when a body drifts.

### Phase 6B — API and shared client

- Added the notification list, unread-count, read, and read-all routes under `/api/v1/productions/{productionId}/notifications`.
- Added the notification-preference GET and PATCH routes under `/api/v1/productions/{productionId}/notification-preferences`.
- Added the unit-alert list and create routes under `/api/v1/productions/{productionId}/unit-alerts`.
- Added the push-token list, register, and delete routes under `/api/v1/notifications/push-tokens`.
- Added the push-dispatch route under `/api/v1/productions/{productionId}/notifications/push-dispatch`, the durable path a scheduler can call.
- Gated the inbox, the preferences, and the alert list with `channels.read`, and the broadcast with `alerts.manage`; non-members receive `404`, capability failures `403`.
- Added `notificationListQuerySchema`, `unitAlertListQuerySchema`, `unitAlertCreateSchema`, `notificationPreferenceUpdateSchema`, and `pushTokenCreateSchema` to `@sampada/validators`.
- Added the `Notifications` tag, eight path items, and sixteen schemas to `docs/openapi.yaml`; regenerated `packages/api-client/src/generated/openapi.ts`.
- Added the `notifications` and `pushTokens` resource groups to `@sampada/api-client`.
- Added the push delivery modules: `expo-push.ts` (the real HTTP transport to `https://exp.host/--/api/v2/push/send`), `dispatch.ts` (the pending-notification resolution, the chunked send, the push marker, and the dead-token cleanup), `admin.ts` (the server-only service-role client), and `schedule-delivery.ts` (the `after()` wrapper that falls back to an inline delivery outside a request scope).

### Phase 6B — Web and mobile clients

- Added the web **Notifications** screen at `/productions/{productionId}/notifications`: the inbox with the unread count, the read markers, the unit-alert list and composer, the preference switches, and the push-device list with its registration form.
- The stored push token is a credential, so the web client only ever receives and renders the masked suffix.
- Registered the `channels.read` navigation item and the `alerts.manage` action gating in the web production shell.
- Added the mobile **Notifications** resource: the inbox, the unit alerts, the preference switches, and the device registration. The device token is read with `Notifications.getExpoPushTokenAsync()` and needs a physical device; on a simulator the client says so instead of sending a placeholder token.
- Added `notification-payloads.ts` with unit tests so the web and mobile clients build the same notification payloads.

### Phase 6B — Tests

- Added 60 pgTAP assertions in `supabase/tests/phase6b_notification_workflow.test.sql` covering the schema and the three enums, the wrapper security attributes, direct-write denial, the inbox isolation, the `alerts.manage` capability gate, the message-notification trigger, the preference rules, the unit-alert broadcast, the push-token ownership and handover, the audit row, the cleanup order, the publication membership, and the narrow `service_role` grants of the dispatcher.
- Added fourteen Phase 6B API integration tests covering isolation, the message notification, the unread count, the read markers, the preferences, the opt-out, the unit-alert broadcast and its denial, and the push-token lifecycle.
- Added a Phase 6B push-delivery integration suite that runs the dispatcher against the real database with a stubbed Expo service: a pending notification reaches the device of the recipient, an unregistered token is removed, and a member without push notifications is skipped.
- Added service unit tests for the notification capability gates, the preference merging, and the default preferences, and repository unit tests for the push-token masking and the registration RPC shape.
- Added unit tests for the Expo transport and the dispatcher.

### Phase 6B — Deployment

- Applied `20261214121500_phase6b_hosted_catchup.sql` to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection, in a single transaction, after a `pg_dump` schema-and-data backup.
- Verified the hosted Phase 6B contract in place: the three enums, the four tables, RLS enabled with four policies, six public `security invoker` wrappers over seven private `security definer` implementations, the execute grants on both layers, the narrow `service_role` grants, the Realtime publication membership, the capability matrix, and the extended production cleanup.
- Exercised the hosted HTTP path end to end: hosted Auth sign-in, a hosted PostgREST call, the invitation and acceptance of the second member, the preference defaults and update, the message notification, the unread count, the read markers, the unit-alert broadcast, the capability denial, the inbox isolation, the push-token registration and masking, the unconfigured push dispatch, the audit trail, and the cleanup.
- Exercised the real Expo push endpoint with a synthetic device token. Expo rejected it with `DeviceNotRegistered`, the dispatcher removed the dead token, and the notification was correctly not marked as pushed.
- Removed every verification record afterwards, including the temporary Auth users. Hosted operational counts are back to their pre-verification values (`productions=10`, `production_members=18`, `channels=0`, `messages=0`, `notifications=0`, `unit_alerts=0`, `notification_preferences=0`, `push_tokens=0`).

### Documentation

- Updated `README.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `SECURITY.md`, `DEVELOPMENT.md`, `DEVELOPMENT_PROGRESS.md`, and `.env.example` for the actual Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B implementations.
- Added the tracked `.env.example` with placeholders only.

## Verification record

The following local checks were run during the Phase 6B implementation and documentation verification pass:

| Check                          | Result                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`               | Passed; 6 workspace typecheck tasks successful                                                                                                                   |
| `pnpm lint`                    | Passed; all workspace lint tasks successful with zero warnings                                                                                                   |
| `pnpm test`                    | Passed; 16 web unit test files, 151 tests                                                                                                                        |
| `pnpm test:integration`        | Passed; 9 integration files, 77 tests against local Supabase Auth and the route handlers (`.env.integration.local`)                                              |
| `pnpm db:test`                 | Passed; 8 pgTAP files, 416 assertions total                                                                                                                      |
| `pnpm build`                   | Passed; Next.js production build (including `/productions/[productionId]/notifications`) and Expo web export                                                     |
| `pnpm format:check`            | Passed; all matched files use Prettier code style                                                                                                                |
| `supabase db lint --local`     | Passed with one pre-existing Phase 2 warning (`private.update_casting_actor_photo` never reads `existing_actor`); no Phase 6B finding                            |
| `supabase db advisors --local` | Passed; no local issues reported                                                                                                                                 |
| `git diff --check`             | Passed                                                                                                                                                           |
| Secret scan                    | Passed; no credential material in the Phase 6B diff                                                                                                              |
| Generated artifacts            | Passed; `pnpm openapi:generate` and `pnpm db:types` reproduce the committed files byte for byte                                                                  |
| Hosted catch-up generator      | Passed; `scripts/build-phase6b-hosted-catchup.py` reports 14 byte-identical function bodies and reproduces the committed migration byte for byte                 |
| Hosted Phase 6B migration      | Applied to `musvexzjhqhbjvanpaus` over the Postgres connection after a `pg_dump` schema-and-data backup; verified in place with a CRUD and capability round trip |
| `pnpm test:e2e`                | Passed; 17 Playwright browser tests against the local stack and a production build of the web app                                                                |
| Hosted HTTP smoke test         | Passed; hosted Auth sign-in → hosted PostgREST → `/api/v1` production, invitation, notification, unit-alert, preference, push-token, and cleanup routes          |

The Phase 6B hosted verification confirmed, against the live hosted database: the three enums, the four tables, RLS enabled with four policies, six public `security invoker` wrappers over seven private `security definer` implementations with `search_path = ''`, `EXECUTE` granted to `authenticated` on both layers, the narrow `service_role` grants of the dispatcher, Realtime publication membership for the notifications, the capability matrix (`alerts.manage` for owners and producers only), and the extended production cleanup removing the notifications before the alerts. A rolled-back round trip then exercised the full contract inside the hosted database: channel creation, a message, the notification for the other member, the empty inbox of the author, the inbox isolation, the stored preferences, the denied crew broadcast, the owner broadcast, the push-token registration, the denied token read, and the audit trail. The hosted HTTP smoke test then exercised the same path through a development server of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), a hosted PostgREST RPC call (`POST /rest/v1/rpc/create_production`), and the `/api/v1` routes for production, invitation, acceptance, preferences, channel, message, notifications, unread count, read markers, unit alerts, push tokens, the push dispatch, the audit trail, and the cleanup. Every verification record was removed afterwards, including the temporary Auth users, so hosted operational row counts are back to their pre-verification values.

One defect was found and fixed during the Phase 6B work. The push dispatcher could not read the notification rows: the project grants the `service_role` only `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER` on a table, so the dispatch failed with `permission denied for table notifications` and the route answered `500 INTERNAL_ERROR`. The grants migration now names the dispatcher privileges explicitly, the pgTAP suite asserts them, and a new integration suite runs the dispatcher against the real database with a stubbed Expo service so the same defect cannot return unnoticed.

The following local checks were run during the Phase 6A implementation and documentation verification pass:

| Check                          | Result                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`               | Passed; 6 workspace typecheck tasks successful                                                                                                                   |
| `pnpm lint`                    | Passed; all workspace lint tasks successful with zero warnings                                                                                                   |
| `pnpm test`                    | Passed; 13 web unit test files, 122 tests                                                                                                                        |
| `pnpm test:integration`        | Passed; 7 integration files, 60 tests against local Supabase Auth and the route handlers (`.env.integration.local`)                                              |
| `pnpm db:test`                 | Passed; 7 pgTAP files, 356 assertions total                                                                                                                      |
| `pnpm build`                   | Passed; Next.js production build (including `/productions/[productionId]/channels`) and Expo web export                                                          |
| `pnpm format:check`            | Passed; all matched files use Prettier code style                                                                                                                |
| `supabase db lint --local`     | Passed with one pre-existing Phase 2 warning (`private.update_casting_actor_photo` never reads `existing_actor`); no Phase 6A finding                            |
| `supabase db advisors --local` | Passed; no local issues reported                                                                                                                                 |
| `git diff --check`             | Passed                                                                                                                                                           |
| Secret scan                    | Passed; no credential material in the Phase 6A diff                                                                                                              |
| Generated artifacts            | Passed; `pnpm openapi:generate` and `pnpm db:types` reproduce the committed files byte for byte                                                                  |
| Hosted Phase 6A migration      | Applied to `musvexzjhqhbjvanpaus` over the Postgres connection after a `pg_dump` schema-and-data backup; verified in place with a CRUD and capability round trip |
| `pnpm test:e2e`                | Passed; 13 Playwright browser tests against the local stack and a production build of the web app                                                                |
| Hosted HTTP smoke test         | Passed; hosted Auth sign-in → hosted PostgREST → `/api/v1` production, channel, message, reply, conflict, announcements, audit trail, and cleanup                |

The Phase 6A hosted verification confirmed, against the live hosted database: the two Phase 6A tables and the `channel_type` enum, RLS enabled with two policies, seven public `security invoker` wrappers over eight private `security definer` implementations with `search_path = ''`, `EXECUTE` granted to `authenticated` on both layers, the private posting helper left ungranted (it is only called from inside the implementations), Realtime publication membership for both tables, the capability matrix (`channels.read` for every role, `channels.manage` for owners and producers), the maintained reply count, and the extended production cleanup removing messages before their channels. A rolled-back round trip then exercised the full contract inside the hosted database: channel creation, the duplicate-channel conflict, the channel list, a message, a thread reply, the maintained reply count, the two-level thread rule, the announcements rule, the author-only message rule, the cascade from a root message to its replies, the cascade from a channel to its messages, and the audit trail. The hosted HTTP smoke test then exercised the same path through a production build of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), a hosted PostgREST RPC call (`POST /rest/v1/rpc/create_production`), and the `/api/v1` routes for production, channel, message, reply, edit, conflict, announcements, audit trail, and cleanup. Every verification record was removed afterwards, including the temporary Auth users, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `channels=0`, `messages=0`).

Two defects were found and fixed during the Phase 6A work. First, the browser suite could not address the message composer unambiguously: the message list and the composer both answered to the label "Message", so a strict locator matched two elements. The lists now carry their own accessible names ("Channel messages" and "Thread replies"), and the composer is addressed through its textbox role. Second, a reply showed its own thread toggle, which opened an empty thread panel and hid the reply count of the root message. A reply now renders without a thread toggle, because a thread is exactly two levels deep.

The following local checks were run during the Phase 5B implementation and documentation verification pass:

| Check                          | Result                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`               | Passed; 6 workspace typecheck tasks successful                                                                                                                   |
| `pnpm lint`                    | Passed; all workspace lint tasks successful with zero warnings                                                                                                   |
| `pnpm test`                    | Passed; 12 web unit test files, 102 tests                                                                                                                        |
| `pnpm test:integration`        | Passed; 6 integration files, 47 tests against local Supabase Auth and the route handlers (`.env.integration.local`)                                              |
| `pnpm db:test`                 | Passed; 6 pgTAP files, 303 assertions total                                                                                                                      |
| `pnpm build`                   | Passed; Next.js production build (including `/productions/[productionId]/moodboards`) and Expo web export                                                        |
| `pnpm format:check`            | Passed; all matched files use Prettier code style                                                                                                                |
| `supabase db lint --local`     | Passed with one pre-existing Phase 2 warning (`private.update_casting_actor_photo` never reads `existing_actor`); no Phase 5B finding                            |
| `supabase db advisors --local` | Passed; no local issues reported                                                                                                                                 |
| `git diff --check`             | Passed                                                                                                                                                           |
| Secret scan                    | Passed; no credential material in the Phase 5B diff                                                                                                              |
| Generated artifacts            | Passed; `pnpm openapi:generate` and `pnpm db:types` reproduce the committed files byte for byte                                                                  |
| Hosted Phase 5B migration      | Applied to `musvexzjhqhbjvanpaus` over the Postgres connection after a `pg_dump` schema-and-data backup; verified in place with a CRUD and capability round trip |
| `pnpm test:e2e`                | Passed; 10 Playwright browser tests against the local stack and a production build of the web app                                                                |
| Hosted HTTP smoke test         | Passed; hosted Auth sign-in → hosted PostgREST → `/api/v1` production, board, card, move, conflict, image upload, audit trail, and cleanup                       |

The Phase 5B hosted verification confirmed, against the live hosted database: the two Phase 5B tables and the `moodboard_card_type` enum, RLS enabled with two policies, the private `moodboard-images` bucket and its four storage policies, eight public `security invoker` wrappers over eight private `security definer` implementations with `search_path = ''`, `EXECUTE` granted to `authenticated` on both layers, the `private.can_access_moodboard_storage` helper granted to `authenticated`, Realtime publication membership for both tables, the grid-snap helper (`round(value / 8) * 8`), and the extended production cleanup removing moodboard cards before their boards. The hosted HTTP smoke test then exercised the full hosted path with a production build of `apps/web` started against the hosted project: hosted Auth sign-in (`POST /auth/v1/token`), the `/api/v1` routes for production, board creation, the board list, a text card, a colour-swatch card, the board detail, a grid-snapped move (`101 → 104`, `202 → 200`), the stale-version conflict (`409 CONFLICT`), a card update, a private image upload that returned a signed URL, a refused public object fetch, the audit trail (`moodboard.created`, `moodboard_card.created`, `moodboard_card.updated`, `moodboard_card.image_updated`), and the cleanup. Every verification record was removed afterwards, including the orphaned image object and the temporary Auth users, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `moodboards=0`, `moodboard_cards=0`, `moodboard image objects=0`).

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

| Surface                                    | Implemented                                                                            | Verification / implementation status                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1 web workflows                      | Sign-in, productions, members, roles, invitations                                      | Browser E2E covers sign-up and production creation; member and invitation flows are untested                                                  |
| Phase 1 mobile workflows                   | Sign-in, secure session, production selection                                          | Code-level checks only; native-device behavior was not run                                                                                    |
| Phase 2 backend/API/database/client        | Database, API, service/repository, and shared client                                   | Local unit, integration, database, type, lint, and build checks; hosted Phase 3 contract verified in place                                    |
| Phase 2 web management screens             | Role-aware shell and CRUD flows for all Phase 2 resources                              | Browser E2E covers crew and task creation; typecheck, lint, and build pass                                                                    |
| Phase 2 mobile management screens          | Production hub and list/create/edit/delete resource flows                              | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 3 backend/API/database/client        | Shots/takes/approval database, API, service/repository, and client                     | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 3 web shooting screen                | Shot list/filter/form, take panel, approval action                                     | Browser E2E covers shot creation, take recording, approval, and status filtering                                                              |
| Phase 3 mobile shooting screen             | Shot list/form, nested takes, approval action                                          | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 4 backend/API/database/client        | Cut list database, API, service/repository, summaries, and client                      | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 4 web cut list screen                | Entry list/filter/form, status edits, deletion                                         | Browser E2E covers entry creation, status update, status filtering, and deletion                                                              |
| Phase 4 mobile cut list screen             | Entry list/form and entry CRUD                                                         | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 5A backend/API/database/client       | Budget/department/expense database, API, service/repository, and client                | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 5A web budget and expense screens    | VFX sandbox, shot estimates, departmental budgets, claim lifecycle, receipt upload     | Browser E2E covers the projection, the cap update, the shot estimate, the departmental budget, and the claim lifecycle                        |
| Phase 5A mobile budget and expense screens | Sandbox summary, department/estimate/claim cards                                       | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 5B backend/API/database/client       | Moodboard/card database, API, service/repository, and client                           | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 5B web moodboard screen              | Board list, infinite canvas, pan/zoom, drag, card form, and card inspector             | Browser E2E covers board and card creation, a persisted drag, the colour-swatch edit, the card deletion, and the board deletion               |
| Phase 5B mobile moodboard screen           | Board list, board form, canvas viewport with zoom, card list, and card form            | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 6A backend/API/database/client       | Channel/message/thread database, API, service/repository, and client                   | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 6A web channel screen                | Channel list, composer, message list, thread panel, and a live Realtime update         | Browser E2E covers channel creation, message posting, the persisted message after a reload, a thread reply, the reply count, and the deletion |
| Phase 6A mobile channel screen             | Channel list, channel form, message list, and message composer                         | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |
| Phase 6B backend/API/database/client       | Notification/preference/alert/push-token database, API, service/repository, and client | Local unit, integration, database, type, lint, and build checks; hosted schema and hosted HTTP path verified                                  |
| Phase 6B web notification screen           | Inbox, unread count, read markers, unit alerts, preferences, and push devices          | Browser E2E covers the notification centre, the unit-alert broadcast, the saved preferences, and the push-device registration and removal     |
| Phase 6B mobile notification screen        | Inbox, unit alerts, preference switches, and device registration                       | Typecheck, lint, and Expo web export pass; native-device behavior was not run                                                                 |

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

### Phase 5B backend/API

- [x] Moodboards support CRUD with production isolation.
- [x] Cards support CRUD with production isolation and a composite reference to their board.
- [x] A card type is one of `IMAGE`, `TEXT`, or `COLOUR_SWATCH`, with the matching content constraints.
- [x] A position is stored in canvas units and snapped to the shared eight-unit grid by the database.
- [x] A move writes only the position, the layer, and the version, so a drag never rewrites the card content.
- [x] A stale `expectedVersion` returns `409 CONFLICT` instead of silently overwriting a concurrent change.
- [x] Reads require `moodboards.read` and writes require `moodboards.manage`.
- [x] Images are stored privately and served through short-lived signed URLs.
- [x] Moodboard mutations are transactional and audited (`moodboard.*`, `moodboard_card.*` actions).
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 5B routes.
- [x] Web and mobile expose the moodboards through the shared client.

### Phase 5B UI and deployment

- [x] The web moodboard screen implements the board list, the board form, the canvas, the card form, and the card inspector.
- [x] The canvas pans, zooms between 55% and 150%, drags cards on the grid, and nudges the selected card with the arrow keys.
- [x] The mobile moodboard resource implements the board list, the board form, the canvas viewport, and the card CRUD flows.
- [x] Browser E2E covers the Phase 1-5B web workflows.
- [x] Hosted Phase 5B catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP for the moodboard workflow, with cleanup.
- [ ] Native-device behavior is verified.
- [ ] Transactional invitation email is configured and verified.

### Phase 6A backend/API

- [x] Channels support CRUD with production isolation and a name that is unique per production.
- [x] A channel type is `GENERAL` or `ANNOUNCEMENTS`, and an announcements channel accepts a post only from a caller that holds `channels.manage`.
- [x] Messages support posting, editing, and deletion with production isolation.
- [x] A thread has exactly two levels: a reply belongs to the same channel as its root, and a reply can never carry replies of its own.
- [x] The reply count of a root message is maintained by the database and cannot drift from the stored replies.
- [x] Only the author of a message can edit or delete it; the author is resolved from the stored row.
- [x] Reads require `channels.read` and channel management requires `channels.manage`.
- [x] Communication mutations are transactional and audited (`channel.*`, `message.*` actions).
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 6A routes.
- [x] Web and mobile expose the channels through the shared client.

### Phase 6A UI and deployment

- [x] The web channel screen implements the channel list, the channel composer, the message list, the message composer, and the thread panel.
- [x] The web channel screen subscribes to the channels and the messages of the active production over Realtime.
- [x] The mobile channel resource implements the channel list, the channel form, the message list, and the message composer.
- [x] Browser E2E covers the Phase 1-6A web workflows.
- [x] Hosted Phase 6A catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP for the communication workflow, with cleanup.
- [ ] Native-device behavior is verified.
- [ ] Transactional invitation email is configured and verified.

### Phase 6B backend/API

- [x] The inbox is personal: a member reads only their own notifications, and a notification of another member is reported as `404 NOT_FOUND`.
- [x] A message raises a notification for the other members of the production, and never for the author.
- [x] The preferences are stored per member and production, and the database honours them when it raises a notification.
- [x] A unit alert reaches the other members of the production, and requires `alerts.manage`.
- [x] A push token is unique, is handed over when the device signs in as another user, and is returned only as a masked suffix.
- [x] The push delivery talks to the real Expo push service, counts the tickets, marks the accepted notifications as pushed, and removes an unregistered token.
- [x] A server without the push configuration answers `503 CONFIGURATION_ERROR` instead of a fake success.
- [x] The OpenAPI contract, generated types, and shared client cover the Phase 6B routes.
- [x] Web and mobile expose the notifications through the shared client.

### Phase 6B UI and deployment

- [x] The web notification screen implements the inbox, the unread count, the read markers, the unit alerts, the preferences, and the push devices.
- [x] The mobile notification resource implements the inbox, the unit alerts, the preferences, and the device registration.
- [x] Browser E2E covers the Phase 1-6B web workflows.
- [x] Hosted Phase 6B catch-up SQL is applied and the hosted database contract is verified.
- [x] Hosted Auth and API flows are verified end to end over HTTP for the notification workflow, with cleanup, and the real Expo endpoint was exercised with a synthetic token.
- [ ] Native-device behavior is verified, including a push delivery to a real phone.
- [ ] A scheduled push dispatch calls the `push-dispatch` route on an interval.
- [ ] Transactional invitation email is configured and verified.

## Pending work

### Next client task

1. Implement Phase 7 — the storage abstraction with the R2 and Google Drive adapters behind it, and the media asset model.
2. Implement Phase 8 — the production-readiness pass (security review, RLS audit, performance checks, error handling, monitoring, backup/recovery, and deployment documentation).
3. **Build the mobile app with EAS after the phases are complete.** The mobile app is already linked to the EAS project `@ntaravind7/sampada-portal` (`extra.eas.projectId` in `apps/mobile/app.json`, build profiles in `apps/mobile/eas.json`), and the EAS CLI is logged in. The build needs the public `EXPO_PUBLIC_*` variables in the EAS project environment and an API URL that points at a deployed API.
4. Extend the browser suite to casting photo upload, call-sheet duplication, and invitation acceptance.
5. Verify the mobile flows on a physical iOS and Android device, including a push delivery to a real phone.
6. Add richer mobile relationship pickers and native casting-photo selection when those platform interactions are validated on-device.
7. Schedule the push dispatch: a cron job that calls `POST /api/v1/productions/{productionId}/notifications/push-dispatch` on an interval, so a notification raised while the server was down is delivered after the restart.

### Later phases

- Phase 7: storage abstraction, R2, Google Drive, and general signed upload/download workflows.
- Phase 8: production security/performance review, monitoring, backup/recovery, deployment.

## Known issues and limitations

1. **Invitation email is not implemented.** No email provider credentials or selected provider are configured. The authorized inviter receives the token and acceptance URL directly. This is intentionally documented, not presented as email delivery.
2. **The hosted project is not CLI-managed.** `20261213093000_phase3_hosted_catchup.sql`, `20261213100000_phase3_private_grants.sql`, `20261213120000_phase4_hosted_catchup.sql`, `20261214092000_phase5_hosted_catchup.sql`, `20261214101500_phase5b_hosted_catchup.sql`, `20261214111500_phase6a_hosted_catchup.sql`, and `20261214121500_phase6b_hosted_catchup.sql` were applied to the hosted project (`musvexzjhqhbjvanpaus`) over the Postgres connection after a `pg_dump` schema-and-data backup, and the hosted database contract was verified in place (signatures, `security invoker`/`security definer` split, execute grants, capability matrix, and a CRUD plus capability-denial round trip). The hosted project has no Supabase CLI migration ledger, so future schema changes must be applied as reviewed SQL rather than `supabase db push`. The hosted publishable key in `apps/web/.env.local` was stale (auth requests returned `401 Invalid API key`) and was replaced with the currently enabled key.
3. **Rate limiting is process-local.** It is not suitable as a distributed production limiter without shared storage.
4. **Browser E2E is limited to the core workflows.** Playwright covers sign-up, production creation, crew and task creation, the shooting workflow, the editorial cut list, the Phase 5A budget and expense flows, the Phase 5B moodboard flows, the Phase 6A channel, message, and thread flows, and the Phase 6B notification, unit-alert, preference, and push-device flows. Casting photo upload, call-sheet duplication, invitation acceptance, and mobile flows are not covered by browser tests yet.
5. **No native-device test run was performed.** Mobile typecheck, lint, unit checks, and Expo web export are not native-device verification.
6. **Browser coverage is partial and native-device behavior is unverified.** Playwright covers sign-up, production creation, crew and task creation, the shooting workflow, the cut list, the finance workflow, the moodboard workflow, the communication workflow, and the notification workflow. Casting photo upload, call-sheet duplication, invitation acceptance, and all native-device flows remain untested.
7. **External media providers are deferred.** Casting photos, expense receipts, and moodboard images use private Supabase Storage; R2 and Google Drive are not configured or implemented. Shot clip filenames are metadata only.
8. **Realtime subscriptions cover the communication tables only.** `channels`, `messages`, and `notifications` are published and subscribed by the web client, scoped to the active production. `shots`, `takes`, `edit_entries`, `production_budgets`, `departments`, `expense_claims`, `moodboards`, `moodboard_cards`, and `production_events` are published, but no application code subscribes to them yet.
9. **Hosted Auth hardening is untouched.** Leaked-password protection is disabled on the hosted project; enabling it is a dashboard setting, not a repository change.
10. **Deleting a production does not delete its storage objects.** The casting photos, expense receipts, and moodboard images stay in their private buckets, unreachable because the storage policies resolve the production from the object path and the production no longer exists, but they are still billed storage. Deleting an expense claim does remove its receipt, and deleting a moodboard card or board removes the image objects of its cards. The same gap already existed for casting photos in Phase 2; fixing it for every bucket requires an app-level or service-role cleanup path that does not exist yet.
11. **The VFX sandbox is an estimate sandbox, not an accounting ledger.** It projects persisted per-shot estimates against a cap. It does not book, post, or settle money, and it has no notion of invoices, vendors, or payment runs.
12. **The moodboard canvas is not realtime collaborative.** The board is refreshed on demand. The per-card `version` protects against silent overwrites, but there are no live cursors, no presence, and no server push of layout changes.
13. **The moodboard grid step is duplicated on purpose.** `MOODBOARD_GRID_SIZE` in `@sampada/types` and `private.snap_to_moodboard_grid` in PostgreSQL must stay in sync; the client snaps for a responsive drag and the database snaps for canonical storage. `scripts/build-phase5b-hosted-catchup.py` fails when the hosted function bodies drift from the migrations, but nothing checks the TypeScript constant against the SQL body.
14. **A thread is exactly two levels deep.** A reply references a root message of the same channel, so a reply can never carry replies of its own and a reply can never cross channels. The API rejects a reply to a reply with `404 NOT_FOUND`.
15. **The reply count lives in the database.** `private.maintain_message_reply_count` owns the counter, so the application cannot report a thread size that differs from the stored replies.
16. **A message author is never taken from the request.** A new message is authored by the authenticated user, and an edit or a delete is authorized against the author stored in the row.
17. **A notification is raised by the database, not by the API.** The fan-out runs inside the transaction that writes the message or the alert, so a notification and its cause are committed together and the preferences are honoured at the moment the row is written.
18. **The inbox is personal, the unit alert is not.** The `notifications` select policy is `recipient_id = auth.uid()`; a member never sees another member's inbox, and a notification of another member is reported as `404 NOT_FOUND`.
19. **The push dispatcher is the only service-role path.** It needs the recipients' rows, so it uses a server-only service-role client with the narrow table grants it needs. Every other request keeps a user-scoped client and active RLS.
20. **A push token never leaves the server in full.** The API returns a masked suffix only, and the dispatcher removes a token that Expo reports as unregistered instead of retrying it forever.
21. **The push delivery reports what happened.** An accepted Expo ticket marks the notification as pushed, a rejected ticket is counted, a transport failure is an error, and a server without the push configuration answers `503 CONFIGURATION_ERROR` rather than a fake success.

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
- A moodboard position is stored in canvas units rather than pixels, so the layout is resolution-independent and renders correctly at every zoom level.
- The moodboard grid step is duplicated on purpose: `MOODBOARD_GRID_SIZE` in `@sampada/types` and `private.snap_to_moodboard_grid` in PostgreSQL must stay in sync.
- Dragging is a separate write path. `move_moodboard_card` touches only the position, the layer, and the version, so a drag cannot rewrite the content of a card by accident.
- Optimistic concurrency reuses the existing conflict code. A stale `expected_version` raises `object_not_in_prerequisite_state` (`55000`), which the API already maps to `409 CONFLICT`.
- Moodboard images use a third private Supabase Storage bucket and short-lived signed URLs, because a creative reference is not public content.
- Audit/event history survives production deletion.
- Shared packages export TypeScript source.
- `docs/openapi.yaml` is the contract source and generated client types are committed.
- A thread has exactly two levels: a reply references a root message of the same channel through a composite foreign key.
- The reply count of a root message is maintained by the database, not by the application.
- The message author is resolved from the stored row; the API never accepts a caller-supplied author.
- The announcements rule is applied in one place, `private.assert_can_post_in_channel`, which every posting path calls.
- Realtime subscriptions are scoped to the communication tables and to the active production.
- The strict four-color design system contains only `#111111`, `#191919`, `#7F7F7F`, and `#FFFFFF`, with zero radius and Manrope.

## Required external credentials

| Integration                          | Status                                                             | Requirement                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Hosted Supabase project              | Reachable; Phase 6A applied and verified                           | Keep the hosted schema in sync as reviewed SQL and re-run the hosted HTTP smoke test after schema changes |
| Transactional email provider         | Unconfigured                                                       | Provider selection, account, sender/domain, API credentials                                               |
| Expo account (EAS)                   | Logged in; project `@ntaravind7/sampada-portal` created and linked | An Apple Developer account for iOS device builds; the public `EXPO_PUBLIC_*` build variables              |
| Cloudflare R2                        | Deferred to Phase 7                                                | Account ID, bucket, endpoint, access/secret keys                                                          |
| Google Drive OAuth                   | Deferred to Phase 7                                                | OAuth client ID/secret and redirect configuration                                                         |
| Production monitoring/error tracking | Deferred to Phase 8                                                | Vendor selection and project credentials                                                                  |

## Next implementation tasks

1. Keep all changes uncommitted unless the repository owner explicitly requests a commit.
2. Implement Phase 6B — notifications, notification preferences, unit alerts, and Expo push tokens.
3. Implement Phase 7 — the storage abstraction, the R2 and Google Drive adapters, and the media asset model.
4. Implement Phase 8 — the production-readiness pass, including the deployment documentation.
5. Build the mobile app with EAS once the phases are complete (`eas build --profile preview --platform android` for an internal APK, `--profile production --platform all` for a store build).
6. Re-run the hosted HTTP smoke test (hosted Auth → hosted PostgREST → `/api/v1`) after any further hosted schema change.
7. Extend browser E2E coverage to casting, call sheets, and invitations.
8. Verify the mobile flows on physical iOS and Android devices.
9. Keep browser, native-device, and hosted checks explicitly blocked until they are actually run.
