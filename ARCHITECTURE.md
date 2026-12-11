# Architecture

## Scope

This document describes the implemented Phase 1 foundation and Phase 2 production-management backend:

- Phase 1 owns identity, productions, memberships, invitations, audit history, and the shared API foundation.
- Phase 2 adds crew, task categories/tasks, casting with private photos, planning-only scenes, and call sheets.
- The visible web and mobile applications still expose only Phase 1 workflows. The Phase 2 API, database, services, repositories, and typed client are implemented, but Phase 2 management screens are not.
- Phase 3 shooting entities are outside the current scope. The `scenes` tables are planning metadata used by call sheets; they do not introduce shots, takes, camera clip records, shot approval, or Realtime workflows.

## Principles

1. **API first.** Web and mobile use the same versioned `/api/v1` contract.
2. **Server-authoritative authorization.** The API verifies the caller and resolves membership and capabilities from PostgreSQL.
3. **Production isolation.** Every production-owned query and mutation is scoped to one production.
4. **Database-enforced boundaries.** RLS protects direct Data API access in addition to service checks.
5. **One shared client.** Request construction, response unwrapping, timeouts, and typed errors live in `packages/api-client`.
6. **Audited transitions.** Production, membership, and Phase 2 mutations write audit and event records in the same database transaction as the state change.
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

The web application currently has production/member/invitation screens but no Phase 2 crew, task, casting, scene, or call-sheet screens.

### `apps/mobile`

- Expo Router screens.
- Supabase Auth with Expo SecureStore persistence.
- TanStack Query for API state.
- The same `@sampada/api-client` package used by web.

The mobile application currently has sign-in and production-selection workflows only. It does not yet call the Phase 2 client methods.

### Shared packages

- `@sampada/types`: DTOs, roles, statuses, and the centralized role-to-capability map.
- `@sampada/validators`: Zod schemas shared by clients and API request parsing.
- `@sampada/api-client`: typed client generated from the OpenAPI contract, with handwritten Phase 1 and Phase 2 resource methods.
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

| Role | Phase 2 authority relevant to implemented modules |
| --- | --- |
| `OWNER` | All declared capabilities, including all Phase 1 and Phase 2 management capabilities |
| `PRODUCER` | All declared capabilities except production deletion |
| `DIRECTOR` | Broad crew/casting/task/scene/schedule reads; manage casting, tasks, scenes, and schedules |
| `FIRST_ASSISTANT_DIRECTOR` | Manage crew and availability; broad task, scene, and schedule management; read casting |
| `EDITOR` | Broad crew, casting, task, scene, and schedule reads; no Phase 2 management writes |
| `DOP`, `CAMERA`, `DIT` | Broad crew, task, scene, and schedule reads |
| `LINE_PRODUCER` | Broad crew, task, scene, and schedule reads; no Phase 2 management writes |
| `CREW_MEMBER` | Read own linked crew profile; read assigned tasks/categories and assigned call sheets; update own availability |

The complete capability map is in `packages/types/src/index.ts` and is mirrored by PostgreSQL helper `private.role_has_capability`. UI capability checks are only presentation aids; API services and database functions are authoritative.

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

- `productions`, `production_members`, `invitations`, and all Phase 2 tables carry `production_id`.
- Phase 2 child foreign keys include `(id, production_id)` composite keys, preventing links to resources in another production.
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

Phase 2 uses this split for crew, task category, task, casting, casting photo metadata, planning scene, and call-sheet mutations, including call-sheet duplication. The private implementations use a fixed empty `search_path` and qualified object names.

## Phase 2 domain boundaries

### Crew

Crew records are production-owned directory entries and may optionally link to a production membership. The availability endpoint is deliberately narrower than general crew management: a `CREW_MEMBER` may update only the crew record linked to their own membership.

### Tasks

A task belongs to one production-owned category and may have ordered steps and multiple crew assignees. Assignee and step arrays are replacement lists when supplied on create or update. The database rejects assignees from another production.

### Casting and photos

Casting profiles contain contact, audition, language, role, and status data. Photos are stored in the private `casting-photos` Supabase Storage bucket. The API accepts JPEG, PNG, or WebP files up to 5 MB, stores only the internal object path in PostgreSQL, and returns a short-lived signed URL. It never returns a public object path.

### Planning scenes

The `scenes` table is a planning catalog: scene number, slugline, location, script notes, and sort order. It supports call-sheet scene references but is not a Phase 3 shooting model. There are no `shots` or `takes` tables.

### Call sheets

A call sheet owns three child lists:

- ordered scene rows with scheduling, requirement, and completion data;
- crew assignments with call, preparation, on-set, and confirmation times;
- cast assignments with the same timing/confirmation shape.

When `scenes`, `crew`, or `cast` is supplied to create or update, that array is the complete replacement list for that child type. When omitted from an update, the existing list is retained. All replacement and duplication work occurs in one database transaction.

Duplication copies the source sheet's fields and all nested scene, crew, and cast assignments. The request may override `dayLabel` and `shootingDate`; omitted values preserve the source date, while an omitted label receives a generated unique copy label.

## Audit and event retention

`audit_logs` and `production_events` retain history after production deletion by using nullable `production_id` foreign keys with `ON DELETE SET NULL`. The deleting operation is recorded before the cascade, so the historical record remains with a null production reference and the deleted entity ID in `entity_id`/payload.

Phase 2 writes audit/event actions for crew, task category, task, casting, casting photo, planning scene, and call-sheet create/update/delete operations. Call-sheet duplication writes `call_sheet.duplicated`.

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
7. **Planning scenes are not shooting records.** The Phase 3 boundary remains explicit.
8. **The four-color design system is strict.** Shared tokens contain only black, graphite, grey, and white, with white used at varying opacity for hierarchy.
