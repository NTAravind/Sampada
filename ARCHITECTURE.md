# Architecture

## Scope

This document describes the implemented Phase 1 foundation, Phase 2 production-management system, Phase 3 shooting workflow, Phase 4 editorial cut list, Phase 5A finance domain, Phase 5B moodboard canvas, Phase 6A communication workflow, and Phase 6B notification workflow:

- Phase 1 owns identity, productions, memberships, invitations, audit history, and the shared API foundation.
- Phase 2 adds crew, task categories/tasks, casting with private photos, planning-only scenes, and call sheets.
- Phase 3 adds the shooting workflow: `shots` under a planning scene, `takes` per shot, and shot approval against a take.
- Phase 4 adds the editorial cut list: one `edit_entries` row per shot, optionally referencing one of that shot's takes, plus server-generated CSV and CMX3600 EDL summaries.
- Phase 5A adds the finance domain: a per-production VFX budget, a per-shot VFX estimate that feeds a projected-spend sandbox, production-scoped departmental budgets, and expense claims with private receipts.
- Phase 5B adds the moodboard canvas: production-scoped boards and image/text/colour-swatch cards with a grid-snapped, persisted layout.
- Phase 6A adds the communication workflow: production-scoped channels, messages, and two-level threads, with a Realtime subscription in the web client.
- Phase 6B adds the notification workflow: a personal in-app inbox, per-production notification preferences, production-wide unit alerts, and Expo push delivery for registered devices.
- The web and mobile applications expose production-scoped Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B management workflows through the shared typed client.
- Realtime subscriptions exist only for the communication tables: the `channels`, the `messages`, and the `notifications` of the active production are subscribed by the web client, and every other published table is still polled on demand. The `scenes` tables remain planning metadata used by call sheets and now also anchor shots.

## Principles

1. **API first.** Web and mobile use the same versioned `/api/v1` contract.
2. **Server-authoritative authorization.** The API verifies the caller and resolves membership and capabilities from PostgreSQL.
3. **Production isolation.** Every production-owned query and mutation is scoped to one production.
4. **Database-enforced boundaries.** RLS protects direct Data API access in addition to service checks.
5. **One shared client.** Request construction, response unwrapping, timeouts, and typed errors live in `packages/api-client`.
6. **Audited transitions.** Production, membership, Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B mutations write audit and event records in the same database transaction as the state change.
7. **Small reversible choices.** Missing external services are explicitly marked unconfigured rather than replaced with fake behavior.

## System context

```text
Next.js web ─┐
             ├─> /api/v1 route handlers ─> services ─> repositories ─> Supabase
Expo mobile ─┘             │                    │              │
                           └─ shared API client └─ RLS + RPCs ─┴─ PostgreSQL
```

Supabase Auth issues access tokens. Clients send those tokens as `Authorization: Bearer <token>`. The API verifies each token with `supabase.auth.getUser(token)` and then creates a user-scoped Supabase client whose global authorization header contains the same token. This preserves RLS during database access and avoids a service-role bypass.

## Monorepo boundaries

### `apps/web`

- Next.js App Router pages and React client components.
- The `/api/v1` backend under `src/app/api/v1`.
- Server modules under `src/modules/*/server`.
- Server-only clients and generated database types.
- Supabase SSR session refresh and protected-route redirects in `src/proxy.ts`.
- Phase 2 production-management routes, service, repository, and unit/integration tests.
- Phase 3 shots/takes routes, service, repository, and unit/integration tests.
- Phase 4 edit-entry routes, service, repository, summary generators, and unit/integration tests.
- Phase 5A budget, department, and expense routes, service, repository, VFX sandbox calculator, and unit/integration tests.
- Phase 6A channel, message, and reply routes, service, repository, and unit/integration tests.
- Phase 6B notification, unit-alert, and push-token routes, service, repository, the push dispatcher, the Expo transport, and unit/integration tests.

The web application has production/member/invitation screens plus production-scoped crew, task, casting, planning-scene, call-sheet, shooting (shots/takes), editorial cut list, budget, expense, moodboard, channel, and notification management screens.

### `apps/mobile`

- Expo Router screens.
- Supabase Auth with Expo SecureStore persistence.
- TanStack Query for API state.
- The same `@sampada/api-client` package used by web.

The mobile application has sign-in and production-selection workflows plus production-hub management screens for crew, tasks, casting, planning scenes, call sheets, shooting (shots/takes), the editorial cut list, budgets, expenses, moodboards, channels, and notifications, all through the shared client.

### Shared packages

- `@sampada/types`: DTOs, roles, statuses, and the centralized role-to-capability map.
- `@sampada/validators`: Zod schemas shared by clients and API request parsing.
- `@sampada/api-client`: typed client generated from the OpenAPI contract, with handwritten Phase 1, Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B resource methods.
- `@sampada/design-tokens`: shared colors, typography, spacing, and CSS tokens.
- `@sampada/config`: shared TypeScript configuration.

Shared packages export TypeScript source. Next transpiles the workspace packages, and Expo Metro watches the workspace root.

## Backend layering

```text
Route handler
  -> request validation / auth
  -> domain service
  -> repository
  -> Supabase user-scoped client
  -> PostgreSQL RLS + audited RPC
```

- **Route handlers** own HTTP semantics, multipart handling, response envelopes, and per-operation rate limits.
- **Services** own workflow and capability decisions, including broad-or-assigned read checks.
- **Repositories** own Supabase query/RPC details, row-to-domain conversion, child hydration, and signed-photo generation.
- **Database functions** enforce final transaction, production-ownership, and referential constraints.

Route handlers do not accept a caller-provided user ID, role, membership, or production ownership as authority. The authenticated user comes from the verified token.

## Authentication flow

1. The client signs in through Supabase Auth.
2. The client obtains the current access token from its Supabase session.
3. The shared API client adds the bearer token.
4. `requireApiAuth` verifies the token and returns the Supabase user.
5. A user-scoped Supabase client is created with the token in its authorization header.
6. Services resolve the caller's production membership through that client.
7. RLS independently restricts rows visible to the caller.

## Authorization model

Roles are production-specific. A user can have different roles in different productions.

| Role                       | Authority relevant to implemented modules                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OWNER`                    | All capabilities in the shared map, including every implemented management capability                                                                   |
| `PRODUCER`                 | All capabilities in the shared map except production deletion                                                                                           |
| `DIRECTOR`                 | Broad crew/casting/task/scene/schedule/shooting reads; manage casting, tasks, scenes, schedules, shots/takes, and the cut list; approve shots           |
| `FIRST_ASSISTANT_DIRECTOR` | Manage crew and availability; broad task, scene, schedule, and shot/take management; approve shots; read casting and the cut list                       |
| `EDITOR`                   | Broad crew, casting, task, scene, schedule, and shooting reads; read and manage the cut list                                                            |
| `DOP`, `CAMERA`, `DIT`     | Broad crew, task, scene, schedule, and shooting reads; manage shots and takes; the DIT also reads the cut list                                          |
| `LINE_PRODUCER`            | Broad crew, task, scene, and schedule reads; read shots; read and manage the VFX and departmental budgets; submit, review, and reimburse expense claims |
| `CREW_MEMBER`              | Read own linked crew profile; read assigned tasks/categories and assigned call sheets; update own availability; submit and read own expense claims      |

The communication capabilities are deliberately wide and narrow at the same time: `channels.read` is held by **every** production role, so any member can read a channel and post in a `GENERAL` channel, while `channels.manage` is held only by `OWNER` and `PRODUCER`, so only they can create, update, or delete a channel and post in an `ANNOUNCEMENTS` channel.

The Phase 6B broadcast capability follows the same shape: `alerts.manage` is held only by `OWNER` and `PRODUCER`, so a unit alert reaches the whole unit only from the production leadership. Reading the inbox and the unit-alert list needs no extra capability beyond `channels.read`, because the inbox itself is personal and the alert list is already inside the production.

The complete capability map is in `packages/types/src/index.ts` and is mirrored by PostgreSQL helper `private.role_has_capability`. The map reserves some later-phase capability names; the Phase 3 shooting capabilities (`shooting.read`, `shooting.manage`, `shots.approve`), the Phase 4 cut-list capabilities (`edit.read`, `edit.manage`), the Phase 5A finance capabilities (`budgets.read`, `budgets.manage`, `expenses.submit`, `expenses.review`), the Phase 6A communication capabilities (`channels.read`, `channels.manage`), and the Phase 6B broadcast capability (`alerts.manage`) now have corresponding routes and entities. Remaining reserved names have no routes or entities yet. UI capability checks are only presentation aids; API services and database functions are authoritative.

### Broad and assigned scope are separate

`tasks.read` and `schedules.read` authorize broad production lists. `tasks.assigned.read` and `schedules.assigned.read` authorize only records linked to the caller's crew profile. Possession of an assigned-scope capability does not imply broad task or schedule reads.

For `CREW_MEMBER`:

- task and task-category RLS returns only assigned tasks and the categories containing those tasks;
- call-sheet RLS returns only sheets with a call-sheet crew assignment for the caller's linked crew profile;
- task and call-sheet child rows remain scoped to the same readable parent;
- the broad crew directory is not readable, while limited crew records needed to hydrate assigned task/call-sheet labels are allowed by RLS;
- the broad casting directory and planning-scene directory are not readable.

The service layer accepts either the broad or assigned capability for task/category and schedule reads. Database RLS then determines the visible row set.

## Production isolation

- `productions`, `production_members`, `invitations`, and all Phase 2, Phase 3, Phase 4, Phase 5A, Phase 5B, Phase 6A, and Phase 6B tables carry `production_id`.
- Phase 2, Phase 3, Phase 4, Phase 5A, and Phase 6A child foreign keys include `(id, production_id)` composite keys, preventing links to resources in another production.
- Service and repository queries filter by `production_id`.
- RLS policies use membership, capability, and assignment helpers rather than client-supplied roles.
- Missing or inaccessible production resources return `404` to avoid disclosing another production's existence.
- The API integration and pgTAP suites verify isolation with independent users and productions.

## Transactional operations

Direct authenticated writes to production-management tables are revoked. Public RPC wrappers are exposed to the `authenticated` role and are deliberately `security invoker`; each delegates to a `security definer` implementation in the `private` schema. The private implementations:

- validate input again at the database boundary;
- resolve the actor from `auth.uid()`;
- resolve the actor's role in the target production;
- check the required capability;
- enforce production ownership and referential constraints;
- update the parent and replace child rows atomically where applicable;
- write the audit row and production event in the same transaction.

Phase 2 uses this split for crew, task category, task, casting, casting photo metadata, planning scene, and call-sheet mutations, including call-sheet duplication. Phase 3 uses the same split for shot create/update/delete, take create/update/delete, and shot approval. Phase 4 uses it for cut list entry create/update/delete. Phase 5A uses it for the budget update, shot VFX estimate, department CRUD, and the whole expense-claim lifecycle. Phase 5B uses it for the moodboard and card mutations, including the drag path and the image attachment. Phase 6A uses it for channel create/update/delete and for message create/edit/delete, including the thread reply path. Phase 6B uses it for the unit-alert broadcast, the preference upsert, the push-token registration and removal, and the read markers. The private implementations use a fixed empty `search_path` and qualified object names.

## Domain boundaries

### Crew

Crew records are production-owned directory entries and may optionally link to a production membership. The availability endpoint is deliberately narrower than general crew management: a `CREW_MEMBER` may update only the crew record linked to their own membership.

### Tasks

A task belongs to one production-owned category and may have ordered steps and multiple crew assignees. Assignee and step arrays are replacement lists when supplied on create or update. The database rejects assignees from another production.

### Casting and photos

Casting profiles contain contact, audition, language, role, and status data. Photos are stored in the private `casting-photos` Supabase Storage bucket. The API accepts JPEG, PNG, or WebP files up to 5 MiB, stores only the internal object path in PostgreSQL, and returns a short-lived signed URL. It never returns a public object path.

### Planning scenes

The `scenes` table is a planning catalog: scene number, slugline, location, script notes, and sort order. It supports call-sheet scene references and anchors Phase 3 shots.

### Shots and takes

A shot belongs to one planning scene inside one production and carries the shooting metadata: shot number, description, framing, lens rig, production method, camera roll/card, continuity notes, shooting status, and optional approval fields. Every shot also stores `production_id` directly so shooting rows are production-scoped without joining through `scenes`.

A take belongs to one shot and records take number, clip filename, camera identifier, optional recording metadata, notes, and whether it is the final take. Clip filenames are recorded metadata only; no media files are uploaded.

Approval is a single operation: a caller with `shots.approve` picks one take of the shot, the shot moves to `FINAL_OK`, the take is marked final, and `approved_by`/`approved_at` plus an audit/event row are written in the same transaction. Approval is idempotent for an already-approved shot with its final take. Updates are complete-replacement payloads; deletes remove the row, and deleting a production removes its takes, then shots, then scenes.

### Editorial cut list

An edit entry belongs to exactly one shot of a production and may reference one of that shot's takes. It carries the editorial status (`PENDING`, `SELECTED`, `REJECTED`, `ARCHIVED`), optional notes, the cut order, the reel and transition labels, and the source and record timecodes in `HH:MM:SS:FF` form. A production has at most one entry per shot, enforced by a unique constraint and surfaced by the API as `409 CONFLICT`.

The take reference is validated inside the database: a take that belongs to a different shot or production is rejected with a foreign-key error that the API maps to `409 CONFLICT`. The `edit_entries` select policy reads the `edit.read` capability, so a direct Data API query is filtered by the same membership rules as the API routes.

The CSV and CMX3600 EDL summaries are generated server-side from the stored cut order. They cover every entry in the production rather than a single page, and they are derived from the same rows the editor sees in the application.

### Call sheets

A call sheet owns three child lists:

- ordered scene rows with scheduling, requirement, and completion data;
- crew assignments with call, preparation, on-set, and confirmation times;
- cast assignments with the same timing/confirmation shape.

When `scenes`, `crew`, or `cast` is supplied to create or update, that array is the complete replacement list for that child type. When omitted from an update, the existing list is retained. All replacement and duplication work occurs in one database transaction.

Duplication copies the source sheet's fields and all nested scene, crew, and cast assignments. The request may override `dayLabel` and `shootingDate`; omitted values preserve the source date, while an omitted label receives a generated unique copy label.

### Moodboards

A moodboard is a production-owned canvas: a title, a description, and a set of cards. A card is an image, a text note, or a colour swatch, and it carries a position, a size, a layer, and a version.

A position is stored in **canvas units**, not pixels. The canvas is infinite in both directions, so a position is bounded rather than anchored to a viewport, and the client renders a card at `position * zoom`. The same layout therefore renders correctly at every zoom level and on every screen size.

The position is snapped to a shared grid of eight canvas units. The step is duplicated in `MOODBOARD_GRID_SIZE` (`@sampada/types`) and in `private.snap_to_moodboard_grid` (PostgreSQL) on purpose: the client snaps for a responsive drag, and the database snaps so the persisted layout is canonical no matter which client moved the card.

The drag path is its own RPC. `move_moodboard_card` writes only the position, the layer, and the version, so a drag never rewrites the content of a card, while still recording the `moodboard_card.updated` audit row.

Every card carries a `version` that starts at `1` and increments on every update, move, and image attachment. A move or an edit carries the `expected_version` the client loaded; the database rejects a stale value with `object_not_in_prerequisite_state` (`55000`), which the API maps to `409 CONFLICT`. The optimistic-concurrency check is the same SQLSTATE the expense-claim state machine uses, so the API needs no new error mapping.

Card images are stored in the private `moodboard-images` Supabase Storage bucket. The API accepts JPEG, PNG, or WebP files up to 5 MiB, stores only the internal object path in PostgreSQL, and returns a short-lived signed URL. It never returns a public object path.

### Channels, messages, and threads

A channel is a production-owned conversation space with a name, an optional description, and a channel type. The name is unique inside the production, compared without case and without surrounding whitespace, so two channels can never differ only by casing.

A message belongs to one channel of one production and carries the body, the author, and an optional parent message. A reply always references a **root** message of the same channel through the composite foreign key `(parent_message_id, channel_id)`, so a reply can never be attached across channels and a thread is exactly two levels deep: a root message and its replies. The API never accepts a caller-supplied author; the author is the authenticated user for a new message and the stored author for an edit or a delete.

The reply count of a root message is maintained by the database (`private.maintain_message_reply_count`), not by the application, so the thread badge cannot drift from the replies it counts. Deleting a root message cascades to its replies, and deleting a channel cascades to its messages.

The channel type decides who may post. A `GENERAL` channel accepts a post from every member that can read it. An `ANNOUNCEMENTS` channel is write-once for the members: a caller that does not hold `channels.manage` is refused. That rule is applied in one place, `private.assert_can_post_in_channel`, which every posting path calls.

The `channels` and the `messages` tables are members of the `supabase_realtime` publication, and the web client subscribes to the changes of the active production. The RLS select policies still apply to every subscriber, so a Realtime payload never carries a row the subscriber may not read.

### Notifications, unit alerts, and push delivery

A notification is a personal inbox row: it belongs to one recipient, references one production, and carries the kind (`MESSAGE` or `UNIT_ALERT`), the actor, the title, the body, and the read marker. The inbox is not a production-wide list. The select policy is `recipient_id = auth.uid()`, so a member sees only their own inbox, and the API answers `404 NOT_FOUND` for a notification of another member rather than disclosing that it exists.

A notification is raised **by the database**, not by the API. The trigger `private.deliver_message_notifications` runs after a message insert and writes one notification per other member of the production, and `private.create_unit_alert` writes one notification per other member for a broadcast. Both read the preferences of the recipient at that moment, so a member that turned a kind off is not notified at all, and the row never has to be filtered out later. The author of a message and the sender of an alert are never notified about their own action.

The preferences are stored per member and production (`notification_preferences`) with four independent switches: message notifications, unit-alert notifications, push notifications, and in-app notifications. A member without a stored row has the effective defaults (everything on), so the preference screen and the database agree even before the first write.

A unit alert is a production-wide broadcast: a title, a body, and a severity (`INFO`, `WARNING`, or `CRITICAL`). It requires the `alerts.manage` capability, which only an owner and a producer hold, and it is recorded in the audit trail as `unit_alert.created`.

A push token is a device credential. It is stored in `push_tokens`, owned by the member that registered it, and the API never returns the token: the responses carry only the platform, the device name, and a masked suffix (`••••` plus the last six characters). A device that signs in as another user hands the token over, so the token stays unique and follows the person who uses the device. Only the owner of a token may remove it.

The push delivery is the one server path that does **not** use a user-scoped client. The dispatcher needs the notification, the preference, and the token rows of the recipients, which the member policies deliberately hide, so it uses a server-only service-role client with the narrow table grants it needs (`SELECT`/`UPDATE` on `notifications`, `SELECT` on `notification_preferences`, `SELECT`/`DELETE` on `push_tokens`). The key never leaves the server.

The delivery itself is a real HTTP call to `https://exp.host/--/api/v2/push/send`. Every ticket Expo returns is counted: an accepted ticket marks the notification as pushed, and a ticket that reports `DeviceNotRegistered` removes the dead token instead of retrying it forever. A transport failure is raised as an error rather than reported as a success. When the server has no service-role key, the dispatch route answers `503 CONFIGURATION_ERROR` with an explicit message instead of pretending that the notifications were delivered.

The `notifications` table is a member of the `supabase_realtime` publication, so the web client receives a new inbox entry live. The select policy still applies to every subscriber, so a Realtime payload never carries a notification of another member.

## Audit and event retention

`audit_logs` and `production_events` retain history after production deletion by using nullable `production_id` foreign keys with `ON DELETE SET NULL`. The deleting operation is recorded before the cascade, so the historical record remains with a null production reference and the deleted entity ID in `entity_id`/payload.

Phase 2 writes audit/event actions for crew, task category, task, casting, casting photo, planning scene, and call-sheet create/update/delete operations. Call-sheet duplication writes `call_sheet.duplicated`.

Phase 3 writes audit/event actions for shot and take create/update/delete operations and for shot approval (`shot.approved`), all through the same private audit writer in the same transaction as the state change.

Phase 4 writes audit/event actions for cut list entry create/update/delete operations (`edit_entry.created`, `edit_entry.updated`, `edit_entry.deleted`) through the same private audit writer in the same transaction as the state change.

Phase 5A writes audit/event actions for budget and VFX estimate updates (`production_budget.updated`, `shot.vfx_estimate_updated`), department create/update/delete, and the whole expense-claim lifecycle (`expense_claim.created`, `.updated`, `.receipt_updated`, `.approved`, `.rejected`, `.reimbursed`, `.deleted`).

Phase 5B writes audit/event actions for moodboard create/update/delete (`moodboard.created`, `.updated`, `.deleted`) and for moodboard card create/update/move/image/delete (`moodboard_card.created`, `.updated`, `.image_updated`, `.deleted`), through the same private audit writer in the same transaction as the state change.

Phase 6A writes audit/event actions for channel create/update/delete (`channel.created`, `.updated`, `.deleted`) and for message create/edit/delete (`message.created`, `.updated`, `.deleted`), through the same private audit writer in the same transaction as the state change. A thread reply is recorded as a `message.created` action with the parent message ID in the payload.

Phase 6B writes an audit/event action for the unit-alert broadcast (`unit_alert.created`). The notification rows themselves are not audited: a message notification is a consequence of an already-audited message, and an inbox is personal data that is read and removed by its owner.

## Error model

All API errors use:

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action."
  }
}
```

Database errors are mapped to stable public codes. Unexpected exceptions become `INTERNAL_ERROR`; stack traces and provider credentials are not returned.

## OpenAPI and client generation

`docs/openapi.yaml` is the source contract. `openapi-typescript` generates `packages/api-client/src/generated/openapi.ts`. The hand-written resource methods in `packages/api-client/src/client.ts` use those generated schemas.

The contract and implementation must be changed together:

```bash
pnpm openapi:generate
pnpm typecheck
```

## Architectural decisions

1. **Next.js hosts the API.** The modules are separated so they can move to a dedicated service later.
2. **User-scoped Supabase clients, not service-role clients.** RLS stays active for every request.
3. **Shared packages export source.** Avoids a second package build/release pipeline.
4. **Capability mapping is centralized.** Role checks are not scattered through features.
5. **Invitation delivery is temporarily manual.** The API returns the token/URL because no email provider is configured.
6. **Phase 2 is API-first.** The backend and typed client are complete before visible management screens are added.
7. **Planning scenes stay separate from shooting records.** Scenes are planning metadata; `shots` reference a scene and own `takes`, and approval is recorded on the shot rather than the scene.
8. **The four-color design system is strict.** Shared tokens contain only black, graphite, grey, and white, with white used at varying opacity for hierarchy.
9. **The VFX sandbox is an estimate sandbox, not a ledger.** It projects persisted per-shot estimates against a cap; it never books, posts, or settles money. Departmental budgets track approved and reimbursed claims.
10. **Financial visibility and financial management are separate capabilities.** `budgets.read` sees the figures, `budgets.manage` changes them, `expenses.submit` files a claim, and `expenses.review` approves and reimburses. A crew member can file a claim without seeing the budget.
11. **Finance lives behind its own production-scoped routes.** The budget and expense screens are separate navigation entries so a role that can file a claim without reading budgets is still routed somewhere useful.
12. **A moodboard position is stored in canvas units, not pixels.** The layout is therefore resolution-independent and renders correctly at every zoom level.
13. **The grid step is duplicated on purpose.** `MOODBOARD_GRID_SIZE` in `@sampada/types` and `private.snap_to_moodboard_grid` in PostgreSQL must stay in sync; the client snaps for responsiveness and the database snaps for canonical storage.
14. **Dragging is a separate write path.** `move_moodboard_card` touches only the position, the layer, and the version, so a drag cannot rewrite the content of a card by accident.
15. **Optimistic concurrency reuses the existing conflict code.** A stale `expected_version` raises `object_not_in_prerequisite_state` (`55000`), which the API already maps to `409 CONFLICT`.
16. **A thread is exactly two levels deep.** A reply references a root message of the same channel through a composite foreign key, so a reply can never carry replies of its own and a reply can never cross channels.
17. **The reply count lives in the database.** `private.maintain_message_reply_count` owns the counter, so the application cannot report a thread size that differs from the stored replies.
18. **The message author is never taken from the request.** A new message is authored by the authenticated user, and an edit or a delete is authorized against the author stored in the row.
19. **The announcements rule is applied in one place.** Every posting path calls `private.assert_can_post_in_channel`, so the `GENERAL`/`ANNOUNCEMENTS` rule cannot drift between the root-post path and the reply path.
20. **Realtime is scoped to the communication tables.** The web client subscribes to the `channels`, the `messages`, and the `notifications` of the active production; the other published tables are still read on demand.
21. **A notification is raised by the database, not by the API.** The fan-out runs inside the transaction that writes the message or the alert, so a notification and its cause are committed together and the preferences are honoured at the moment the row is written.
22. **The inbox is personal, the unit alert is not.** The `notifications` select policy is `recipient_id = auth.uid()`; a member never sees another member's inbox, and a notification of another member is reported as `404 NOT_FOUND`.
23. **The push dispatcher is the only service-role path.** It needs the recipients' rows, so it uses a server-only service-role client with the narrow table grants it needs. Every other request keeps a user-scoped client and active RLS.
24. **A push token never leaves the server in full.** The API returns a masked suffix only, and the dispatcher removes a token that Expo reports as unregistered instead of retrying it forever.
25. **The push delivery reports what happened.** An accepted Expo ticket marks the notification as pushed, a rejected ticket is counted, a transport failure is an error, and a server without the push configuration answers `503 CONFIGURATION_ERROR` rather than a fake success.
