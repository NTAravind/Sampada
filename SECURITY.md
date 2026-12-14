# Security

## Security objectives

The implemented Phase 1 through Phase 6B backend protects:

- authenticated identity;
- production membership and role boundaries;
- invitation acceptance;
- production/member state transitions;
- crew, task, casting, planning-scene, and call-sheet state transitions;
- broad versus assigned production data scope;
- private casting-photo storage;
- private expense-receipt storage;
- VFX budget, departmental budget, and expense-claim state transitions;
- private moodboard-image storage;
- moodboard and moodboard-card state transitions, including the optimistic-concurrency guard;
- channel, message, and thread state transitions, including the announcements rule and the author-only rule;
- the personal inbox, the notification preferences, the unit-alert broadcast, and the device push registrations;
- audit and production-event history;
- error responses and environment configuration.

The web and mobile clients expose the Phase 1-6B workflows. Every Phase 2-6B flow is implemented and locally tested; the browser suite covers the core paths, and native-device behavior has not been run.

## Trust boundaries

Client input is untrusted. The server trusts only:

1. a Supabase access token verified through Supabase Auth;
2. the user identity resolved from that token;
3. membership and role data read through a user-scoped Supabase client;
4. database constraints and audited RPC results.

Client-provided user IDs, roles, owner status, capability claims, production ownership, or cross-production resource references are never accepted as authorization evidence.

## Authentication

### Web

- Supabase Auth through `@supabase/ssr`.
- HttpOnly cookie-backed session handling.
- Session refresh and protected-route redirect in `apps/web/src/proxy.ts`.
- API access tokens are read from the browser Supabase session and sent only as bearer tokens.

### Mobile

- Supabase Auth through `@supabase/supabase-js`.
- Session material persisted with Expo SecureStore.
- Session restoration, refresh, sign-in, and sign-out are handled by the mobile auth provider.

### API

`requireApiAuth`:

1. reads the bearer token;
2. rejects missing/empty tokens;
3. calls `supabase.auth.getUser(accessToken)`;
4. rejects invalid or expired tokens;
5. returns the verified user and a user-scoped Supabase client.

No service-role key is used by the Phase 1-6A API. The Phase 6B push dispatcher is the single exception: it needs the notification, preference, and push-token rows of the recipients, which the member policies deliberately hide, so it uses a server-only service-role client with the narrow table grants it needs (`SELECT`/`UPDATE` on `notifications`, `SELECT` on `notification_preferences`, `SELECT`/`DELETE` on `push_tokens`). The key is read from the server environment only, is never sent to a client, and never widens the access of a request: the dispatcher runs after the route has already authorized the caller.

## Authorization layers

Authorization is intentionally redundant:

1. **Service authorization** checks the caller's membership role and required capability.
2. **RLS** restricts rows visible through the user-scoped Supabase client.
3. **Database RPC authorization** resolves `auth.uid()` again and performs the mutation transactionally.
4. **Database constraints** protect production ownership, child references, uniqueness, and referential integrity.

Hiding a web/mobile control is not considered an authorization control. Missing UI does not remove the server/database boundary.

## Production isolation

- RLS policies scope production-owned rows to the caller's memberships and capabilities.
- Every Phase 2, Phase 3, Phase 4, Phase 5, Phase 5B, Phase 6A, and Phase 6B table and child row carries `production_id`.
- Composite `(id, production_id)` foreign keys prevent task assignees, call-sheet participants, scene references, shots, takes, cut list entries, expense claims, and messages from crossing production boundaries.
- The API does not accept a role as proof of membership.
- A production that is inaccessible to the caller returns `404`, not `403`, to avoid disclosing its existence.
- The API integration and pgTAP suites create independent users/productions and verify denial in both directions.

## Role and scope model

The TypeScript capability map and PostgreSQL `private.role_has_capability` mirror each other.

### Broad read capabilities

- `crew.read`: read the broad crew directory.
- `tasks.read`: read all tasks and their categories.
- `casting.read`: read the broad casting directory.
- `scenes.read`: read the planning-scene directory.
- `schedules.read`: read all call sheets.
- `shooting.read`: read shots and takes.
- `edit.read`: read the editorial cut list.
- `budgets.read`: read the VFX sandbox and the departmental budgets.
- `moodboards.read`: read the boards and their cards.
- `channels.read`: read the channels and the messages of the production.

Shooting writes are separate capabilities: `shooting.manage` creates, updates, and deletes shots and takes, while `shots.approve` alone approves a shot against a take. `OWNER`, `PRODUCER`, `DIRECTOR`, and `FIRST_ASSISTANT_DIRECTOR` hold `shots.approve`; `DOP`, `CAMERA`, and `DIT` hold `shooting.manage` but not approval.

Cut list writes are separate capabilities too: `edit.manage` creates, updates, and deletes cut list entries. `OWNER`, `PRODUCER`, `DIRECTOR`, and `EDITOR` hold `edit.manage`; `FIRST_ASSISTANT_DIRECTOR` and `DIT` hold `edit.read` only.

### Finance capabilities

Financial access uses four capabilities that are kept separate on purpose:

- `budgets.read`: read the VFX sandbox and the departmental budgets.
- `budgets.manage`: update the VFX cap and contingency, set a shot's VFX estimate, and create, update, or delete a departmental budget.
- `expenses.submit`: read and submit expense claims.
- `expenses.review`: read every claim of the production and drive the approve, reject, and reimburse transitions.

`OWNER` and `PRODUCER` hold all four. `LINE_PRODUCER` holds all four as well: the line producer tracks the departmental budgets and approves reimbursements. `CREW_MEMBER` holds `expenses.submit` only, so a crew member can submit and follow their own claims without seeing the budget figures or anyone else's claims. Every other role holds none of them.

`LINE_PRODUCER` also gained `shooting.read` in Phase 5, because the budget screen must list the shots of the production to attach a VFX estimate to, and the `shots` RLS policy requires `shooting.read`. No other role's shooting access changed.

### Moodboard capabilities

Moodboard access uses two capabilities:

- `moodboards.read`: read the boards of the production and their cards.
- `moodboards.manage`: create, update, and delete boards and cards, move a card, and attach an image.

`OWNER` and `PRODUCER` hold both, and `DIRECTOR` holds both, because the director owns the creative references. Every other role holds neither. The capabilities already existed in the Phase 1 matrix, so Phase 5B did not widen any role's access.

A move is additionally guarded by the per-card `version`: a client that loaded version 3 cannot overwrite a card that has already moved on to version 4. The database raises `object_not_in_prerequisite_state` (`55000`), which the API maps to `409 CONFLICT`, so a stale drag cannot silently overwrite someone else's work.

### Communication capabilities

Communication access uses two capabilities:

- `channels.read`: read the channels and the messages of the production, and post in a `GENERAL` channel.
- `channels.manage`: create, update, and delete channels, and post in an `ANNOUNCEMENTS` channel.

`OWNER` and `PRODUCER` hold both. Every other production role holds `channels.read` only, so any member can take part in a conversation without being able to restructure it. The capabilities already existed in the Phase 1 matrix, so Phase 6A did not widen any role's access.

Two rules are enforced in the database rather than in the application:

- **The announcements rule.** Posting in an `ANNOUNCEMENTS` channel requires `channels.manage`, so an announcements channel stays write-once for the members. Every posting path, including the thread reply path, calls the same helper, so the rule cannot be bypassed by replying instead of posting.
- **The author-only rule.** A message can only be edited or deleted by its author. The author is resolved from the stored row inside the database transaction, so a caller-supplied author is never trusted, and a member cannot edit or remove someone else's message.

### Notification capabilities

Notification access uses one new capability and two personal boundaries:

- `alerts.manage`: broadcast a unit alert to the production.

`OWNER` and `PRODUCER` hold `alerts.manage`; every other production role holds none of them. Reading the inbox and the unit-alert list needs no extra capability beyond `channels.read`.

Two boundaries are enforced in the database rather than in the application:

- **The inbox is personal.** The select policy of `notifications` is `recipient_id = auth.uid()`, so a member never sees another member's inbox, not even an owner or a producer. A notification of another member is reported as `404 NOT_FOUND` rather than as a permission error, so the API does not even disclose that it exists.
- **A push token is a device credential.** The select policy of `push_tokens` is `user_id = auth.uid()`, and only the owner of a token may remove it. The API never returns the stored token; the responses carry only a masked suffix of the last six characters. A token is unique, so a device that signs in as another user hands the token over rather than creating a second copy of the same device credential.

The preferences of a member are stored per member and production and are read by the database when a notification is raised, so a member that turned a kind off is not notified at all instead of receiving a row that is filtered out later. The author of a message and the sender of an alert are never notified about their own action.

The push delivery reports what actually happened: a rejected Expo ticket is counted as a failure, a transport failure is an error, and a server without the push configuration answers `503 CONFIGURATION_ERROR` with an explicit message instead of a fake success. A token that Expo reports as unregistered is removed instead of being retried forever.

### Assigned-scope capabilities

- `tasks.assigned.read`: read only tasks assigned to the caller's linked crew profile and the categories containing those tasks.
- `schedules.assigned.read`: read only call sheets with a crew assignment for the caller's linked crew profile.

Assigned scope is deliberately separate from broad scope. A role does not acquire broad task or schedule reads merely because it has the corresponding assigned capability. The Phase 2 service layer accepts either the broad or assigned capability for task/category and schedule read operations; database RLS then narrows the rows.

### Narrow crew self access

`CREW_MEMBER` receives:

- `crew.self.read` for `/crew/me`;
- `crew.availability.manage` for availability updates;
- `tasks.assigned.read`;
- `schedules.assigned.read`.

It does **not** receive:

- `crew.read` for the broad crew directory;
- `casting.read` for the broad casting directory;
- `scenes.read` for the planning-scene directory;
- `shooting.read` for shots and takes;
- `edit.read` for the cut list;
- `budgets.read` for the VFX sandbox and the departmental budgets;
- `expenses.review` for the expense claims of the production;
- `moodboards.read` for the boards and their cards;
- `tasks.read` or `schedules.read` for broad lists.

The availability RPC adds a second ownership check: a `CREW_MEMBER` can update only the crew record linked to the caller's own production membership. RLS allows the caller's own record and limited crew rows needed to hydrate assigned task/call-sheet labels without exposing the full directory.

## Transactional authorization

Direct authenticated writes to production-management tables are revoked. Public mutation RPCs are `security invoker` wrappers and delegate to `security definer` implementations in the `private` schema. The private implementations use a fixed empty `search_path`, qualified object names, and repeat all authorization checks.

Each implementation:

1. requires `auth.uid()`;
2. resolves the actor's role in the target production;
3. checks the required capability;
4. validates production ownership and child references;
5. changes the state and child lists atomically where applicable;
6. writes the audit row and production event in the same transaction.

This prevents a partially updated call sheet or task from being committed without its child rows and history. Cross-production references are rejected rather than silently re-scoped.

## Invitation security

- Tokens contain 32 cryptographically random bytes and are encoded with base64url.
- PostgreSQL stores only a SHA-256 token hash.
- Tokens expire after seven days by default.
- A pending invitation is unique per production/email.
- Only the intended, authenticated email may accept a token.
- Acceptance is transactional and single-use.
- The raw token/acceptance URL is returned only to the authorized inviter because no email provider is configured.

The delivery payload must be handled as a secret. Adding an email provider requires one-time token delivery, provider failure handling, and retention of the existing hash-only storage model.

## Casting-photo security

- The `casting-photos` Supabase Storage bucket is private (`public = false`).
- The bucket accepts JPEG, PNG, and WebP files up to 5 MiB.
- API route validation checks MIME type and size before upload.
- Storage paths are production-scoped: `{productionId}/{castingActorId}/{randomFileName}`.
- Storage RLS derives the production ID from the path and requires `casting.manage` for write/delete or `casting.read` for read.
- PostgreSQL stores the internal path, MIME type, size, and upload time; the API does not expose the path.
- Authorized API reads return a short-lived signed URL (currently five minutes).
- Replacing or deleting a profile cleans up the superseded object; cleanup failures are logged rather than hidden.

Signed URLs are bearer-style temporary access. They must not be cached beyond their intended use or persisted as durable public links.

## Expense-receipt security

- The `expense-receipts` Supabase Storage bucket is private (`public = false`).
- The bucket accepts JPEG, PNG, WebP, and PDF files up to 5 MiB.
- API route validation checks MIME type and size before upload.
- Storage paths are production-scoped: `{productionId}/{expenseId}/{randomFileName}`.
- The insert policy requires `expenses.submit` on the production named by the first path segment.
- The select, update, and delete policies require `expenses.review` on that production, or ownership of the claim named by the second path segment.
- PostgreSQL stores the internal path, MIME type, size, and upload time; the API does not expose the path.
- Authorized API reads return a short-lived signed URL (300 seconds), regenerated on every read.
- Replacing a receipt cleans up the superseded object; deleting a claim cleans up its receipt object. Cleanup failures are logged rather than hidden.

A receipt is financial evidence, so it is never publicly readable and never served from a durable URL. The signed-URL rules above apply unchanged.

## Moodboard-image security

- The `moodboard-images` Supabase Storage bucket is private (`public = false`).
- The bucket accepts JPEG, PNG, and WebP files up to 5 MiB.
- API route validation checks MIME type and size before upload.
- Storage paths are production-scoped: `{productionId}/{moodboardId}/{cardId}/{randomFileName}`.
- The insert policy requires `moodboards.manage` on the production named by the first path segment.
- The select, update, and delete policies require `moodboards.read` on that production, resolved through `private.can_access_moodboard_storage`.
- PostgreSQL stores the internal path, MIME type, size, and upload time; the API does not expose the path.
- Authorized API reads return a short-lived signed URL (300 seconds), regenerated on every read.
- Replacing an image cleans up the superseded object; deleting a card or a board cleans up the image objects of its cards. Cleanup failures are logged rather than hidden.

A moodboard image is a creative reference, not financial evidence, but the storage rules are the same: it is never publicly readable and never served from a durable URL.

### Known limitation

Deleting a production does **not** delete its storage objects. The receipt (and the casting photo, and the moodboard image) stays in the private bucket, but it is unreachable: the storage policies resolve the production from the object path and the production no longer exists, so neither the reviewer check nor the claimant check can succeed. The objects are billed storage until removed manually. Deleting a claim directly removes its receipt, and deleting a moodboard card or board removes the image objects of its cards.

## Auditability

Audited operations include:

- production creation, update, and deletion;
- invitation creation and acceptance;
- member role updates and removal;
- crew create/update/availability/delete;
- task category and task create/update/delete;
- casting profile and photo metadata create/update/delete;
- planning-scene create/update/delete;
- call-sheet create/update/duplicate/delete;
- shot and take create/update/delete and shot approval;
- cut list entry create/update/delete;
- production budget update and shot VFX estimate update;
- department create/update/delete;
- expense claim create/update/receipt/approve/reject/reimburse/delete;
- moodboard create/update/delete;
- moodboard card create/update/move/image/delete;
- channel create/update/delete;
- message create/update/delete, including a thread reply.

The actor is derived from `auth.uid()`. Audit/event rows are not directly writable by the authenticated role and survive production deletion.

## Input validation

- Zod validates JSON bodies and pagination at the API boundary.
- UUID path parameters are validated before database calls.
- PostgreSQL RPC implementations repeat critical validation and normalize email/slug/name inputs.
- OpenAPI describes request and response shapes.
- Unknown payload properties are rejected by the shared schemas.
- Task/call-sheet child IDs are uniqueness-checked before the transaction and production-checked inside it.
- Multipart photo input must contain a `File` in the `file` field with an allowed MIME type and valid size.
- Multipart receipt input follows the same rule, with the PDF type added to the allowed list.
- Multipart moodboard-image input follows the same rule, with the PDF type removed from the allowed list.
- Department codes are constrained to `^[A-Z][A-Z0-9_]{1,15}$` and are unique per production.
- Expense amounts must be greater than zero; the VFX cap must be zero or greater and the contingency between 0 and 100.
- A moodboard title is 2-120 characters and a description is at most 2,000 characters.
- A moodboard card position is bounded to `-100000..100000` canvas units and is snapped to the shared eight-unit grid by the database, so a client cannot persist an off-grid layout.
- A card colour must match `^#[0-9A-Fa-f]{6}$`.
- A channel name is 2-80 characters and a description is at most 500 characters. The channel name is unique inside the production, compared without case and without surrounding whitespace.
- A message body is 1-10000 characters, and the database repeats the same check inside the transaction.
- A thread has exactly two levels: the database rejects a reply whose parent is itself a reply, and a reply can never reference a message of another channel.

## Rate limiting

Sensitive operations are limited per authenticated user. The implemented operation limits are listed in `API.md`. They include 10/minute for production creation, 20/minute for invitation creation and casting-photo upload, 30/minute for most creates/deletes, and 60-120/minute for common updates.

The current implementation is process-local and resets when the process restarts. A production, multi-instance deployment must move buckets to shared infrastructure. The API does not currently claim distributed rate-limit protection.

## Error handling and logging

- Public errors use stable codes and safe messages.
- Unexpected exceptions return a generic `INTERNAL_ERROR` response.
- Stack traces, SQL details, tokens, and provider credentials are not returned to clients.
- Server logs may contain diagnostic errors but must never include secrets.
- Storage cleanup failures are logged without returning storage internals to the client.

## Environment and secrets

- `.env*` files are ignored by Git; only `.env.example` is tracked.
- `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values are public by design and must contain publishable/anonymous credentials only.
- `SUPABASE_SERVICE_ROLE_KEY` and `EXPO_ACCESS_TOKEN` are server-only. The service-role key is used by the Phase 6B push dispatcher, and the Expo access token authenticates the push requests. Neither is sent to a client, and neither may be placed in a `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variable.
- R2 secrets and Google OAuth secrets are server-only and unused by the implemented API.
- Shared/mobile/web API clients contain no privileged credentials.

## Database privileges

- RLS is enabled on all public application tables.
- Direct writes to production, membership, invitation, Phase 2 domain, Phase 3 shooting, Phase 4 cut list, Phase 5 finance, Phase 5B moodboard, Phase 6A communication, Phase 6B notification, audit, and event tables are revoked.
- Profile updates are column-restricted.
- Public RPCs are executable only by `authenticated`.
- `private` implementations use `security definer`, fixed `search_path = ''`, qualified object names, and repeat authorization checks.
- The public Phase 2, Phase 3, Phase 4, Phase 5, Phase 5B, Phase 6A, and Phase 6B wrappers remain `security invoker` and intentionally expose no elevated table privileges themselves.
- The `service_role` holds only the narrow privileges of the push dispatcher: `SELECT`/`UPDATE` on `notifications`, `SELECT` on `notification_preferences`, and `SELECT`/`DELETE` on `push_tokens`. It holds no privilege on the other application tables beyond the project defaults.
- The `department_budget_totals` view is created with `security_invoker = true`, so the expense-claim RLS policy stays in force while the view aggregates. It does not widen the set of claims a caller can read.

## Current limitations

1. **Invitation delivery:** no email provider is configured; delivery is manual.
2. **Rate limiting:** process-local, not distributed.
3. **Hosted security verification:** the local Supabase environment is fully verified; the hosted project was exercised over HTTP for the Phase 1-6B flows, but the hosted dashboard settings (leaked-password protection, advisor findings) are still open owner actions.
4. **Browser/native verification:** the Playwright suite covers sign-up, production creation, crew and task creation, the shooting workflow, the editorial cut list, the Phase 5A budget and expense flows, the Phase 5B moodboard flows, the Phase 6A channel, message, and thread flows, and the Phase 6B notification, unit-alert, preference, and push-device flows against the local stack; casting upload, call sheets, invitations, and native-device behavior were not exercised.
5. **Account recovery/email templates:** Supabase defaults are used; product-specific templates are not implemented.
6. **Security monitoring:** production alerting, WAF rules, and centralized log retention are deployment concerns not yet configured.
7. **External media providers:** Cloudflare R2 and Google Drive are deferred. Only private Supabase Storage casting photos, expense receipts, and moodboard images are implemented.
8. **Realtime:** `shots`, `takes`, `edit_entries`, `production_budgets`, `departments`, `expense_claims`, `moodboards`, and `moodboard_cards` are in the `supabase_realtime` publication, but no client subscribes to them yet. The Phase 6A `channels` and `messages` tables and the Phase 6B `notifications` table are published and subscribed by the web client, scoped to the active production; the RLS select policies still filter every Realtime payload, so the subscription cannot widen what a member may read.
9. **Storage garbage collection:** deleting a production leaves its casting photos, expense receipts, and moodboard images in their private buckets. They are unreachable, but they are not removed. Deleting an expense claim does remove its receipt, and deleting a moodboard card or board removes the image objects of its cards.
10. **Push delivery is not end-to-end verified on a physical device:** the transport was exercised against the real Expo endpoint with a synthetic token, which Expo rejects with `DeviceNotRegistered`, so the rejection path and the dead-token cleanup are proven. A delivery to a real device needs a physical device with an Expo token and an `EXPO_ACCESS_TOKEN` in the environment, and has not been run.
11. **Push delivery is best-effort without a scheduler:** the dispatch runs after a mutation and through the `push-dispatch` route, but no cron job calls the route on a schedule yet, so a notification raised while the server was down is delivered only after the next mutation.

## Verification

Run:

```bash
pnpm db:test
pnpm test:integration
pnpm typecheck
pnpm lint
pnpm test
```

The database suite independently tests RLS, SQL authorization, assigned scope, production isolation, storage policies, transactional Phase 2 operations, Phase 3 shooting authorization (capability gates, approval idempotency, cross-production shot/take references, cleanup order), Phase 4 cut list authorization (capability gates, duplicate-shot conflicts, take/shot mismatch rejection, cleanup order), Phase 5A finance authorization (budget/department/expense capability gates, the expense-claim state machine, receipt metadata, the duplicate-department-code conflict, and the cleanup order that removes claims before departments), Phase 5B moodboard authorization (capability gates, the grid snap, the stale-version conflict, the storage policies, and the cleanup order that removes cards before boards), Phase 6A communication authorization (the `channels.read`/`channels.manage` capability gates, the announcements rule, the author-only message rule, the two-level thread rule, the maintained reply count, and the cleanup order that removes messages before channels), and Phase 6B notification authorization (the `alerts.manage` capability gate, the inbox isolation, the preference rules, the push-token ownership and handover, the narrow `service_role` grants of the dispatcher, and the cleanup order that removes the notifications before the alerts). The API suite independently tests token authentication, service authorization, Phase 1 workflows, Phase 2 CRUD, private photo responses, call-sheet replacement/duplication, assigned-scope behavior, Phase 3 shot/take CRUD, approval capability checks, production isolation, Phase 4 cut list CRUD, summary exports, capability checks, production isolation, Phase 5A budget/department/expense CRUD, receipt upload, review lifecycle, and production isolation, Phase 5B moodboard/card CRUD, the grid-snapped move, the stale-version conflict, the private image upload, and production isolation, Phase 6A channel/message/thread CRUD, the duplicate-channel conflict, the announcements rule, the author-only rule, and production isolation, and Phase 6B notification/unit-alert/preference/push-token flows, the inbox isolation, the capability denial, and the push delivery against the real database with a stubbed Expo service.

The local run does not constitute native-device verification. The hosted project was exercised over HTTP (hosted Auth sign-in, a hosted PostgREST RPC call, and the `/api/v1` production, scene, shot, take, approval, cut list, budget, department, expense, moodboard, moodboard-card, channel, message, reply, notification, unit-alert, preference, and push-token routes) with the verification records deleted afterwards, and the browser suite runs the real sign-up, production, crew, task, shooting, cut list, budget, expense, moodboard, channel, message, thread, notification, and unit-alert flows against the local stack.
