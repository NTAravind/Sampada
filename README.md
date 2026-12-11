# SAMPADA PORTAL

SAMPADA PORTAL is an API-first, production-isolated workspace for cinema production teams. This repository currently contains **Phase 1: Foundation** from `docs/SAMPADA_PORTAL_DEVELOPER_SPEC.md`.

Phase 1 provides:

- a pnpm + Turborepo monorepo;
- a Next.js web application and initial `/api/v1` backend;
- an Expo Router mobile shell;
- Supabase Auth, PostgreSQL, RLS, and transactional membership operations;
- production workspaces, roles, capabilities, invitations, and audit history;
- one typed API client shared by web and mobile;
- an OpenAPI 3.1 contract and generated client types;
- unit, database, and local API integration tests.

No Phase 2 production-management modules are implemented yet.

## Requirements

- Node.js `>=22.12.0`
- pnpm `12.23.0`
- Docker Desktop (for local Supabase)
- Supabase CLI (the local verification used CLI `2.111.0`)

## Repository layout

```text
apps/
  web/       Next.js web app and Phase 1 API route handlers
  mobile/    Expo Router application
packages/
  api-client/ Shared typed REST client
  types/      Shared DTOs, roles, and capability mapping
  validators/ Shared Zod request schemas
  config/     Shared TypeScript configuration
  design-tokens/ Shared monochrome design tokens
supabase/
  migrations/ Phase 1 SQL migrations
  tests/      pgTAP RLS and authorization tests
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

# Regenerate checked-in derived files
pnpm openapi:generate
pnpm db:types
```

The integration suite creates real local Auth users and verifies authentication, production CRUD, invitation acceptance, role enforcement, member removal, and cross-production denial. It requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `apps/web/.env.local` (or the process environment).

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

Phase 1 has no email provider. The authorized inviter receives the invitation token and acceptance URL directly from the API and must deliver them out of band. The token is stored only as a SHA-256 hash in PostgreSQL. This is documented as temporary delivery behavior, not a completed email integration.

## Design system

The shared tokens use Manrope, square geometry, and the four-color palette:

- `#111111` black
- `#191919` graphite
- `#7F7F7F` grey
- `#FFFFFF` white

## Documentation

- `ARCHITECTURE.md` — system boundaries, request flow, and architectural decisions
- `API.md` — API conventions and Phase 1 endpoints
- `DATABASE.md` — schema, RLS, RPCs, and data retention
- `SECURITY.md` — trust boundaries and security controls
- `DEVELOPMENT.md` — setup and day-to-day workflows
- `DEVELOPMENT_PROGRESS.md` — verified progress, limitations, and next tasks
- `docs/openapi.yaml` — source OpenAPI contract

## Current deployment limitation

Only the local Supabase project is configured. Hosted migrations, hosted Auth verification, transactional invitation email, and production media providers remain unconfigured because no external credentials were supplied.
# Sampada
