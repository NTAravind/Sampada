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

`db:reset` recreates the local database, applies every migration, applies `supabase/seed.sql`, and restarts local containers.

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
| `pnpm peers check`      | Check workspace dependency peer compatibility    |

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
- API rate limiting.

### Database tests

The local Supabase instance must be running:

```bash
pnpm db:test
```

The pgTAP suite runs in a transaction and rolls back its fixtures. It tests RLS and SQL authorization independently from the API.

### API integration tests

The local Supabase instance must be running and the web app environment must contain the local Supabase URL and publishable key:

```bash
pnpm test:integration
```

The suite invokes the real route handlers through the shared typed client. It creates real local Auth users and verifies:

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

The suite cleans up created productions. Local Auth users created by the test remain in the local Auth schema; `db:reset` removes them.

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

## Mobile development

```bash
pnpm --filter @sampada/mobile typecheck
pnpm --filter @sampada/mobile lint
pnpm --filter @sampada/mobile test
pnpm --filter @sampada/mobile build
```

The mobile app uses the same API base URL and Supabase publishable key as web. Its persisted Supabase session is stored in Expo SecureStore, not AsyncStorage.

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

### Next.js cache-component build errors

Read the installed Next.js documentation under `node_modules/next/dist/docs/`. Dynamic pages that consume request data may use `export const instant = false`; client navigation components that use runtime pathname data must be inside a Suspense boundary.
