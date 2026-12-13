# Security

## Security objectives

The implemented Phase 1 and Phase 2 backend protects:

- authenticated identity;
- production membership and role boundaries;
- invitation acceptance;
- production/member state transitions;
- crew, task, casting, planning-scene, and call-sheet state transitions;
- broad versus assigned production data scope;
- private casting-photo storage;
- audit and production-event history;
- error responses and environment configuration.

The visible web and mobile clients currently expose only Phase 1 workflows. The Phase 2 API, database, and shared client are implemented and locally tested; no browser or native-device Phase 2 flow is claimed.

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

No service-role key is used by the Phase 1 or Phase 2 API.

## Authorization layers

Authorization is intentionally redundant:

1. **Service authorization** checks the caller's membership role and required capability.
2. **RLS** restricts rows visible through the user-scoped Supabase client.
3. **Database RPC authorization** resolves `auth.uid()` again and performs the mutation transactionally.
4. **Database constraints** protect production ownership, child references, uniqueness, and referential integrity.

Hiding a web/mobile control is not considered an authorization control. Missing UI does not remove the server/database boundary.

## Production isolation

- RLS policies scope production-owned rows to the caller's memberships and capabilities.
- Every Phase 2, Phase 3, and Phase 4 table and child row carries `production_id`.
- Composite `(id, production_id)` foreign keys prevent task assignees, call-sheet participants, scene references, shots, takes, and cut list entries from crossing production boundaries.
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

Shooting writes are separate capabilities: `shooting.manage` creates, updates, and deletes shots and takes, while `shots.approve` alone approves a shot against a take. `OWNER`, `PRODUCER`, `DIRECTOR`, and `FIRST_ASSISTANT_DIRECTOR` hold `shots.approve`; `DOP`, `CAMERA`, and `DIT` hold `shooting.manage` but not approval.

Cut list writes are separate capabilities too: `edit.manage` creates, updates, and deletes cut list entries. `OWNER`, `PRODUCER`, `DIRECTOR`, and `EDITOR` hold `edit.manage`; `FIRST_ASSISTANT_DIRECTOR` and `DIT` hold `edit.read` only.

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

## Auditability

Audited operations include:

- production creation, update, and deletion;
- invitation creation and acceptance;
- member role updates and removal;
- crew create/update/availability/delete;
- task category and task create/update/delete;
- casting profile and photo metadata create/update/delete;
- planning-scene create/update/delete;
- call-sheet create/update/duplicate/delete.

The actor is derived from `auth.uid()`. Audit/event rows are not directly writable by the authenticated role and survive production deletion.

## Input validation

- Zod validates JSON bodies and pagination at the API boundary.
- UUID path parameters are validated before database calls.
- PostgreSQL RPC implementations repeat critical validation and normalize email/slug/name inputs.
- OpenAPI describes request and response shapes.
- Unknown payload properties are rejected by the shared schemas.
- Task/call-sheet child IDs are uniqueness-checked before the transaction and production-checked inside it.
- Multipart photo input must contain a `File` in the `file` field with an allowed MIME type and valid size.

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
- `SUPABASE_SERVICE_ROLE_KEY`, R2 secrets, and Google OAuth secrets are server-only and unused by the implemented API.
- Shared/mobile/web API clients contain no privileged credentials.

## Database privileges

- RLS is enabled on all public application tables.
- Direct writes to production, membership, invitation, Phase 2 domain, Phase 3 shooting, Phase 4 cut list, audit, and event tables are revoked.
- Profile updates are column-restricted.
- Public RPCs are executable only by `authenticated`.
- `private` implementations use `security definer`, fixed `search_path = ''`, qualified object names, and repeat authorization checks.
- The public Phase 2, Phase 3, and Phase 4 wrappers remain `security invoker` and intentionally expose no elevated table privileges themselves.

## Current limitations

1. **Invitation delivery:** no email provider is configured; delivery is manual.
2. **Rate limiting:** process-local, not distributed.
3. **Hosted security verification:** the local Supabase environment is fully verified; the hosted project was exercised over HTTP for the Phase 1-4 flows, but the hosted dashboard settings (leaked-password protection, advisor findings) are still open owner actions.
4. **Browser/native verification:** the Playwright suite covers sign-up, production creation, crew and task creation, the shooting workflow, and the editorial cut list against the local stack; casting upload, call sheets, invitations, and native-device behavior were not exercised.
5. **Account recovery/email templates:** Supabase defaults are used; product-specific templates are not implemented.
6. **Security monitoring:** production alerting, WAF rules, and centralized log retention are deployment concerns not yet configured.
7. **External media providers:** Cloudflare R2 and Google Drive are deferred. Only private Supabase Storage casting photos are implemented.
8. **Realtime:** `shots`, `takes`, and `edit_entries` are in the `supabase_realtime` publication, but no client subscribes yet, so realtime authorization behavior is not exercised by any application code.

## Verification

Run:

```bash
pnpm db:test
pnpm test:integration
pnpm typecheck
pnpm lint
pnpm test
```

The database suite independently tests RLS, SQL authorization, assigned scope, production isolation, storage policies, transactional Phase 2 operations, Phase 3 shooting authorization (capability gates, approval idempotency, cross-production shot/take references, cleanup order), and Phase 4 cut list authorization (capability gates, duplicate-shot conflicts, take/shot mismatch rejection, cleanup order). The API suite independently tests token authentication, service authorization, Phase 1 workflows, Phase 2 CRUD, private photo responses, call-sheet replacement/duplication, assigned-scope behavior, Phase 3 shot/take CRUD, approval capability checks, production isolation, and Phase 4 cut list CRUD, summary exports, capability checks, and production isolation.

The local run does not constitute native-device verification. The hosted project was exercised over HTTP (hosted Auth sign-in, a hosted PostgREST RPC call, and the `/api/v1` production, scene, shot, take, approval, and cut list routes) with the verification records deleted afterwards, and the browser suite runs the real sign-up, production, crew, task, shooting, and cut list flows against the local stack.
