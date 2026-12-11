# Security

## Security objectives

Phase 1 protects:

- authenticated identity;
- production membership and role boundaries;
- invitation acceptance;
- production/member state transitions;
- audit history;
- error responses and environment configuration.

## Trust boundaries

Client input is untrusted. The server trusts only:

1. a Supabase access token verified through Supabase Auth;
2. the user identity resolved from that token;
3. membership and role data read through a user-scoped Supabase client;
4. database constraints and audited RPC results.

Client-provided user IDs, roles, owner status, or capability claims are never accepted as authorization evidence.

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

No service-role key is used by the Phase 1 API.

## Authorization layers

Authorization is intentionally redundant:

1. **Service authorization** checks the caller's membership role and required capability.
2. **RLS** restricts rows visible through the user-scoped Supabase client.
3. **Database RPC authorization** resolves `auth.uid()` again and performs the mutation transactionally.
4. **Database constraints** protect final-owner invariants and referential integrity.

Hiding a web/mobile control is not considered an authorization control.

## Production isolation

- RLS policies scope production-owned rows to the caller's memberships.
- The API does not accept a role as proof of membership.
- A production that is inaccessible to the caller returns `404`, not `403`, to avoid disclosing its existence.
- The API integration suite creates independent users and productions and verifies denial in both directions.

## Invitation security

- Tokens contain 32 cryptographically random bytes and are encoded with base64url.
- PostgreSQL stores only a SHA-256 token hash.
- Tokens expire after seven days by default.
- A pending invitation is unique per production/email.
- Only the intended, authenticated email may accept a token.
- Acceptance is transactional and single-use.
- The raw token/acceptance URL is returned only to the authorized inviter because no email provider is configured.

The delivery payload must be handled as a secret. Adding an email provider requires one-time token delivery, provider failure handling, and retention of the existing hash-only storage model.

## Auditability

Audited operations include:

- production creation, update, and deletion;
- invitation creation and acceptance;
- member role updates and removal.

The actor is derived from `auth.uid()`. Audit/event rows are not directly writable by the authenticated role and survive production deletion.

## Input validation

- Zod validates JSON bodies and pagination at the API boundary.
- UUID path parameters are validated before database calls.
- PostgreSQL RPC implementations repeat critical validation and normalize email/slug/name inputs.
- OpenAPI describes request and response shapes.
- Unknown payload properties are rejected by the shared schemas.

## Rate limiting

Sensitive operations are limited per authenticated user:

- production creation: 10/minute;
- invitation creation: 20/minute;
- invitation acceptance: 30/minute.

The current implementation is process-local and resets when the process restarts. A production, multi-instance deployment must move buckets to shared infrastructure. The API does not currently claim distributed rate-limit protection.

## Error handling and logging

- Public errors use stable codes and safe messages.
- Unexpected exceptions return a generic `INTERNAL_ERROR` response.
- Stack traces, SQL details, tokens, and provider credentials are not returned to clients.
- Server logs may contain diagnostic errors but must never include secrets.

## Environment and secrets

- `.env*` files are ignored by Git; only `.env.example` is tracked.
- `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values are public by design and must contain publishable/anonymous credentials only.
- `SUPABASE_SERVICE_ROLE_KEY`, R2 secrets, and Google OAuth secrets are server-only and unused in Phase 1.
- Shared/mobile/web API clients contain no privileged credentials.

## Database privileges

- RLS is enabled on all Phase 1 tables.
- Direct writes to production, membership, invitation, audit, and event tables are revoked.
- Profile updates are column-restricted.
- Public RPCs are executable only by `authenticated`.
- `private` implementations use `security definer`, fixed `search_path = ''`, qualified object names, and repeat authorization checks.

## Current Phase 1 limitations

1. **Invitation delivery:** no email provider is configured; delivery is manual.
2. **Rate limiting:** process-local, not distributed.
3. **Hosted security verification:** only the local Supabase environment has been verified.
4. **Account recovery/email templates:** Supabase defaults are used; product-specific templates are not implemented.
5. **Security monitoring:** production alerting, WAF rules, and centralized log retention are deployment concerns not yet configured.
6. **Media security:** private storage, signed uploads/downloads, R2, and Drive are later phases; no media integration is claimed here.

## Verification

Run:

```bash
pnpm db:test
pnpm test:integration
pnpm typecheck
pnpm lint
pnpm test
```

The database suite independently tests RLS and SQL authorization. The API suite independently tests token authentication, service authorization, invitation flow, role enforcement, and production isolation.
