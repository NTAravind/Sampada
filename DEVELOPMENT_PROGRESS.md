# Development Progress

Last updated: 2026-12-11

## Current phase

**Phase 1 — Foundation: implemented and locally verified.**

Phase 2 has not started. No crew, casting, task, call-sheet, shooting, finance, moodboard, channel, or media module has been added.

## Completed modules

### Repository and tooling

- Converted the original Next.js scaffold to a pnpm 12 + Turborepo workspace.
- Added `apps/web`, `apps/mobile`, and shared `api-client`, `types`, `validators`, `config`, and `design-tokens` packages.
- Added root ESLint/TypeScript/Prettier configuration and removed the obsolete npm lockfile.
- Added shared source exports, Next `transpilePackages`, and Expo Metro workspace watching.
- Resolved workspace peer-dependency conflicts.

### Supabase foundation

- Added ordered SQL migrations for profiles, productions, memberships, invitations, audit logs, and production events.
- Added Auth profile triggers, timestamps, indexes, constraints, role/capability helpers, and RLS policies.
- Added audited transactional RPCs for production creation/update/deletion, member role/removal, invitation creation, and invitation acceptance.
- Revoked direct authenticated writes to state-changing tables and profiles.
- Added final-owner protection and cascade-safe deletion with retained audit/event history.
- Consolidated equivalent audit/event read policies to remove multiple-permissive-policy advisor warnings.
- Regenerated `apps/web/src/lib/supabase/database.types.ts`.

### Authentication and API

- Added functional web sign-up, sign-in, confirmation handling, and sign-out.
- Added server-side access-token verification using Supabase Auth.
- Added a user-scoped Supabase client so RLS remains active in API operations.
- Added consistent success/error envelopes, safe database-error mapping, request validation, and UUID/pagination parsing.
- Added sensitive-endpoint rate limiting.
- Added `/api/v1/health`, `/me`, production CRUD, member listing/role/removal, invitation creation, and invitation acceptance.
- Defined the OpenAPI 3.1 contract in `docs/openapi.yaml` and generated client types.

### Shared client and clients

- Added the shared typed API client with bearer authentication, timeout handling, response unwrapping, and typed errors.
- Added the web production list/create and member/role/invitation workspace.
- Added the Expo sign-in, secure session persistence, production picker, and selected-production shell.
- Confirmed web and mobile both instantiate `@sampada/api-client` and target the same API contract.

### Security and tests

- Added centralized TypeScript capability mapping and PostgreSQL mirror.
- Added pgTAP coverage for RLS isolation, direct-write denial, transactional operations, invitations, role checks, final-owner protection, and deletion/history retention.
- Added API unit tests for envelopes, validation, and rate limiting.
- Added shared validator, permission-mapping, and mobile production-query tests.
- Added a local API integration suite using real Supabase Auth users and the shared typed client.

### Documentation

- Added root `README.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `SECURITY.md`, `DEVELOPMENT.md`, `DEVELOPMENT_PROGRESS.md`, and `.env.example`.

## Verification record

Final local verification run on 2026-12-11:

| Check                                                        | Result                                                |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| `pnpm typecheck`                                             | Passed (6 workspace tasks)                            |
| `pnpm lint`                                                  | Passed (10 workspace tasks, zero warnings)            |
| `pnpm test`                                                  | Passed (5 test files, 23 tests total)                 |
| `pnpm test:integration`                                      | Passed (real local Auth + RLS integration suite)      |
| `pnpm build`                                                 | Passed (Next.js production build and Expo web export) |
| `pnpm format:check`                                          | Passed                                                |
| `pnpm peers check`                                           | Passed with no peer issues                            |
| `pnpm openapi:generate`                                      | Passed; generated OpenAPI types are current           |
| `pnpm db:types`                                              | Passed; generated database types are current          |
| `supabase db reset --local`                                  | Passed; all four migrations applied                   |
| `supabase test db supabase/tests/phase1_foundation.test.sql` | Passed (28 pgTAP tests)                               |
| `supabase db lint --local --schema public`                   | Passed; no schema errors                              |
| `supabase db advisors --local --type all`                    | Passed; no issues found                               |
| `supabase db diff --local --schema public`                   | Passed; no schema drift                               |
| `git diff --check`                                           | Passed                                                |

The API integration suite creates real local Auth users and verifies authentication, production CRUD, invitation acceptance and mismatch rejection, role enforcement, final-owner protection, member removal, production deletion, and cross-production denial. It now passes end to end.

## Pending work

### Phase 1 acceptance checklist

- [x] User can sign in.
- [x] User can create a production.
- [x] User can invite and add a member through the supported workflow.
- [x] Membership roles are enforced by the API.
- [x] Web and mobile retrieve the same production data through the shared API client.
- [x] Cross-production access is blocked by API, RLS, and database authorization.

### Phase 2 and later (not started)

- Phase 2: crew directory, pre-production tasks, casting, call sheets.
- Phase 3: scenes, shots, takes, camera clip logger, approval, Realtime updates.
- Phase 4: editor cut list, statuses, notes, CSV/EDL-compatible summaries.
- Phase 5: VFX/department budgets, expenses, receipts, moodboard canvas.
- Phase 6: channels, messages, threads, notifications, Expo push notifications.
- Phase 7: storage abstraction, R2, Supabase Storage assets, Google Drive, signed upload/download.
- Phase 8: production security/performance review, monitoring, backup/recovery, deployment.

## Known issues and limitations

1. **Invitation email is not implemented.** No email provider credentials or selected provider are configured. The authorized inviter receives the token and acceptance URL directly. This is intentionally documented, not presented as email delivery.
2. **Hosted Supabase is unconfigured.** Only the local project is linked/configured; hosted migrations and hosted Auth checks cannot be claimed.
3. **Rate limiting is process-local.** It is not suitable as a distributed production limiter without shared storage.
4. **No browser E2E runner is configured.** The current automated browser-facing coverage is API integration plus client/API unit tests; a Playwright suite is a later quality task.
5. **Mobile has no native-device test run in this environment.** Typecheck, lint, unit command, and Expo web export pass.
6. **No Phase 2 UI placeholders.** This avoids fake buttons but means the product remains intentionally limited to foundation workflows.

## Architectural decisions

- Next.js Route Handlers host the initial API.
- Every API database operation uses a caller-scoped Supabase client, preserving RLS and avoiding service-role credentials.
- Authorization uses explicit centralized capabilities mirrored in PostgreSQL.
- Audited state transitions use `security definer` implementations in `private` and `security invoker` public wrappers.
- Production creation atomically creates the owner membership, audit row, and event.
- Audit/event history survives production deletion.
- Shared packages export TypeScript source.
- `docs/openapi.yaml` is the contract source and generated client types are committed.
- The strict four-color design system contains only `#111111`, `#191919`, `#7F7F7F`, and `#FFFFFF`, with zero radius and Manrope.

## Required external credentials

| Integration                          | Status              | Requirement                                                                 |
| ------------------------------------ | ------------------- | --------------------------------------------------------------------------- |
| Hosted Supabase project              | Unconfigured        | Project URL, publishable key, project reference/access, approval to migrate |
| Transactional email provider         | Unconfigured        | Provider selection, account, sender/domain, API credentials                 |
| Cloudflare R2                        | Deferred to Phase 7 | Account ID, bucket, endpoint, access/secret keys                            |
| Google Drive OAuth                   | Deferred to Phase 7 | OAuth client ID/secret and redirect configuration                           |
| Production monitoring/error tracking | Deferred to Phase 8 | Vendor selection and project credentials                                    |

## Next implementation tasks

1. Keep all changes uncommitted unless the repository owner explicitly requests a commit.
2. When Phase 2 is authorized, begin with the Phase 2 production-management scope from the developer specification; do not broaden it into later phases.
