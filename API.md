# API

The Phase 1 API is implemented by Next.js Route Handlers under `apps/web/src/app/api/v1`. Its source contract is `docs/openapi.yaml`.

Base path:

```text
/api/v1
```

## Authentication

Except for `GET /health`, every endpoint requires:

```http
Authorization: Bearer <supabase-access-token>
```

The API verifies the token server-side with Supabase Auth. A missing, invalid, or expired token returns `401 UNAUTHENTICATED`.

Clients must not send a user ID, role, or membership as an authority. The API resolves the user from the verified token.

## Envelopes

Success:

```json
{
  "success": true,
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action."
  }
}
```

Stable error codes:

- `UNAUTHENTICATED`
- `FORBIDDEN`
- `NOT_FOUND`
- `VALIDATION_ERROR`
- `CONFLICT`
- `RATE_LIMITED`
- `CONFIGURATION_ERROR`
- `INTERNAL_ERROR`

Validation errors may include a safe `details` object. Unexpected exceptions never expose stack traces or provider credentials.

## Phase 1 endpoints

| Method   | Path                                           | Required authority           | Purpose                                       |
| -------- | ---------------------------------------------- | ---------------------------- | --------------------------------------------- |
| `GET`    | `/health`                                      | Public                       | API availability/version                      |
| `GET`    | `/me`                                          | Authenticated user           | Profile and production memberships            |
| `GET`    | `/productions`                                 | Authenticated user           | Paginated productions visible to the caller   |
| `POST`   | `/productions`                                 | Authenticated user           | Create production and atomic owner membership |
| `GET`    | `/productions/:productionId`                   | `production.read`            | Read one production                           |
| `PATCH`  | `/productions/:productionId`                   | `production.update`          | Update production settings                    |
| `DELETE` | `/productions/:productionId`                   | `production.delete`          | Delete production and retain audit history    |
| `GET`    | `/productions/:productionId/members`           | `members.read`               | Paginated production members                  |
| `PATCH`  | `/productions/:productionId/members/:memberId` | `members.manage`             | Change a member role                          |
| `DELETE` | `/productions/:productionId/members/:memberId` | `members.manage`             | Remove a member                               |
| `POST`   | `/productions/:productionId/invitations`       | `invitations.manage`         | Create an invitation                          |
| `POST`   | `/invitations/accept`                          | Authenticated matching email | Accept an invitation                          |

`OWNER` and `PRODUCER` can manage members and invitations. Only `OWNER` can delete a production or assign/remove an owner role.

## Pagination

List endpoints accept:

- `page`: integer, minimum `1`, default `1`
- `pageSize`: integer, range `1..100`, default `25`

Response:

```json
{
  "items": [],
  "pageInfo": {
    "page": 1,
    "pageSize": 25,
    "total": 0,
    "totalPages": 0
  }
}
```

## Production operations

### Create

```http
POST /api/v1/productions
Content-Type: application/json

{
  "name": "The Last Light",
  "slug": "the-last-light",
  "logline": "A family separates at night."
}
```

Only `name` is required. When `slug` is omitted, the API derives one from the name. The caller becomes `OWNER` in the same transaction.

### Update

At least one field is required:

```json
{
  "name": "The Last Light — Revised",
  "slug": "the-last-light-revised",
  "logline": null,
  "status": "ARCHIVED"
}
```

A null `logline` explicitly clears it. Omitted fields remain unchanged.

### Delete

Deletion requires `production.delete`. It cascades to memberships and invitations while retaining audit/event history with a null production reference.

## Member operations

Change a role:

```http
PATCH /api/v1/productions/{productionId}/members/{memberId}
Content-Type: application/json

{
  "role": "EDITOR"
}
```

The API rejects attempts to remove or demote the final owner. A production must always retain at least one owner.

## Invitations

Create an invitation:

```http
POST /api/v1/productions/{productionId}/invitations
Content-Type: application/json

{
  "email": "director@example.com",
  "role": "DIRECTOR"
}
```

The response includes:

- `token`: a cryptographically random, single-use token;
- `acceptUrl`: `/accept-invite?token=...` using `NEXT_PUBLIC_APP_URL`.

Only a SHA-256 hash is persisted. The token is returned to the authorized inviter because no transactional email provider is configured. It must be delivered out of band and treated as sensitive.

Accept an invitation:

```http
POST /api/v1/invitations/accept
Content-Type: application/json

{
  "token": "..."
}
```

Acceptance requires a valid, unexpired, pending token and an authenticated user whose verified email matches the invitation. Acceptance creates the production membership with the invited role, marks the invitation accepted, and writes audit/event history atomically.

## Rate limiting

Sensitive Phase 1 endpoints use a process-local limiter:

| Operation         | Limit                  |
| ----------------- | ---------------------- |
| Create production | 10 per user per minute |
| Create invitation | 20 per user per minute |
| Accept invitation | 30 per user per minute |

A limited request returns `429 RATE_LIMITED` with `retryAfterSeconds` in `details`. The limiter is intentionally local in Phase 1; a multi-instance deployment requires a shared store.

## Isolation behavior

A caller who is not a member of a production receives `404 NOT_FOUND` for that production, its members, or its member records. This prevents both data disclosure and a membership oracle. Capability failures for an accessible production return `403 FORBIDDEN`.

## Shared client

Web and mobile instantiate `@sampada/api-client`:

```ts
const api = createSampadaClient({
  baseUrl: `${apiUrl}/api/v1`,
  getAccessToken: async () => session?.access_token ?? null,
});
```

The client:

- adds the bearer token;
- serializes JSON;
- applies a configurable timeout (default 15 seconds);
- unwraps successful envelopes;
- throws `SampadaApiError` with code, status, message, and optional details.

## Contract workflow

When changing an endpoint:

1. update `docs/openapi.yaml`;
2. run `pnpm openapi:generate`;
3. update the client and server implementation;
4. update unit/integration tests;
5. run typecheck, lint, tests, and builds.
