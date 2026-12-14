# SAMPADA PORTAL

SAMPADA PORTAL is an API-first, production-isolated workspace for cinema production teams. The repository contains the implemented **Phase 1: Foundation**, **Phase 2: Production Management**, **Phase 3: Shooting Workflow**, **Phase 4: Editorial Cut List**, **Phase 5A: Finance and budgets**, **Phase 5B: Moodboard canvas**, **Phase 6A: Channels, messages, and threads**, and **Phase 6B: Notifications, unit alerts, and push delivery** backend described in `docs/SAMPADA_PORTAL_DEVELOPER_SPEC.md`.

## Implemented scope

### Phase 1 — Foundation

- a pnpm + Turborepo monorepo;
- a Next.js web application and `/api/v1` backend;
- an Expo Router mobile application;
- Supabase Auth, PostgreSQL, RLS, and transactional membership operations;
- production workspaces, roles, capabilities, invitations, and audit history;
- one typed API client shared by web and mobile;
- an OpenAPI 3.1 contract and generated client types;
- unit, database, and local API integration tests.

### Phase 2 — Production management

The database, API, service/repository layer, shared typed client, and production-scoped web/mobile screens implement:

- a production-scoped crew directory, linked self profile, and availability updates;
- task categories, tasks, assignees, and ordered task steps;
- casting profiles with private Supabase Storage photos and short-lived signed URLs;
- planning-only scenes used to build call sheets;
- call sheets with nested scene, crew, and cast assignments, atomic replacement, and duplication;
- assigned-scope reads for `CREW_MEMBER` users;
- RLS, transactional `security definer` RPCs behind public `security invoker` wrappers, and Phase 2 audit/event writes.

### Phase 3 — Shooting workflow

- `shots` rows under a planning scene: shot number, description, framing, lens rig, production method, camera roll/card, continuity notes, and shooting status;
- `takes` rows per shot: take number, clip filename, camera identifier, recording metadata, notes, and final-take flag;
- shot approval against a take (`FINAL_OK`), recorded with approver and timestamp plus audit/event writes;
- create, read, update, and delete RPCs for shots and takes with server-authoritative capability checks (`shooting.read`, `shooting.manage`, `shots.approve`);
- `/api/v1` shots/takes endpoints, shared typed-client methods, and web/mobile shooting screens.

Phase 3 does **not** add Realtime production workflows or media upload; clip filenames are recorded metadata, not uploaded files.

### Phase 4 — Editorial cut list

- `edit_entries` rows, one per shot and production: editorial status (`PENDING`, `SELECTED`, `REJECTED`, `ARCHIVED`), optional selected take, notes, cut order, reel, transition, and source/record timecodes;
- create, read, update, and delete RPCs for cut list entries with server-authoritative capability checks (`edit.read`, `edit.manage`);
- `/api/v1` edit-entry endpoints, CSV and CMX3600 EDL summary downloads, shared typed-client methods, and web/mobile cut list screens;
- audit/event writes for every cut list mutation (`edit_entry.created`, `edit_entry.updated`, `edit_entry.deleted`).

Phase 4 does **not** add media upload or a timeline editor: the summaries are generated server-side from the stored cut list.

### Phase 5A — Finance and budgets

- a per-production VFX budget with a cap and a contingency percentage, and a per-shot `estimatedVfxCost` that projects the VFX spend of the production;
- a VFX sandbox summary computed server-side from the persisted estimates: projected expenditure, remaining budget, remaining budget after contingency, and the over-cap and contingency-exceeded flags. Only `HYBRID` and `FULL_VFX` shots contribute;
- production-scoped departmental budgets with a seeded Camera/Art/Sound/Marketing set, an allocation, and the approved and reimbursed spend projected per department;
- expense claims with a category, description, amount, payment mode (`UPI`, `CASH`, `CARD`), and a `PENDING` → `APPROVED` → `REIMBURSED` / `REJECTED` lifecycle;
- private expense receipts in a dedicated Supabase Storage bucket, served through short-lived signed URLs;
- server-authoritative capability checks (`budgets.read`, `budgets.manage`, `expenses.submit`, `expenses.review`);
- `/api/v1` budget, department, and expense endpoints, shared typed-client methods, and web/mobile budget and expense screens.

Phase 5A is an **estimate sandbox, not an accounting ledger**: nothing is posted to a bank, no invoice is issued, and no money moves. The departmental budgets track approved and reimbursed claims, and the VFX sandbox tracks per-shot estimates. The moodboard canvas (Phase 5B) is not part of this scope.

### Phase 5B — Moodboard canvas

- production-scoped `moodboards`: a title, a description, and a card count;
- production-scoped `moodboard_cards`: image, text, and colour-swatch cards with a position, a size, a layer, and a version;
- an infinite canvas: a card position is stored in canvas units rather than pixels, so the same layout renders correctly at every zoom level;
- a shared snap-to-grid step of 8 canvas units, mirrored in `MOODBOARD_GRID_SIZE` and applied by the server, so the client and the database agree on where a card lands;
- pan and zoom between 55% and 150%, drag-to-move, and keyboard nudging;
- optimistic concurrency through a per-card `version`: a move that carries a stale version is rejected with `409 CONFLICT`;
- a dedicated drag RPC that writes only the position, the layer, and the version, so a drag never rewrites the content of a card;
- private moodboard images in a dedicated Supabase Storage bucket, served through short-lived signed URLs;
- server-authoritative capability checks (`moodboards.read`, `moodboards.manage`);
- `/api/v1` moodboard endpoints, shared typed-client methods, and web/mobile moodboard screens.

Phase 5B does **not** add realtime collaboration or live cursors: the board is refreshed on demand, and the version column only protects against silent overwrites.

### Phase 6A — Channels, messages, and threads

- production-scoped `channels`: a name, a description, and a channel type (`GENERAL` or `ANNOUNCEMENTS`);
- production-scoped `messages`: a body, an author, and an optional parent message, so a thread is exactly two levels deep (a root message and its replies);
- a database-maintained `replyCount` on every root message, so the thread badge never drifts from the replies it counts;
- a unique channel name per production, compared without case and without surrounding whitespace;
- server-authoritative capability checks: `channels.read` for reading and posting, `channels.manage` for managing the channels and for posting in an `ANNOUNCEMENTS` channel;
- author-only message edits and deletes: the author is resolved from the stored row, never from the request;
- `/api/v1` channel, message, and reply endpoints, shared typed-client methods, OpenAPI schemas, and a web channel screen with live Realtime updates;
- a mobile **Channels** resource with the channel list and the message composer.

Phase 6A does **not** add notifications or push delivery: those are Phase 6B. The Realtime subscription covers the channels and the messages of the active production only; a thread is still limited to two levels.

### Phase 6B — Notifications, unit alerts, and push delivery

- a personal in-app inbox: every notification belongs to one recipient and carries the kind (`MESSAGE` or `UNIT_ALERT`), the actor, the title, the body, a read marker, and a push marker;
- a personal inbox in the strict sense: the database select policy is `recipient_id = auth.uid()`, so a member never sees another member's inbox, and a notification of another member is reported as `404 NOT_FOUND`;
- per-production notification preferences with four independent switches (message notifications, unit-alert notifications, push notifications, and in-app notifications). A member without a stored row has the effective defaults (everything on);
- production-wide unit alerts with a title, a body, and a severity (`INFO`, `WARNING`, or `CRITICAL`), guarded by the new `alerts.manage` capability, which only an owner and a producer hold;
- notifications raised **by the database**: the trigger that follows a message insert and the unit-alert broadcast write one notification per other member, and both read the preferences of the recipient in the same transaction, so a member that turned a kind off is not notified at all;
- device push registrations with a unique token that is handed over when the device signs in as another user. The API returns only a masked suffix of the token, never the credential itself;
- a real push delivery: the dispatcher posts to the Expo push service, counts every ticket, marks the notifications that Expo accepted as pushed, and removes a token that Expo reports as unregistered. A server without the push configuration answers `503 CONFIGURATION_ERROR` with an explicit message instead of a fake success;
- `/api/v1` notification, unread-count, read-marker, preference, unit-alert, and push-token endpoints, shared typed-client methods, OpenAPI schemas, a web notification screen, and a mobile notification resource.

Phase 6B does **not** add email delivery, a push scheduler, or a verified delivery to a physical device: the transport was exercised against the real Expo endpoint with a synthetic token, which proves the rejection path and the dead-token cleanup. A delivery to a real phone needs a physical device with an Expo token.

## Current client status

| Layer                                       | Status                                                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Database schema, RLS, RPCs, and audit trail | Phase 1–6B implemented and locally verified                                                                                                |
| `/api/v1` production-management endpoints   | Phase 1–6B implemented and locally verified                                                                                                |
| Shared `@sampada/api-client` methods        | Phase 1–6B implemented and typechecked                                                                                                     |
| Visible web screens                         | Phase 1–6B production-management workflows implemented                                                                                     |
| Visible mobile screens                      | Phase 1–6B production-management workflows implemented                                                                                     |
| Hosted Supabase/Auth                        | Reachable; Phase 6B schema applied and verified, and the hosted Auth → PostgREST → `/api/v1` path exercised                                |
| Browser E2E                                 | Playwright suite for sign-up, productions, crew, tasks, shooting, the cut list, budgets, expenses, moodboards, channels, and notifications |
| Native-device runs                          | Not run                                                                                                                                    |

The web and mobile applications consume the same shared client methods. Browser E2E is covered locally by the Playwright suite; physical-device verification remains outstanding.

## Requirements

- Node.js `>=22.12.0`
- pnpm `12.23.0`
- Docker Desktop (for local Supabase)
- Supabase CLI

## Repository layout

```text
apps/
  web/       Next.js web app and /api/v1 route handlers
  mobile/    Expo Router application
packages/
  api-client/ Shared typed REST client
  types/      Shared DTOs, roles, and capability mapping
  validators/ Shared Zod request schemas
  config/     Shared TypeScript configuration
  design-tokens/ Shared monochrome design tokens
supabase/
  migrations/ Ordered Phase 1-6B SQL migrations
  tests/      pgTAP RLS, authorization, and isolation tests
docs/
  openapi.yaml
  SAMPADA_PORTAL_DEVELOPER_SPEC.md
scripts/
  build-phase5b-hosted-catchup.py
  build-phase6a-hosted-catchup.py
  build-phase6b-hosted-catchup.py
```

## Local setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Start local Supabase:

   ```bash
   pnpm db:start
   supabase status
   ```

   This repository intentionally uses local API port `54331` and database port `54332` to avoid collisions with another local project. Always use the URLs printed by `supabase status`.

3. Configure the apps. Copy `.env.example` and place the web values in `apps/web/.env.local` and the mobile values in `apps/mobile/.env`. Do not commit either file.

   For the local Supabase instance, use the `API_URL` and `PUBLISHABLE_KEY` printed by `supabase status`.

4. Reset and seed the local database:

   ```bash
   pnpm db:reset
   ```

5. Start both clients:

   ```bash
   pnpm dev
   ```

   Or run them separately:

   ```bash
   pnpm --filter @sampada/web dev
   pnpm --filter @sampada/mobile dev
   ```

The web app is available at `http://localhost:3000`. The mobile app runs through Expo; press `i`, `a`, or `w` for the appropriate target in the Expo terminal.

## Verification commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build

# Requires a running local Supabase instance
pnpm db:test
pnpm test:integration

# Documentation and generated-file checks
pnpm format:check
pnpm openapi:generate
pnpm db:types
```

The local integration suite creates real Auth users and invokes the route handlers through the shared typed client. It covers Phase 1 identity/membership flows, Phase 2 production isolation/CRUD/private photo storage/call-sheet replacement/assigned-scope behavior, Phase 3 shot/take CRUD, approval capability checks, and production isolation, Phase 4 cut list CRUD, capability checks, summary exports, and production isolation, Phase 5A budget/department/expense CRUD, the receipt upload, the claim review lifecycle, and production isolation, Phase 5B moodboard/card CRUD, the grid-snapped move, the stale-version conflict, the private image upload, and production isolation, Phase 6A channel/message/thread CRUD, the duplicate-channel conflict, the announcements rule, the author-only message rule, and production isolation, and Phase 6B notification/unit-alert/preference/push-token flows, the inbox isolation, the capability denial, and the push delivery against the real database. It runs against the local Supabase stack: `apps/web/.env.integration.local` (git-ignored) is loaded before `apps/web/.env.local`, so the local URL and publishable key win even when `.env.local` targets another project. The push-delivery suite additionally needs the service-role key of the local stack; see `DEVELOPMENT.md`.

## Phase 1 workflows

### Web

- Sign up and sign in with Supabase Auth.
- Create and list production workspaces.
- Open a production workspace.
- View production members and change authorized member roles.
- Remove authorized members while retaining at least one owner.
- Create an invitation and copy its temporary acceptance URL.
- Accept an invitation while signed in with the matching email.

### Mobile

- Sign in with Supabase Auth.
- Persist the Supabase session in Expo SecureStore.
- Retrieve `/api/v1/me` and `/api/v1/productions` through the shared API client.
- Select a production and view the role, status, slug, and logline.

### Invitation delivery limitation

Phase 1 has no email provider. The authorized inviter receives the invitation token and acceptance URL directly from the API and must deliver them out of band. The token is stored only as a SHA-256 hash in PostgreSQL. This is temporary delivery behavior, not a completed email integration.

## Phase 2 API workflows

All Phase 2 routes are under `/api/v1/productions/{productionId}`:

- `/crew`, `/crew/me`, and `/crew/{crewMemberId}/availability`;
- `/task-categories` and `/tasks`;
- `/casting`, including multipart photo upload;
- `/scenes` for planning-only scene records;
- `/call-sheets`, including `/call-sheets/{callSheetId}/duplicate`.

Every production owns four seeded task categories: **Script & Development**, **Casting & Talent**, **Locations & Art Direction**, and **Tech, Crew & Logistics**.

A `CREW_MEMBER` can read only their linked crew profile through `/crew/me`, read assigned tasks and their categories, read assigned call sheets, and update their own availability. The role does not receive the broad crew, casting, or planning-scene directories.

See `API.md` for the complete route inventory and `SECURITY.md` for the assigned-scope and storage model.

## Phase 3 API workflows

All Phase 3 routes are under `/api/v1/productions/{productionId}`:

- `/shots` and `/shots/{shotId}`;
- `/shots/{shotId}/approve` to approve a shot against one of its takes;
- `/takes` and `/takes/{takeId}`.

Shots are created under a planning scene and start at `YET_TO_SHOOT`. Updates are complete-replacement payloads, and deletes remove the row (a production delete removes its takes, then shots, then scenes). Approval requires the `shots.approve` capability, the take must belong to the shot, and approval is idempotent: re-approving an already-`FINAL_OK` shot with its final take changes nothing.

The web app exposes the workflow at `/productions/{productionId}/shots`; the mobile app exposes it as the **Shooting** resource on the production hub.

## Phase 4 API workflows

All Phase 4 routes are under `/api/v1/productions/{productionId}`:

- `/edit-entries` and `/edit-entries/{entryId}`;
- `/edit-entries/summary.csv` for a spreadsheet handoff;
- `/edit-entries/summary.edl` for a CMX3600 EDL handoff.

A cut list entry references one shot of the production and may reference one of that shot's takes. Updates are complete-replacement payloads: omitted fields keep their stored value and an explicit `null` clears a nullable column. The summaries are generated server-side from the stored cut order, so they always match what the editor sees in the application.

The web app exposes the workflow at `/productions/{productionId}/edit`; the mobile app exposes it as the **Edit** resource on the production hub.

## Phase 5A API workflows

All Phase 5A routes are under `/api/v1/productions/{productionId}`:

- `/budget` for the VFX sandbox overview and the cap/contingency update;
- `/shots/{shotId}/vfx-estimate` to set one shot's VFX estimate;
- `/departments` and `/departments/{departmentId}` for the departmental budgets;
- `/expenses` and `/expenses/{expenseId}` for the expense claims;
- `/expenses/{expenseId}/receipt` for the multipart private receipt upload;
- `/expenses/{expenseId}/approve`, `/reject`, and `/reimburse` for the review lifecycle.

Budget reads require `budgets.read` and budget writes require `budgets.manage`. Expense submission requires `expenses.submit`; reviewing and reimbursing require `expenses.review`. A claim can only be edited or deleted by its claimant while it is `PENDING`, and the API returns `409 CONFLICT` for a transition the current status does not allow.

Every production is seeded with the **Camera**, **Art**, **Sound**, and **Marketing** departments; **Marketing** starts with an allocation of `2000000`. **VFX is deliberately not seeded**: VFX spend is tracked by the per-shot estimates in the sandbox.

The web app exposes the workflow at `/productions/{productionId}/budget` and `/productions/{productionId}/expenses`; the mobile app exposes them as the **Budget** and **Expenses** resources on the production hub.

## Phase 5B API workflows

All Phase 5B routes are under `/api/v1/productions/{productionId}`:

- `/moodboards` and `/moodboards/{moodboardId}` for the boards;
- `/moodboards/{moodboardId}/cards` and `/moodboards/{moodboardId}/cards/{cardId}` for the cards;
- `/moodboards/{moodboardId}/cards/{cardId}/move` for the drag path;
- `/moodboards/{moodboardId}/cards/{cardId}/image` for the multipart private image upload.

Reads require `moodboards.read` and writes require `moodboards.manage`. A card position is stored in canvas units and snapped to the shared eight-unit grid by the server, so the persisted layout is canonical no matter which client moved the card. Every card carries a `version`; a move or an edit that carries a stale `expectedVersion` is rejected with `409 CONFLICT`, and the drag path writes only the position, the layer, and the version.

The web app exposes the workflow at `/productions/{productionId}/moodboards`; the mobile app exposes it as the **Moodboards** resource on the production hub.

## Phase 6A API workflows

All Phase 6A routes are under `/api/v1/productions/{productionId}`:

- `/channels` and `/channels/{channelId}` for the channels;
- `/channels/{channelId}/messages` and `/channels/{channelId}/messages/{messageId}` for the messages;
- `/channels/{channelId}/messages/{messageId}/replies` for the replies of a thread.

Reading a channel and posting in it require `channels.read`, which every production member holds. Creating, updating, and deleting a channel require `channels.manage`, which only an owner and a producer hold. Posting in an `ANNOUNCEMENTS` channel additionally requires `channels.manage`, so an announcements channel stays write-once for the members.

A message can only be edited or deleted by its author. The database resolves the author from the stored row, so the API never accepts a caller-supplied author. A reply always belongs to the same channel as its parent, a reply can never carry replies of its own, and deleting a root message removes its replies.

The web app exposes the workflow at `/productions/{productionId}/channels`, with a live Realtime subscription on the channels and the messages of the active production; the mobile app exposes it as the **Channels** resource on the production hub.

## Phase 6B API workflows

Most Phase 6B routes are under `/api/v1/productions/{productionId}`:

- `/notifications` for the inbox of the caller, `/notifications/unread-count` for the unread count, `/notifications/{notificationId}` to read and to mark one notification as read, and `/notifications/read-all` for the bulk marker;
- `/notification-preferences` for the four preference switches of the caller;
- `/unit-alerts` for the unit-alert list and the broadcast;
- `/notifications/push-dispatch` for the durable push delivery.

The push-device routes are not production-scoped:

- `/api/v1/notifications/push-tokens` for the list and the registration;
- `/api/v1/notifications/push-tokens/{pushTokenId}` for the removal.

Reading the inbox and the alert list requires `channels.read`, and broadcasting a unit alert requires `alerts.manage`, which only an owner and a producer hold. The inbox is personal: a member never sees another member's notifications, and a notification of another member is reported as `404 NOT_FOUND`. A push token is a device credential, so the API returns only a masked suffix of it and only its owner may remove it.

The web app exposes the workflow at `/productions/{productionId}/notifications`; the mobile app exposes it as the **Notifications** resource on the production hub. The push delivery needs `SUPABASE_SERVICE_ROLE_KEY` and, optionally, `EXPO_ACCESS_TOKEN` in the environment of the server that hosts the API; without them the dispatch answers `503 CONFIGURATION_ERROR` with an explicit message.

## Design system

The shared tokens use Manrope, square geometry, and the four-color palette:

- `#111111` black
- `#191919` graphite
- `#7F7F7F` grey
- `#FFFFFF` white

## Documentation

- `ARCHITECTURE.md` — system boundaries, request flow, and architectural decisions
- `API.md` — API conventions and Phase 1-6B endpoints
- `DATABASE.md` — schema, RLS, RPCs, audit history, and storage
- `SECURITY.md` — trust boundaries and security controls
- `DEVELOPMENT.md` — setup and day-to-day workflows
- `DEVELOPMENT_PROGRESS.md` — implemented, tested, and blocked work
- `docs/openapi.yaml` — source OpenAPI contract

## Current deployment limitations

The local Supabase project is fully migrated and tested. The hosted project (`musvexzjhqhbjvanpaus`) received the Phase 3 catch-up migration (`supabase/migrations/20261213093000_phase3_hosted_catchup.sql`) and the companion execute grants (`supabase/migrations/20261213100000_phase3_private_grants.sql`) directly over the Postgres connection, after a schema-and-data backup was taken. The hosted Phase 3 database contract was then verified in place: RPC signatures and security attributes, `security invoker` wrappers over `security definer` implementations, execute grants for `authenticated`, the approval idempotency guard, the consolidated production cleanup, and a full create/update/approve/delete round trip with capability denial checks (the verification transaction was rolled back, so hosted row counts are unchanged). The hosted HTTP path is verified as well: hosted Auth sign-in, a hosted PostgREST RPC call, and the `/api/v1` production, scene, shot, take, and approval routes were exercised against the hosted project, and every verification record was deleted afterwards. The Phase 4 cut list was applied the same way: `supabase/migrations/20261213120000_phase4_hosted_catchup.sql` was run over the Postgres connection after a `pg_dump` schema-and-data backup, the hosted Phase 4 contract was verified in place (enum, table, RLS policy, Realtime membership, RPC wrappers, execute grants, capability matrix, and cleanup order), and the hosted HTTP path was exercised for cut list creation, duplicate rejection, listing, filtering, update, CSV/EDL summaries, and deletion before the verification records were removed.

The Phase 5A finance domain was applied the same way: `supabase/migrations/20261214092000_phase5_hosted_catchup.sql` was run over the Postgres connection in a single transaction after a `pg_dump` schema-and-data backup. The hosted Phase 5A contract was verified in place (the three tables and two enums, RLS policies, the `department_budget_totals` view and its `security_invoker` setting, the private `expense-receipts` bucket and its storage policies, twelve public wrappers over twelve private implementations, execute grants, Realtime membership, the capability matrix, and the seeded budget and departments), and the hosted HTTP path was exercised for the budget overview, a cap update, a shot VFX estimate, department creation, an expense claim, a private receipt upload, the approve/reimburse lifecycle, the invalid-transition conflict, the departmental spend projection, and the production cleanup. Every verification record was removed afterwards, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`).

The Phase 5B moodboard domain was applied the same way: `supabase/migrations/20261214101500_phase5b_hosted_catchup.sql` was run over the Postgres connection in a single transaction after a `pg_dump` schema-and-data backup. The hosted Phase 5B contract was verified in place (the two tables and the enum, RLS policies, the private `moodboard-images` bucket and its four storage policies, eight public wrappers over eight private implementations, the execute grants, the Realtime membership, the grid-snap helper, and the extended production cleanup), and the hosted HTTP path was exercised for board creation, card creation, a grid-snapped move, the stale-version conflict, a card edit, a private image upload with a signed URL, the audit trail, and the cleanup. Every verification record was removed afterwards, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `moodboards=0`, `moodboard_cards=0`, `moodboard image objects=0`).

The Phase 6A communication domain was applied the same way: `supabase/migrations/20261214111500_phase6a_hosted_catchup.sql` was run over the Postgres connection in a single transaction after a `pg_dump` schema-and-data backup. The hosted Phase 6A contract was verified in place (the two tables and the `channel_type` enum, RLS policies, seven public wrappers over eight private implementations, the execute grants, the Realtime membership, the capability matrix, the reply-count trigger, and the extended production cleanup), and the hosted HTTP path was exercised for channel creation, the duplicate-channel conflict, the channel list, a message, a thread reply, the maintained reply count, a message edit, the thread-depth rejection, a post in an announcements channel, the audit trail, and the cleanup. Every verification record was removed afterwards, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `shots=4`, `channels=0`, `messages=0`).

The Phase 6B notification domain was applied the same way: `supabase/migrations/20261214121500_phase6b_hosted_catchup.sql` was run over the Postgres connection in a single transaction after a `pg_dump` schema-and-data backup. The hosted Phase 6B contract was verified in place (the three enums and the four tables, RLS policies, six public wrappers over seven private implementations, the execute grants, the narrow `service_role` grants of the push dispatcher, the Realtime membership, the capability matrix, and the extended production cleanup), and the hosted HTTP path was exercised for the preference defaults and update, the message notification, the unread count, the read markers, the unit-alert broadcast, the capability denial, the inbox isolation, the push-token registration and masking, the unconfigured push dispatch, the audit trail, and the cleanup. The real Expo push endpoint was exercised as well: a synthetic device token was rejected with `DeviceNotRegistered`, the dispatcher removed the dead token, and the notification was correctly not marked as pushed. Every verification record was removed afterwards, so hosted operational row counts are back to their pre-verification values (`productions=10`, `production_members=18`, `channels=0`, `messages=0`, `notifications=0`, `unit_alerts=0`, `notification_preferences=0`, `push_tokens=0`).

Native-device verification has not been run; browser E2E is covered locally by the Playwright suite. Transactional invitation email is not implemented. Cloudflare R2 and Google Drive integrations remain deferred; the implemented casting-photo and expense-receipt flows use private Supabase Storage buckets.
