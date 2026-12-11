# Architecture

## Scope

This document describes the Phase 1 foundation. Domain modules in Phase 2 and later are deliberately absent.

## Principles

1. **API first.** Web and mobile use the same versioned `/api/v1` contract.
2. **Server-authoritative authorization.** The API verifies the caller and resolves membership and capabilities from PostgreSQL.
3. **Production isolation.** Every production-owned query is scoped to a production membership.
4. **Database-enforced boundaries.** RLS protects direct Data API access in addition to service checks.
5. **One shared client.** Request construction, response unwrapping, timeouts, and typed errors live in `packages/api-client`.
6. **Audited transitions.** Production and membership mutations occur in audited database transactions.
7. **Small reversible Phase 1 choices.** Missing external services are explicitly marked unconfigured rather than replaced with fake behavior.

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
- Initial backend API under `src/app/api/v1`.
- Server modules under `src/modules/*/server`.
- Server-only clients and generated database types.
- Supabase SSR session refresh and protected-route redirects in `src/proxy.ts`.

### `apps/mobile`

- Expo Router screens.
- Supabase Auth with Expo SecureStore persistence.
- TanStack Query for API state.
- The same `@sampada/api-client` package used by web.

### Shared packages

- `@sampada/types`: DTOs, roles, statuses, and the centralized role-to-capability map.
- `@sampada/validators`: Zod schemas shared by clients and API request parsing.
- `@sampada/api-client`: typed client generated from the OpenAPI contract.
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

- **Route handlers** own HTTP semantics and response envelopes.
- **Services** own workflow and capability decisions.
- **Repositories** own Supabase query/RPC details and row-to-domain conversion.
- **Database functions** enforce final transaction and ownership constraints.

Route handlers do not accept a caller-provided user ID, role, or membership as authority. The authenticated user comes from the verified token.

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

| Role                       | Phase 1 authority                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `OWNER`                    | All declared capabilities, including production deletion and owner assignment         |
| `PRODUCER`                 | All declared capabilities except production deletion                                  |
| `DIRECTOR`                 | Read production/members/channels, casting, tasks, shooting, shot approval, moodboards |
| `FIRST_ASSISTANT_DIRECTOR` | Read production/members/channels/crew, tasks, schedules, shooting                     |
| `EDITOR`                   | Read production/members/channels/shooting and manage edit records                     |
| `DOP`, `CAMERA`, `DIT`     | Read production/members/channels/crew/schedules and manage shooting                   |
| `LINE_PRODUCER`            | Read production/members/channels, budgets, expense review                             |
| `CREW_MEMBER`              | Read production/members/channels/schedules and submit expenses                        |

The TypeScript map in `packages/types/src/index.ts` and PostgreSQL helper `private.role_has_capability` mirror each other. UI capability checks are only presentation aids; API services and database functions are authoritative.

## Production isolation

- `productions`, `production_members`, and `invitations` are scoped to a production.
- RLS policies use membership and capability helpers, not client-supplied roles.
- Missing or inaccessible production resources return `404` to avoid disclosing another production's existence.
- The API integration suite verifies isolation in both directions with two independent users and two productions.

## Transactional operations

Direct authenticated writes to productions, members, invitations, audit logs, and events are revoked. Public RPC wrappers are exposed to the `authenticated` role and delegate to `security definer` implementations in the `private` schema. The private implementations:

- validate input again at the database boundary;
- resolve the actor from `auth.uid()`;
- check capabilities;
- enforce final-owner protection;
- update state and write audit/event records in one transaction.

Production creation is atomic: the production, owner membership, audit row, and production event are committed together.

## Audit and event retention

`audit_logs` and `production_events` retain history after production deletion by using nullable `production_id` foreign keys with `ON DELETE SET NULL`. The deleting operation is recorded before the cascade, so the historical record remains with a null production reference and the deleted entity ID in `entity_id`/payload.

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

1. **Next.js hosts the initial API.** The modules are separated so they can move to a dedicated service later.
2. **User-scoped Supabase clients, not service-role clients.** RLS stays active for every request.
3. **Shared packages export source.** Avoids a second package build/release pipeline in the foundation.
4. **Capability mapping is centralized.** Role checks are not scattered through features.
5. **Invitation delivery is temporarily manual.** The API returns the token/URL because no email provider is configured.
6. **Phase 1 has no domain placeholders.** Crew, casting, tasks, call sheets, scenes, shots, finance, moodboards, and channels are not represented as fake UI.
7. **The four-color design system is strict.** Shared tokens contain only black, graphite, grey, and white, with white used at varying opacity for hierarchy.
