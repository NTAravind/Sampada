# SAMPADA PORTAL

SAMPADA PORTAL is an API-first, production-isolated workspace for cinema production teams. The repository contains the implemented **Phase 1: Foundation** and **Phase 2: Production Management** backend described in `docs/SAMPADA_PORTAL_DEVELOPER_SPEC.md`.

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

### Phase 2 — Production management backend

The database, API, service/repository layer, and shared typed client implement:

- a production-scoped crew directory, linked self profile, and availability updates;
- task categories, tasks, assignees, and ordered task steps;
- casting profiles with private Supabase Storage photos and short-lived signed URLs;
- planning-only scenes used to build call sheets;
- call sheets with nested scene, crew, and cast assignments, atomic replacement, and duplication;
- assigned-scope reads for `CREW_MEMBER` users;
- RLS, transactional `security definer` RPCs behind public `security invoker` wrappers, and Phase 2 audit/event writes.

Phase 2 does **not** add Phase 3 shooting entities. There are no shots, takes, camera clip records, shot approvals, or Realtime production workflows yet.

## Current client status

| Layer | Status |
| --- | --- |
| Database schema, RLS, RPCs, and audit trail | Phase 2 implemented and locally verified |
| `/api/v1` production-management endpoints | Phase 2 implemented and locally verified |
| Shared `@sampada/api-client` methods | Phase 2 implemented and typechecked |
| Visible web screens | Phase 1 production/member workflows only; no Phase 2 management screens |
| Visible mobile screens | Phase 1 sign-in/production selection only; no Phase 2 management screens |
| Hosted Supabase/Auth | Not configured or verified |
| Browser E2E and native-device runs | Not run |

The API and shared client are the supported Phase 2 integration surfaces. The absence of Phase 2 screens is a client/UI limitation, not an absent backend module.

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
  migrations/ Ordered Phase 1 and Phase 2 SQL migrations
  tests/      pgTAP RLS, authorization, and isolation tests
docs/
  openapi.yaml
  SAMPADA_PORTAL_DEVELOPER_SPEC.md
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

The local integration suite creates real Auth users and invokes the route handlers through the shared typed client. It covers Phase 1 identity/membership flows and Phase 2 production isolation, CRUD, private photo storage, call-sheet replacement/duplication, and assigned-scope behavior. It requires the local Supabase URL and publishable key in `apps/web/.env.local` or the process environment.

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

## Design system

The shared tokens use Manrope, square geometry, and the four-color palette:

- `#111111` black
- `#191919` graphite
- `#7F7F7F` grey
- `#FFFFFF` white

## Documentation

- `ARCHITECTURE.md` — system boundaries, request flow, and architectural decisions
- `API.md` — API conventions and Phase 1/Phase 2 endpoints
- `DATABASE.md` — schema, RLS, RPCs, audit history, and storage
- `SECURITY.md` — trust boundaries and security controls
- `DEVELOPMENT.md` — setup and day-to-day workflows
- `DEVELOPMENT_PROGRESS.md` — implemented, tested, and blocked work
- `docs/openapi.yaml` — source OpenAPI contract

## Current deployment limitations

Only the local Supabase project is configured. Hosted migrations, hosted Auth verification, transactional invitation email, browser E2E, and native-device verification have not been run. Cloudflare R2 and Google Drive integrations remain deferred; the implemented casting-photo flow uses a private Supabase Storage bucket.
