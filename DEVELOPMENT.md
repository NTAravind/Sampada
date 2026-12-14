# Development

## Toolchain

- Node.js `>=22.12.0`
- pnpm `12.23.0`
- Docker Desktop
- Supabase CLI
- Xcode or Android Studio for native mobile development (optional for web export/typecheck)

Install dependencies from the repository root:

```bash
pnpm install
```

Do not use npm or Yarn in this workspace. The old root `package-lock.json` was removed; `pnpm-lock.yaml` is the lockfile.

## Environment

The tracked `.env.example` contains placeholders only. Do not commit real environment files.

Web variables go in `apps/web/.env.local`:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54331
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-local-publishable-key
```

Mobile variables go in `apps/mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54331
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-local-publishable-key
```

Use `supabase status` for the current local URL/key. Values beginning with `sb_publishable_` are publishable keys and may be used by clients. Never place a service-role or secret key in a `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variable.

The root `.env.example` also lists server-only and deferred-provider placeholders for future use. The current API does not require the service-role, R2, Google OAuth, or hosted-project values.

## Local Supabase

This repository configures:

- API: `http://127.0.0.1:54331`
- database: `127.0.0.1:54332`

The non-default ports avoid collision with another local Supabase project.

Start, stop, and reset:

```bash
pnpm db:start
pnpm db:stop
pnpm db:reset
```

`db:reset` recreates the local database, applies every migration (Phase 1, Phase 2 production management, the Phase 3 shooting workflow, the Phase 4 editorial cut list, the Phase 5A finance domain, the Phase 5B moodboard canvas, the Phase 6A communication workflow, and the Phase 6B notification workflow), and applies `supabase/seed.sql`.

Check status, logs, schema health, and migration drift:

```bash
supabase status
supabase db logs --local
supabase db lint --local --schema public
supabase db advisors --local --type all
supabase db diff --local --schema public
```

### Hosted project

A hosted project is not linked. Do not run `supabase link` or `db push` until the owner supplies the project reference and approves the target. After linking, generate types from the hosted schema with the appropriate CLI flags.

## Running applications

Run all workspace development tasks:

```bash
pnpm dev
```

Or run one app:

```bash
pnpm --filter @sampada/web dev
pnpm --filter @sampada/mobile dev
```

The web app uses `http://localhost:3000`. The mobile app uses Expo Router. On a physical device, set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SUPABASE_URL` to host addresses reachable from that device rather than `127.0.0.1`.

## Client status

The repository currently contains:

- Phase 1 web workflows for sign-in, productions, members, roles, and invitations;
- Phase 1 mobile workflows for sign-in, session persistence, and production selection;
- the complete Phase 2 `/api/v1` production-management backend;
- the complete Phase 3 `/api/v1` shooting-workflow backend (shots, takes, approval);
- the complete Phase 4 `/api/v1` editorial cut-list backend (entries, CSV and EDL summaries);
- the complete Phase 5A `/api/v1` finance backend (budget sandbox, shot VFX estimates, departmental budgets, expense claims, private receipts);
- the complete Phase 5B `/api/v1` moodboard backend (boards, image/text/colour-swatch cards, the grid-snapped drag path, optimistic concurrency, private images);
- the complete Phase 6A `/api/v1` communication backend (channels, messages, two-level threads, the announcements rule, the author-only message rule);
- the complete Phase 6B `/api/v1` notification backend (the personal inbox, the notification preferences, the unit-alert broadcast, the push tokens, and the Expo push delivery);
- Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B methods in the shared `@sampada/api-client`;
- role-aware production-management screens in web and mobile for crew, tasks, casting, planning scenes, call sheets, shooting, the editorial cut list, budgets, expenses, moodboards, channels, and notifications.

The screens use the same client methods as other API consumers. Browser E2E is covered locally by the Playwright suite; physical-device verification remains outstanding.

## Common commands

| Command                 | Purpose                                          |
| ----------------------- | ------------------------------------------------ |
| `pnpm dev`              | Start workspace development tasks                |
| `pnpm build`            | Build web and export mobile web bundle           |
| `pnpm typecheck`        | Typecheck every workspace                        |
| `pnpm lint`             | Lint every workspace with zero warnings          |
| `pnpm test`             | Run unit tests                                   |
| `pnpm test:integration` | Run local API integration tests against Supabase |
| `pnpm db:test`          | Run pgTAP database tests                         |
| `pnpm db:reset`         | Recreate the local database                      |
| `pnpm db:types`         | Regenerate Supabase database types               |
| `pnpm openapi:generate` | Regenerate API client types from OpenAPI         |
| `pnpm format:check`     | Check Prettier formatting                        |

## Testing

### Unit tests

```bash
pnpm test
```

Current unit coverage includes:

- shared API client request/response/error behavior;
- centralized role-to-capability mapping;
- shared Zod request schemas;
- API error envelopes;
- request body/pagination/UUID validation;
- API rate limiting;
- production-management service partial-update and broad-or-assigned capability behavior;
- production-management repository lookup, null mapping, and duplicate-override behavior;
- cut list payload building, timecode/reel/transition validation, and CSV/CMX3600 EDL summary generation;
- the VFX budget sandbox projection (which shot methods contribute, contingency handling, and the over-cap flags);
- the finance payload builders and the expense-claim receipt cleanup on deletion;
- the moodboard payload builders, the shared grid snap, the zoom clamp, the moodboard service capability gates and partial-update merging, and the moodboard image cleanup on card and board deletion;
- the channel and message payload builders, the channel service capability gates, and the partial-update merging of a channel;
- the notification payload builders, the notification service capability gates, the preference merging and defaults, and the push-token masking;
- the Expo push transport (the ticket handling and the transport failures) and the push dispatcher (the preference skip, the dead-token removal, and the push marker).

The Phase 2/Phase 3/Phase 4/Phase 5A/Phase 5B/Phase 6A/Phase 6B production-management module has focused unit tests across its service, repository, payload, and summary files, covering partial-update merging, capability gating, RPC argument construction, and summary formatting.

### Database tests

The local Supabase instance must be running:

```bash
pnpm db:test
```

The pgTAP suite runs in transactions and rolls back its fixtures. It tests RLS and SQL authorization independently from the API:

- Phase 1 profile, membership, invitation, capability, isolation, and history behavior;
- Phase 2 schema/default categories and constraints;
- Phase 3 `shots`/`takes` schema, enums, capability gates, approval idempotency, and cleanup order;
- Phase 4 `edit_entries` schema, enum, capability gates, duplicate/take-mismatch conflicts, and cleanup order;
- Phase 5A `production_budgets`/`departments`/`expense_claims` schema, both enums, the seeded departments, capability gates, the expense-claim state machine, receipt metadata, and the cleanup order that removes claims before departments;
- Phase 5B `moodboards`/`moodboard_cards` schema, the card-type enum, capability gates, the grid snap, the optimistic-concurrency rejection, the storage policies, and the cleanup order that removes cards before boards;
- Phase 6A `channels`/`messages` schema, the `channel_type` enum, the unique channel name, the capability gates, the announcements rule, the author-only message rule, the two-level thread rule, the maintained reply count, and the cleanup order that removes messages before channels;
- Phase 6B `notifications`/`notification_preferences`/`unit_alerts`/`push_tokens` schema, the three enums, the capability gates, the inbox isolation, the preference rules, the push-token ownership and handover, the narrow `service_role` grants of the dispatcher, and the cleanup order that removes the notifications before the alerts;
- `security invoker` public wrappers and `security definer` private implementations;
- direct-write denial;
- crew self-scope and availability ownership;
- assigned task/category and call-sheet scope;
- casting photo metadata/storage controls;
- planning-scene ownership and cross-production reference rejection;
- nested call-sheet replacement, duplication, conflicts, and transactional audit/event writes.

The current local run covers eight SQL files with 416 pgTAP assertions. The assertions are scoped to the production and entity created by each test file, so the suite stays deterministic even when the local database also holds rows written by the API integration suite.

### API integration tests

The local Supabase instance must be running and the web app environment must contain the local Supabase URL and publishable key:

```bash
pnpm test:integration
```

The suite invokes the real route handlers through the shared typed client. It runs against the local Supabase stack: `apps/web/.env.integration.local` (git-ignored) is loaded before `.env.local`, so the local URL and publishable key win even when `.env.local` targets another project. It creates real local Auth users and verifies:

The push-delivery suite additionally needs the **service-role key of the local stack**, because the dispatcher reads the notification rows with it. Add it to `apps/web/.env.integration.local`:

```bash
supabase status -o env | grep SECRET_KEY
```

```bash
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

Without it the suite fails loudly instead of skipping the proof, because a push delivery that cannot read the rows is exactly the defect the suite exists to catch.

### Phase 1

- missing authentication is rejected;
- production creation and update;
- production listing isolation;
- cross-production denial in both directions;
- invitation creation;
- invitation email mismatch rejection;
- invitation acceptance and role assignment;
- role-based update denial;
- owner-authorized role changes;
- member removal and subsequent isolation;
- production deletion.

### Browser end-to-end tests

```bash
pnpm test:e2e
```

The Playwright suite starts a production build of `apps/web` on
`http://127.0.0.1:3100` and drives it against the local Supabase stack, so the
local database must be running (`pnpm db:start`) and migrated (`pnpm db:reset`).
The build and the server receive the local Supabase URL and publishable key,
because `NEXT_PUBLIC_*` variables are inlined at build time; the configuration
reads both from `supabase status -o env`, so no key is stored in the repository.
Override them with `E2E_BASE_URL`, `E2E_SUPABASE_URL`, and
`E2E_SUPABASE_PUBLISHABLE_KEY`.

Install the browser once before the first run:

```bash
pnpm exec playwright install chromium
```

The suite covers:

- sign-up and production workspace creation (Phase 1);
- crew member and task creation (Phase 2);
- shot creation, take recording, approval, and status filtering (Phase 3);
- cut list entry creation, editorial status updates, status filtering, and deletion (Phase 4);
- the VFX budget projection, cap update, shot estimate, and departmental budget creation (Phase 5A);
- the expense-claim lifecycle from submission through approval and reimbursement (Phase 5A);
- moodboard creation, card creation, the grid-snapped drag, and the persisted layout after a reload (Phase 5B);
- the colour-swatch card edit, the card deletion, and the board deletion (Phase 5B);
- channel creation, message posting, and the persisted message after a reload (Phase 6A);
- a thread reply and the maintained reply count (Phase 6A);
- the channel deletion and the empty state it leaves behind (Phase 6A);
- the notification centre of a production and the default preferences (Phase 6B);
- the unit-alert broadcast and the persisted alert after a reload (Phase 6B);
- the saved notification preferences after a reload (Phase 6B);
- the push-device registration, the masked token, and the removal of the device (Phase 6B).

### Phase 2

- authentication and production isolation;
- crew CRUD, pagination, self-profile access, and availability ownership;
- task-category and task CRUD, partial updates, filters, and cross-production rejection;
- casting CRUD and private photo upload/signed response;
- planning-scene CRUD and cross-production call-sheet references;
- nested call-sheet updates, retained arrays, duplication, and pagination;
- assigned task/category/call-sheet scope and denial of broad casting/scene directories.

### Phase 3

- authentication and production isolation for shots and takes;
- shot CRUD, complete-replacement updates, and invalid-payload rejection;
- take CRUD with invalid shot linkage rejection;
- approval denial without `shots.approve`;
- approval against a take from another shot rejected as a conflict;
- successful approval, final-take marking, and idempotent re-approval;
- take and shot deletion with missing-record reporting.

### Phase 4

- authentication and production isolation for cut list entries;
- entry CRUD, complete-replacement updates, and invalid-payload rejection;
- duplicate entry for the same shot rejected as a conflict;
- take from another shot rejected as a conflict;
- status filtering and CSV/EDL summary downloads.

### Phase 5A

- authentication and production isolation for budgets, departments, and expense claims;
- budget overview, cap update, and shot VFX estimate;
- the projected VFX spend counting only the hybrid and full-VFX shots;
- department CRUD and the duplicate-code conflict;
- expense-claim submission, editing, and the private receipt upload with a signed URL;
- the approve, reimburse, and reject transitions, and the invalid-transition conflict;
- the departmental spend projection after a claim is approved.

### Phase 5B

- authentication and production isolation for moodboards and cards;
- board CRUD and the card list;
- text, colour-swatch, and image card creation;
- the grid-snapped move and the stale-version conflict;
- the card edit and the private image upload with a signed URL;
- the card and board deletion.

### Phase 6A

- authentication and production isolation for channels and messages;
- channel CRUD and the duplicate-channel conflict;
- message posting, listing, and the complete-replacement update;
- the thread reply path and the maintained reply count;
- the denial of a post in an announcements channel without `channels.manage`;
- the author-only rule for a message edit and a message delete;
- the channel deletion and the cascade to its messages.

### Phase 6B

- authentication and production isolation for notifications, unit alerts, and preferences;
- the message notification for the other members of a production, and the empty inbox of the author;
- the unread count, the single read marker, and the bulk read marker;
- the default preferences of a member without a stored row, and the preference update;
- the preference opt-out that stops the next notification;
- the unit-alert broadcast, the denial without `alerts.manage`, and the alert list;
- the push-token registration, the masked response, the handover to the member that signs in last, and the owner-only removal;
- the push delivery against the real database: a pending notification reaches the device of the recipient, an unregistered token is removed, and a member without push notifications is skipped.

The suite contains 77 focused tests across the Phase 1, Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B files.

The suite cleans up created productions. Local Auth users created by the test remain in the local Auth schema; `db:reset` removes them.

### What has not been tested here

- browser E2E beyond the Playwright suite (casting upload, call sheets, invitations);
- native iOS/Android device behavior;
- hosted Supabase schema migrations through the Supabase CLI (the hosted project has no migration ledger, so reviewed SQL is applied over the Postgres connection);
- transaction email delivery;
- Cloudflare R2 or Google Drive integrations.

Expo web export, typecheck, lint, and mobile unit tests are build/client checks; they are not native-device verification.

## EAS builds

The mobile app is linked to the EAS project `@ntaravind7/sampada-portal`
(`apps/mobile/app.json` → `extra.eas.projectId`, and the build profiles in
`apps/mobile/eas.json`). The EAS CLI must be logged in:

```bash
eas whoami
```

Build from the mobile package:

```bash
cd apps/mobile
eas build --profile preview --platform android     # internal APK
eas build --profile preview --platform ios         # internal iOS build
eas build --profile production --platform all      # store build, auto-incremented build number
```

The build profiles are:

| Profile       | Distribution | Purpose                                                    |
| ------------- | ------------ | ---------------------------------------------------------- |
| `development` | internal     | Development client with the Metro bundler                  |
| `preview`     | internal     | Shareable install; Android is built as an APK              |
| `production`  | store        | Store build; the build number is incremented automatically |

Before a build, the EAS project needs the public runtime variables of the
mobile client. They are public values by design, but the API URL must point at
a deployed API, not at a laptop:

```bash
cd apps/mobile
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value "https://<api-host>/api/v1" --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<project-ref>.supabase.co" --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "<publishable-key>" --visibility plaintext
```

An iOS device build needs an Apple Developer account and the app identifier
`com.sampada.portal` registered with Expo; the CLI provisions the distribution
certificate and the provisioning profile from the EAS credentials store.

The push notifications of the mobile app need two server-side variables in the
deployment that serves the API, not in the EAS build profile:

```bash
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...   # reads the notification rows of the recipients
EXPO_ACCESS_TOKEN=...                     # authenticates the push requests at Expo
```

Without `SUPABASE_SERVICE_ROLE_KEY` the dispatch route answers
`503 CONFIGURATION_ERROR` with an explicit message instead of pretending that
the notifications were delivered. `EXPO_ACCESS_TOKEN` is optional: without it
Expo uses the credentials of the project that owns the token.

The mobile client registers a device token through
`POST /api/v1/notifications/push-tokens`. The token is read with
`Notifications.getExpoPushTokenAsync()` and needs a physical device; on a
simulator the client reports that a physical device is required instead of
sending a placeholder token.

## OpenAPI changes

The source contract is `docs/openapi.yaml`.

```bash
pnpm openapi:generate
pnpm typecheck
```

Generated output is committed at `packages/api-client/src/generated/openapi.ts`. Do not hand-edit it.

## Database changes

1. Add a new timestamped migration; do not edit an already-shared migration.
2. Apply it locally with `pnpm db:reset` or `supabase migration up --local`.
3. Regenerate types with `pnpm db:types`.
4. Update RLS/RPC tests.
5. Run `pnpm db:test` and `pnpm test:integration`.

When adding Phase 2-style data:

- scope every table by `production_id`;
- use production-aware composite foreign keys for child relationships;
- keep direct writes revoked;
- expose a public `security invoker` wrapper that delegates to a private `security definer` implementation;
- repeat authorization and production checks in the private implementation;
- write audit/event history in the same transaction;
- test broad and assigned scope separately.

## Adding an API endpoint

1. Define the route under `apps/web/src/app/api/v1`.
2. Add request validation with shared Zod schemas.
3. Implement a service and repository; keep client-facing API code out of repositories.
4. Resolve authorization from the verified user and production membership.
5. Add audited database RPCs for state transitions when direct writes are not safe.
6. Update `docs/openapi.yaml` and regenerate client types.
7. Add the typed method to `packages/api-client`.
8. Add unit and API integration coverage.
9. Update API/database/security documentation.

For Phase 2 resources, also decide whether the endpoint is broad or assigned-scope and add an RLS test for both production isolation and cross-production child references.

## Phase 2 API development examples

The shared client exposes these resource groups:

```ts
api.crew.list(productionId);
api.crew.me(productionId);
api.crew.updateAvailability(productionId, crewMemberId, {
  availability: "LIMITED",
});
api.taskCategories.list(productionId);
api.tasks.list(productionId, { assigneeCrewMemberId });
api.casting.list(productionId);
api.casting.uploadPhoto(productionId, castingActorId, file);
api.scenes.list(productionId);
api.callSheets.list(productionId);
api.callSheets.duplicate(productionId, callSheetId, {
  dayLabel: "Day 12A",
});
api.shots.list(productionId, { shootingStatus: "ONGOING" });
api.shots.approve(productionId, shotId, { takeId });
api.takes.list(productionId, { shotId });
api.editEntries.list(productionId, { status: "SELECTED" });
api.editEntries.create(productionId, { shotId, status: "SELECTED" });
api.editEntries.update(productionId, entryId, { status: "REJECTED" });
api.editEntries.summaryCsv(productionId);
api.editEntries.summaryEdl(productionId);
api.moodboards.list(productionId);
api.moodboards.create(productionId, { title: "Night palette" });
api.moodboards.moveCard(productionId, moodboardId, cardId, {
  positionX: 120,
  positionY: 80,
  expectedVersion: 3,
});
api.moodboards.uploadCardImage(productionId, moodboardId, cardId, file);
api.channels.list(productionId);
api.channels.create(productionId, { name: "Production talk" });
api.channels.createMessage(productionId, channelId, {
  body: "Call sheet is out.",
});
api.channels.reply(productionId, channelId, messageId, { body: "Location 4." });
api.channels.listReplies(productionId, channelId, messageId);
```

For call-sheet updates, an omitted `scenes`, `crew`, or `cast` array retains the existing list. A supplied array replaces that complete child list.

## Mobile development

```bash
pnpm --filter @sampada/mobile typecheck
pnpm --filter @sampada/mobile lint
pnpm --filter @sampada/mobile test
pnpm --filter @sampada/mobile build
```

The mobile app uses the same API base URL and Supabase publishable key as web. Its persisted Supabase session is stored in Expo SecureStore, not AsyncStorage.

The mobile app exposes Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B production-management resource screens (including the **Shooting**, **Edit**, **Budget**, **Expenses**, **Moodboards**, **Channels**, and **Notifications** resources) through the shared client. A physical-device run requires host-reachable API and Supabase URLs; that device verification has not been performed.

## Troubleshooting

### Port already in use

`supabase status` reports the active project. This repository deliberately uses `54331`/`54332`; do not change them without updating both Supabase and app environments.

### Authentication works in web but not mobile

Check that the mobile `.env` uses the same Supabase project and that the API URL is reachable from the simulator/device. Restart Expo after changing `.env` values.

### `fetch failed` during integration tests

Confirm Docker and Supabase are running:

```bash
supabase status
curl http://127.0.0.1:54331/auth/v1/health
```

### Database types are stale

Run `pnpm db:types` after applying migrations and include the generated file in the change.

### Casting photo upload is rejected

The upload must be `multipart/form-data` with a `file` field. Supported MIME types are JPEG, PNG, and WebP, and the maximum size is 5 MiB. The private storage bucket also enforces these limits.

### A moodboard move returns `409 CONFLICT`

The card was changed by someone else after the client loaded it. The card carries a `version` that the client sends back as `expectedVersion`; a stale value is rejected. Reload the board and retry with the fresh version.

### A moodboard card lands off the grid

The server snaps a position to the shared eight-unit grid (`MOODBOARD_GRID_SIZE` in `@sampada/types`, mirrored by `private.snap_to_moodboard_grid`). A position that is not a multiple of eight is rounded to the nearest step, so the client and the database always agree on the persisted layout.

### A message post returns `403 FORBIDDEN`

Check the channel type. A post in an `ANNOUNCEMENTS` channel requires `channels.manage`, which only an owner and a producer hold; every other member receives "Only a producer can post in an announcements channel." A post in a `GENERAL` channel requires only `channels.read`.

### A message edit or delete returns `403 FORBIDDEN`

Only the author of a message can change or remove it. The database resolves the author from the stored row, so the client cannot change the author of a message.

### The push dispatch returns `503 CONFIGURATION_ERROR`

The server that serves the API has no `SUPABASE_SERVICE_ROLE_KEY`. The dispatcher needs it to read the notification rows of the recipients. Set it in the server environment; the key is server-only and must never be exposed through a `NEXT_PUBLIC_*` variable.

### A push device is registered but nothing arrives on the phone

The device token comes from `Notifications.getExpoPushTokenAsync()` and needs a physical device with the Expo Go app or a development build. Check that the server has `SUPABASE_SERVICE_ROLE_KEY` and, for a higher Expo quota, `EXPO_ACCESS_TOKEN`. A token that Expo reports as `DeviceNotRegistered` is removed from the database, so register the device again after the app is reinstalled.

### A unit alert returns `403 FORBIDDEN`

Broadcasting a unit alert requires `alerts.manage`, which only an owner and a producer hold. Reading the inbox and the alert list needs no extra capability.

### A notification of another member returns `404 NOT_FOUND`

The inbox is personal: the database returns only the notifications of the authenticated caller. The API reports a notification of another member as "not found" so it does not disclose that it exists.

### A `CREW_MEMBER` receives `403` for a list endpoint

Check whether the endpoint is broad-only. Crew members have assigned task/category and schedule scope, not broad crew, casting, or planning-scene reads. Use `/crew/me` for the linked self profile.

### Next.js cache-component build errors

Read the installed Next.js documentation under `node_modules/next/dist/docs/`. Dynamic pages that consume request data may use `export const instant = false`; client navigation components that use runtime pathname data must be inside a Suspense boundary.
