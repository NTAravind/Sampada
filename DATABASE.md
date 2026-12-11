# Database

Phase 1 uses Supabase PostgreSQL. Schema changes are managed through ordered SQL migrations in `supabase/migrations`.

## Tables

### `profiles`

One profile per Auth user.

| Column                     | Notes                                                         |
| -------------------------- | ------------------------------------------------------------- |
| `id`                       | UUID primary key, references `auth.users` with cascade delete |
| `email`                    | Unique, lowercase email                                       |
| `display_name`             | Required, 2-80 characters                                     |
| `avatar_url`               | Nullable                                                      |
| `created_at`, `updated_at` | Timestamps                                                    |

The `on_auth_user_created` trigger creates a profile. The `on_auth_user_email_changed` trigger keeps the profile email synchronized.

### `productions`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `name`                     | Required, 2-120 characters                 |
| `slug`                     | Unique lowercase kebab-case identifier     |
| `logline`                  | Nullable, maximum 500 characters           |
| `status`                   | `ACTIVE` or `ARCHIVED`                     |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

### `production_members`

Associates a user with one production role.

| Column                                  | Notes                                      |
| --------------------------------------- | ------------------------------------------ |
| `id`                                    | UUID primary key                           |
| `production_id`                         | References `productions`, cascade delete   |
| `user_id`                               | References `auth.users`, delete restricted |
| `role`                                  | `production_role` enum                     |
| `joined_at`, `created_at`, `updated_at` | Timestamps                                 |
| `created_by`                            | References `auth.users`, delete restricted |

`(production_id, user_id)` is unique.

### `invitations`

| Column                                                   | Notes                                          |
| -------------------------------------------------------- | ---------------------------------------------- |
| `id`                                                     | UUID primary key                               |
| `production_id`                                          | References `productions`, cascade delete       |
| `email`                                                  | Lowercase invited email                        |
| `role`                                                   | Role assigned on acceptance                    |
| `token_hash`                                             | Unique SHA-256 hash; raw token is never stored |
| `status`                                                 | `PENDING`, `ACCEPTED`, `REVOKED`, or `EXPIRED` |
| `expires_at`, `accepted_at`, `accepted_by`, `revoked_at` | Invitation lifecycle fields                    |
| `created_by`, `created_at`, `updated_at`                 | Audit context and timestamps                   |

A partial unique index permits only one pending invitation for a production/email pair.

### `audit_logs`

Immutable application audit trail for production and membership changes.

- `id`: generated bigint identity
- `production_id`: nullable production reference, `ON DELETE SET NULL`
- `actor_id`: nullable Auth user reference, `ON DELETE SET NULL`
- `action`, `entity_type`, `entity_id`: operation identity
- `metadata`: JSONB context
- `created_at`: operation time

### `production_events`

Durable production event stream.

- `id`: UUID primary key
- `production_id`: nullable production reference, `ON DELETE SET NULL`
- `actor_id`: nullable Auth user reference, `ON DELETE SET NULL`
- `event_type`, `payload`, `occurred_at`

Audit/event rows retain history after production deletion.

## Enums

`production_role`:

- `OWNER`
- `PRODUCER`
- `DIRECTOR`
- `FIRST_ASSISTANT_DIRECTOR`
- `EDITOR`
- `DOP`
- `CAMERA`
- `DIT`
- `LINE_PRODUCER`
- `CREW_MEMBER`

`production_status`: `ACTIVE`, `ARCHIVED`

`invitation_status`: `PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`

## Relationships and retention

```text
auth.users 1---1 profiles
auth.users 1---* production_members *---1 productions
productions 1---* invitations
productions 1---* audit_logs (null on production deletion)
productions 1---* production_events (null on production deletion)
```

- Auth/profile deletion cascades only for the profile.
- Membership, invitation, and production creator references restrict destructive user deletion.
- Production deletion cascades memberships and invitations.
- Audit and event history is retained.

## RLS

RLS is enabled on every Phase 1 public table.

- **Profiles:** a user can read their own profile and profiles of users who share a production; users can update only their own profile.
- **Productions:** only members can read; mutations occur through audited RPCs with capability checks.
- **Members:** members can list memberships for their productions; mutation is handled by audited RPCs.
- **Invitations:** only managers can read; mutation is handled by an audited RPC.
- **Audit logs:** managers can read production audit history; actors retain access to their own audit rows.
- **Production events:** members can read production events; actors retain access to their own event rows.

Private helper functions use `security definer` with a fixed empty `search_path` to evaluate membership and capabilities safely.

## Privileges

Authenticated clients may select from the Phase 1 tables. Direct insert/update/delete privileges are revoked for productions, memberships, invitations, audit logs, events, and profiles. Profiles permit column-level updates only for `display_name` and `avatar_url`.

State changes use these public RPC wrappers:

- `create_production`
- `update_production`
- `delete_production`
- `update_production_member_role`
- `remove_production_member`
- `create_production_invitation`
- `accept_production_invitation`

Each wrapper delegates to a `security definer` implementation in the `private` schema. The implementation rechecks `auth.uid()`, role capabilities, input, and final-owner protection before writing state and history in one transaction.

## Capability mapping

`private.role_has_capability(role, capability)` is the PostgreSQL mirror of `PRODUCTION_ROLE_CAPABILITIES` in `@sampada/types`. Owners have every capability. Producers have every capability except `production.delete`. Other roles receive the Phase 1 capabilities documented in `ARCHITECTURE.md`.

## Migrations

```bash
pnpm db:reset          # recreate local DB and apply all migrations
pnpm db:types          # regenerate apps/web/src/lib/supabase/database.types.ts
supabase db lint --local
supabase migration list --local
```

Migration files:

1. `20261210143102_phase1_foundation.sql`
2. `20261210144824_phase1_transactional_member_changes.sql`
3. `20261210154146_phase1_transactional_operations.sql`
4. `20261211072341_consolidate_phase1_read_policies.sql`

The third migration supersedes earlier public function implementations with the final private/public transactional split. The fourth consolidates equivalent audit/event read policies to avoid multiple-permissive-policy advisor warnings without changing access semantics. Migrations are append-only after they have been applied to a shared environment.

## Database tests

```bash
pnpm db:test
```

`supabase/tests/phase1_foundation.test.sql` uses pgTAP and verifies:

- profile trigger behavior;
- atomic production creation and owner membership;
- audit and event creation;
- RLS isolation in both directions;
- rejection of direct production writes;
- capability enforcement;
- invitation email matching and role assignment;
- owner-only role management;
- final-owner protection;
- deletion cascades and retained audit/event history.

## Phase 1 limitations

- No crew, casting, task, shooting, finance, moodboard, channel, or media tables exist yet.
- Realtime publication configuration is not part of Phase 1 because no Phase 1 production event subscription UI exists.
- Hosted migration has not been run because hosted credentials are unavailable.
