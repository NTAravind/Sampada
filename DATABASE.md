# Database

SAMPADA uses Supabase PostgreSQL. Schema changes are managed through ordered SQL migrations in `supabase/migrations`.

The local schema contains the Phase 1 foundation, the Phase 2 production-management domain, the Phase 3 shooting workflow, the Phase 4 editorial cut list, and the Phase 5A finance domain. Phase 2 adds 11 tables and seven enums; Phase 3 adds two tables and two enums; Phase 4 adds one table and one enum; Phase 5A adds three tables, two enums, and one column on `shots`.

## Phase 1 tables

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

`(production_id, user_id)` is unique. Phase 2 also adds `(id, production_id)` uniqueness so production-owned child records can use composite foreign keys.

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

Immutable application audit trail for production, membership, and Phase 2 changes.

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

## Phase 2 tables

All Phase 2 tables include `production_id`. Composite `(id, production_id)` foreign keys ensure a task assignee, call-sheet participant, or scene reference belongs to the same production as its parent.

### `crew_members`

Production-scoped crew directory.

| Column                     | Notes                                                             |
| -------------------------- | ----------------------------------------------------------------- |
| `id`                       | UUID primary key                                                  |
| `production_id`            | References `productions`, cascade delete                          |
| `production_member_id`     | Optional link to a membership in the same production              |
| `name`, `role_title`       | Required, 2-120 characters                                        |
| `department`               | `crew_department` enum                                            |
| `contact_email`            | Nullable lowercase email                                          |
| `contact_phone`            | Nullable, 7-30 characters                                         |
| `day_rate`, `project_rate` | Nullable nonnegative numeric rates                                |
| `currency`                 | Nullable three-character uppercase code; API currently uses `INR` |
| `availability`             | `crew_availability` enum                                          |
| `notes`                    | Nullable, maximum 2,000 characters                                |
| `avatar_path`              | Nullable internal path                                            |
| `created_by`               | References `auth.users`, delete restricted                        |
| `created_at`, `updated_at` | Timestamps                                                        |

A production membership can link to at most one crew record in the same production.

### `task_categories`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `name`                     | Unique within a production                 |
| `is_default`               | Marks one of the four seeded categories    |
| `sort_order`               | Nonnegative integer                        |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

An insert trigger seeds four categories for every new production, and the migration backfills existing productions:

- `Script & Development` (10)
- `Casting & Talent` (20)
- `Locations & Art Direction` (30)
- `Tech, Crew & Logistics` (40)

### `tasks`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `category_id`              | Required category from the same production |
| `title`                    | Required, 2-200 characters                 |
| `description`              | Nullable, maximum 5,000 characters         |
| `due_date`                 | Nullable production-local date             |
| `status`                   | `task_status` enum                         |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

### `task_assignees`

Join table between tasks and crew members.

- `task_id` and `crew_member_id` must belong to the task's production.
- `(task_id, crew_member_id)` is unique.
- Assignment rows cascade with the task and are production-scoped.

### `task_steps`

Ordered task checklist.

- `label`: 1-200 characters.
- `position`: nonnegative and unique within a task.
- `is_completed`: boolean.
- Rows cascade with the task and are production-scoped.

### `casting_actors`

| Column                           | Notes                                      |
| -------------------------------- | ------------------------------------------ |
| `id`                             | UUID primary key                           |
| `production_id`                  | References `productions`, cascade delete   |
| `full_name`                      | Required, 2-120 characters                 |
| `age`                            | Nullable, 0-120                            |
| `character_role`                 | Nullable                                   |
| `languages`                      | Text array                                 |
| `contact_email`, `contact_phone` | Nullable                                   |
| `instagram_url`                  | Nullable                                   |
| `photo_path`                     | Nullable internal storage path             |
| `photo_mime_type`                | Nullable JPEG/PNG/WebP                     |
| `photo_size_bytes`               | Nullable, at most 5 MiB                    |
| `photo_uploaded_at`              | Nullable timestamp                         |
| `audition_notes`                 | Nullable, maximum 5,000 characters         |
| `status`                         | `casting_status` enum                      |
| `created_by`                     | References `auth.users`, delete restricted |
| `created_at`, `updated_at`       | Timestamps                                 |

The four photo metadata columns are either all null or all populated.

### `scenes`

Planning-only scene catalog used by call sheets.

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `scene_number`             | Unique within a production                 |
| `slugline`                 | Required, 1-500 characters                 |
| `location`                 | Nullable, maximum 240 characters           |
| `script_notes`             | Nullable, maximum 5,000 characters         |
| `sort_order`               | Nonnegative integer                        |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

`scenes` stays planning-only: it anchors Phase 3 shots but never stores shooting state.

### `call_sheets`

| Column                                   | Notes                                      |
| ---------------------------------------- | ------------------------------------------ |
| `id`                                     | UUID primary key                           |
| `production_id`                          | References `productions`, cascade delete   |
| `day_label`                              | Unique within a production                 |
| `shooting_date`                          | Required date                              |
| `crew_call`                              | Required production-local time             |
| `first_shot`, `estimated_wrap`, `sunset` | Nullable production-local times            |
| `basecamp_location`, `weather`           | Nullable                                   |
| `nearest_hospital`, `first_ad_notes`     | Nullable                                   |
| `status`                                 | `call_sheet_status` enum                   |
| `created_by`                             | References `auth.users`, delete restricted |
| `created_at`, `updated_at`               | Timestamps                                 |

### `call_sheet_scenes`

Ordered links from a call sheet to planning scenes.

- Stores a production-local scene reference, optional description and scheduled time, cast/crew requirement arrays, completion status, and position.
- `(call_sheet_id, scene_id)` and `(call_sheet_id, position)` are unique.
- The referenced scene must belong to the same production.
- Rows cascade with the call sheet.

### `call_sheet_crew`

Links crew members to call sheets.

- Stores call, hair/makeup/wardrobe, and on-set times plus confirmation status.
- A crew member appears at most once per call sheet and must belong to the same production.
- Rows cascade with the call sheet.

### `call_sheet_cast`

Links casting actors to call sheets.

- Uses the same timing and confirmation shape as `call_sheet_crew`.
- A casting actor appears at most once per call sheet and must belong to the same production.
- Rows cascade with the call sheet.

## Phase 3 tables

### `shots`

| Column                     | Notes                                       |
| -------------------------- | ------------------------------------------- |
| `id`                       | UUID primary key                            |
| `production_id`            | References `productions`, cascade delete    |
| `scene_id`                 | References `scenes`, delete restricted      |
| `shot_number`              | Required, 1-40 characters, unique per scene |
| `description`              | Required, 1-500 characters                  |
| `framing`                  | Nullable, maximum 100 characters            |
| `lens_rig`                 | Nullable, maximum 100 characters            |
| `production_method`        | `production_method`, default `PRACTICAL`    |
| `camera_roll_card`         | Nullable, maximum 100 characters            |
| `continuity_notes`         | Nullable, maximum 5,000 characters          |
| `shooting_status`          | `shooting_status`, default `YET_TO_SHOOT`   |
| `approved_by`              | References `auth.users`, delete set null    |
| `approved_at`              | Nullable timestamp                          |
| `created_by`               | References `auth.users`, delete restricted  |
| `created_at`, `updated_at` | Timestamps                                  |

`(production_id, scene_id, shot_number)` is unique, as is `(id, production_id)`. Indexes cover `(production_id, scene_id)`, `(production_id, shooting_status)`, and takes' `shot_id`.

### `takes`

| Column                     | Notes                                          |
| -------------------------- | ---------------------------------------------- |
| `id`                       | UUID primary key                               |
| `production_id`            | References `productions`, cascade delete       |
| `shot_id`                  | References `shots`, cascade delete             |
| `take_number`              | Positive integer, unique per shot              |
| `clip_filename`            | Required, 1-255 characters (recorded metadata) |
| `camera_identifier`        | Nullable, maximum 100 characters               |
| `recording_metadata`       | Nullable JSON object                           |
| `take_notes`               | Nullable, maximum 2,000 characters             |
| `is_final`                 | Boolean, default `false`                       |
| `created_by`               | References `auth.users`, delete restricted     |
| `created_at`, `updated_at` | Timestamps                                     |

`(shot_id, take_number)` is unique, as is `(id, production_id)`.

Both tables carry `production_id` directly, so shooting rows are production-scoped without joining through `scenes`.

## Phase 4 tables

### `edit_entries`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `shot_id`                  | References `shots`, cascade delete         |
| `take_id`                  | References `takes`, delete set null        |
| `status`                   | `edit_entry_status`, default `PENDING`     |
| `notes`                    | Nullable, maximum 5,000 characters         |
| `sort_order`               | Integer, default `0`                       |
| `reel`                     | Nullable, 1-8 characters                   |
| `transition`               | Nullable, 1-20 characters                  |
| `source_in`, `source_out`  | Nullable `HH:MM:SS:FF` timecodes           |
| `record_in`, `record_out`  | Nullable `HH:MM:SS:FF` timecodes           |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

`(production_id, shot_id)` is unique, so a production has at most one cut list entry per shot; `(id, production_id)` is unique for the composite foreign keys. Indexes cover `(production_id, status)`, `(production_id, sort_order)`, and `shot_id`. The timecode columns are constrained with a regular expression, and the take reference is validated inside the create/update RPCs so a take from another shot or production is rejected.

## Phase 5 tables

### `production_budgets`

| Column                     | Notes                                               |
| -------------------------- | --------------------------------------------------- |
| `id`                       | UUID primary key                                    |
| `production_id`            | References `productions`, cascade delete, unique    |
| `vfx_cap`                  | `numeric(14,2)`, default `1500000`, zero or greater |
| `vfx_contingency_percent`  | `numeric(5,2)`, default `10`, between 0 and 100     |
| `created_at`, `updated_at` | Timestamps                                          |

One row per production. The row is created by the production seeding trigger, so every production always has a budget.

### `departments`

| Column                     | Notes                                           |
| -------------------------- | ----------------------------------------------- |
| `id`                       | UUID primary key                                |
| `production_id`            | References `productions`, cascade delete        |
| `name`                     | 2-80 characters after trimming                  |
| `code`                     | `^[A-Z][A-Z0-9_]{1,15}$`, unique per production |
| `allocated_amount`         | `numeric(14,2)`, default `0`, zero or greater   |
| `created_by`               | References `auth.users`, delete restricted      |
| `created_at`, `updated_at` | Timestamps                                      |

Every production is seeded with `Camera` (`CAMERA`), `Art` (`ART`), `Sound` (`SOUND`), and `Marketing` (`MARKETING`, allocated `2000000`). **VFX is deliberately not seeded**: VFX spend is tracked by the per-shot estimates in the sandbox.

### `expense_claims`

| Column                           | Notes                                                   |
| -------------------------------- | ------------------------------------------------------- |
| `id`                             | UUID primary key                                        |
| `production_id`                  | References `productions`, cascade delete                |
| `claimant_user_id`               | References `auth.users`, delete restricted              |
| `department_id`                  | Composite reference to `departments`, delete restricted |
| `category`                       | 2-80 characters after trimming                          |
| `description`                    | 2-2000 characters after trimming                        |
| `amount`                         | `numeric(14,2)`, greater than zero                      |
| `payment_mode`                   | `expense_payment_mode`                                  |
| `status`                         | `expense_claim_status`, default `PENDING`               |
| `receipt_path`                   | Nullable storage object path                            |
| `receipt_filename`               | Nullable original filename                              |
| `receipt_mime_type`              | Nullable MIME type                                      |
| `receipt_size_bytes`             | Nullable byte count                                     |
| `reviewed_by`, `reviewed_at`     | Nullable reviewer and timestamp                         |
| `review_note`                    | Nullable, maximum 2,000 characters                      |
| `reimbursed_by`, `reimbursed_at` | Nullable payer and timestamp                            |
| `reimbursement_reference`        | Nullable, maximum 120 characters                        |
| `created_at`, `updated_at`       | Timestamps                                              |

The claim references its department with a composite foreign key `(department_id, production_id)`, so a claim can never point at a department of another production. Because the reference is `ON DELETE RESTRICT`, a department with claims cannot be deleted.

`shots` also gains an `estimated_vfx_cost numeric(12,2)` column, nullable and zero or greater. It holds the VFX estimate for one shot and feeds the sandbox projection.

## Phase 5B tables

### `moodboards`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `title`                    | 2-120 characters after trimming            |
| `description`              | Nullable, maximum 2,000 characters         |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

A production can hold several boards: one per department, one per sequence, or one per look. `(id, production_id)` is unique so the cards can reference their board with a composite foreign key.

### `moodboard_cards`

| Column                     | Notes                                                        |
| -------------------------- | ------------------------------------------------------------ |
| `id`                       | UUID primary key                                             |
| `moodboard_id`             | Composite reference to `moodboards`, cascade delete          |
| `production_id`            | References `productions`, cascade delete                     |
| `card_type`                | `moodboard_card_type`                                        |
| `position_x`, `position_y` | `numeric(12,2)`, default `0`, between `-100000` and `100000` |
| `width`, `height`          | `numeric(10,2)`, defaults `240` and `180`, greater than zero |
| `z_index`                  | Integer layer, default `0`                                   |
| `content`                  | Nullable, maximum 5,000 characters                           |
| `image_path`               | Nullable storage object path                                 |
| `image_filename`           | Nullable original filename                                   |
| `image_mime_type`          | Nullable MIME type                                           |
| `image_size_bytes`         | Nullable byte count                                          |
| `colour_value`             | Nullable `^#[0-9A-Fa-f]{6}$`                                 |
| `version`                  | Integer, default `1`, the optimistic-concurrency token       |
| `created_by`               | References `auth.users`, delete restricted                   |
| `created_at`, `updated_at` | Timestamps                                                   |

The positions are **canvas units**, not pixels, so the same layout renders correctly at every zoom level. The server snaps a position to the shared eight-unit grid through `private.snap_to_moodboard_grid(value) = round(value / 8) * 8`, which mirrors `MOODBOARD_GRID_SIZE` in `@sampada/types`. The step is duplicated in the client and the database on purpose: the client snaps for a responsive drag, and the database snaps so the persisted layout is canonical no matter which client moved the card.

The `version` column is the optimistic-concurrency token. Every update increments it, and an update that carries a stale `expected_version` raises `object_not_in_prerequisite_state` (`55000`), which the API maps to `409 CONFLICT`.

A `TEXT` card always carries text, and a `COLOUR_SWATCH` card always carries a colour, enforced by check constraints. An `IMAGE` card may start without an image: the card is created first and the image is attached afterwards.

Both tables use `private.set_moodboard_updated_at()`, which stamps `clock_timestamp()` rather than `now()`, because a moodboard card is updated by short, frequent drag requests and the timestamp must reflect the moment of the update rather than the moment the transaction began.

## Phase 6A tables

### `channels`

| Column                     | Notes                                      |
| -------------------------- | ------------------------------------------ |
| `id`                       | UUID primary key                           |
| `production_id`            | References `productions`, cascade delete   |
| `name`                     | 2-80 characters after trimming             |
| `description`              | Nullable, maximum 500 characters           |
| `channel_type`             | `channel_type`, default `GENERAL`          |
| `created_by`               | References `auth.users`, delete restricted |
| `created_at`, `updated_at` | Timestamps                                 |

A channel name is unique inside its production, compared without case and without surrounding whitespace: `create unique index channels_production_name_key on public.channels (production_id, lower(btrim(name)))`. `(id, production_id)` is unique so the messages can reference their channel with a composite foreign key.

### `messages`

| Column                     | Notes                                              |
| -------------------------- | -------------------------------------------------- |
| `id`                       | UUID primary key                                   |
| `channel_id`               | Composite reference to `channels`, cascade delete  |
| `production_id`            | References `productions`, cascade delete           |
| `author_id`                | References `auth.users`, delete restricted         |
| `body`                     | 1-10000 characters after trimming                  |
| `parent_message_id`        | Nullable, the root message of the thread           |
| `reply_count`              | Integer, default `0`, the maintained reply counter |
| `created_at`, `updated_at` | Timestamps                                         |
| `edited_at`                | Nullable, set when the message is edited           |

A message references its channel with the composite foreign key `(channel_id, production_id)`, so a message can never point at a channel of another production. A reply references its parent with the composite foreign key `(parent_message_id, channel_id)`, so a reply always belongs to the same channel as its parent, and deleting a root message cascades to its replies.

The thread is exactly two levels deep: the database rejects a reply whose parent is itself a reply, because the composite reference only resolves against a root message.

The `reply_count` column is maintained by the `private.maintain_message_reply_count()` trigger, not by the application: inserting a reply increments the counter of its root, and deleting a reply decrements it. The counter therefore cannot drift from the stored replies.

Both tables use `private.set_communication_updated_at()`, which stamps `clock_timestamp()` rather than `now()`, because a message is edited by a short request and the timestamp must reflect the moment of the update.

## Phase 6B tables

### `notifications`

| Column          | Notes                                                          |
| --------------- | -------------------------------------------------------------- |
| `id`            | UUID primary key                                               |
| `production_id` | References `productions`, cascade delete                       |
| `recipient_id`  | References `auth.users`, cascade delete; the inbox owner       |
| `actor_id`      | Nullable, references `auth.users`, the member that acted       |
| `kind`          | `notification_kind`: `MESSAGE` or `UNIT_ALERT`                 |
| `channel_id`    | Nullable, the channel of a message notification                |
| `message_id`    | Nullable, composite reference to `messages`, cascade delete    |
| `unit_alert_id` | Nullable, composite reference to `unit_alerts`, cascade delete |
| `title`, `body` | The rendered content of the notification                       |
| `read_at`       | Nullable, set when the recipient read the notification         |
| `pushed_at`     | Nullable, set when Expo accepted the push                      |
| `created_at`    | Timestamp                                                      |

A notification is unique per recipient and cause: `unique (recipient_id, message_id)` and `unique (recipient_id, unit_alert_id)`, so the same message can never raise the same notification twice.

The row is raised by the database, not by the API: the trigger `private.deliver_message_notifications()` runs after an insert on `public.messages` and writes one notification per other member of the production, and `private.create_unit_alert()` writes one notification per other member for a broadcast. Both read the preferences of the recipient in the same transaction, so a member that turned a kind off is not notified at all. The author of a message and the sender of an alert are never notified about their own action.

### `notification_preferences`

| Column                     | Notes                                    |
| -------------------------- | ---------------------------------------- |
| `id`                       | UUID primary key                         |
| `user_id`                  | References `auth.users`, cascade delete  |
| `production_id`            | References `productions`, cascade delete |
| `message_notifications`    | Boolean, default `true`                  |
| `unit_alert_notifications` | Boolean, default `true`                  |
| `push_notifications`       | Boolean, default `true`                  |
| `in_app_notifications`     | Boolean, default `true`                  |
| `created_at`, `updated_at` | Timestamps                               |

One row per member and production: `unique (user_id, production_id)`. The row is optional: a member without one has the effective defaults (everything on), so the preference screen and the database agree before the first write.

### `unit_alerts`

| Column          | Notes                                      |
| --------------- | ------------------------------------------ |
| `id`            | UUID primary key                           |
| `production_id` | References `productions`, cascade delete   |
| `title`         | 1-120 characters after trimming            |
| `body`          | 1-2000 characters after trimming           |
| `severity`      | `alert_severity`, default `INFO`           |
| `created_by`    | References `auth.users`, delete restricted |
| `created_at`    | Timestamp                                  |

### `push_tokens`

| Column                     | Notes                                            |
| -------------------------- | ------------------------------------------------ |
| `id`                       | UUID primary key                                 |
| `user_id`                  | References `auth.users`, cascade delete          |
| `token`                    | The device credential, unique across all members |
| `platform`                 | `push_platform`: `IOS` or `ANDROID`              |
| `device_name`              | Nullable, maximum 120 characters                 |
| `created_at`, `updated_at` | Timestamps                                       |
| `last_seen_at`             | Timestamp of the last registration               |

The token is unique, so a device that signs in as another user hands the token over: `private.register_push_token()` re-assigns the existing row to the current user. The stored token is never returned by the API; the responses carry only a masked suffix.

## Enums

### Phase 1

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

### Phase 2

`crew_department`: `DIRECTION`, `CAMERA`, `LIGHTING`, `SOUND`, `MAKEUP`, `COSTUME`, `ART_DIRECTION`, `EDITING`, `VFX`, `PRODUCTION`, `MARKETING`

`crew_availability`: `AVAILABLE`, `LIMITED`, `UNAVAILABLE`

`task_status`: `TODO`, `IN_PROGRESS`, `BLOCKED`, `COMPLETED`, `CANCELLED`

`casting_status`: `NOT_REACHED_OUT`, `REACHED_OUT`, `AVAILABLE`, `IN_CONSIDERATION`, `SELECTED`, `REJECTED`

`call_sheet_status`: `DRAFT`, `PUBLISHED`, `COMPLETED`, `CANCELLED`

`call_sheet_completion_status`: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`

`call_sheet_confirmation_status`: `PENDING`, `CONFIRMED`, `DECLINED`

### Phase 3

`shooting_status`: `YET_TO_SHOOT`, `ONGOING`, `FINAL_OK`, `RETAKE`

`production_method`: `PRACTICAL`, `HYBRID`, `FULL_VFX`

### Phase 4

`edit_entry_status`: `PENDING`, `SELECTED`, `REJECTED`, `ARCHIVED`

### Phase 5

`expense_payment_mode`: `UPI`, `CASH`, `CARD`

`expense_claim_status`: `PENDING`, `APPROVED`, `REIMBURSED`, `REJECTED`

### Phase 5B

`moodboard_card_type`: `IMAGE`, `TEXT`, `COLOUR_SWATCH`

### Phase 6A

`channel_type`: `GENERAL`, `ANNOUNCEMENTS`

### Phase 6B

`notification_kind`: `MESSAGE`, `UNIT_ALERT`

`alert_severity`: `INFO`, `WARNING`, `CRITICAL`

`push_platform`: `IOS`, `ANDROID`

## Relationships and retention

```text
auth.users 1---1 profiles
auth.users 1---* production_members *---1 productions
productions 1---* invitations
productions 1---* crew_members
productions 1---* task_categories 1---* tasks
tasks 1---* task_assignees *---1 crew_members
tasks 1---* task_steps
productions 1---* casting_actors
productions 1---* scenes
scenes 1---* shots
shots 1---* takes
shots 1---* edit_entries *---1 takes
productions 1---* production_budgets
productions 1---* departments 1---* expense_claims
productions 1---* moodboards 1---* moodboard_cards
productions 1---* channels 1---* messages
messages 1---* messages (a thread: root message and its replies)
productions 1---* notifications *---1 auth.users (the recipient)
productions 1---* unit_alerts
productions 1---* notification_preferences *---1 auth.users
auth.users 1---* push_tokens
productions 1---* call_sheets
call_sheets 1---* call_sheet_scenes *---1 scenes
call_sheets 1---* call_sheet_crew *---1 crew_members
call_sheets 1---* call_sheet_cast *---1 casting_actors
productions 1---* audit_logs (null on production deletion)
productions 1---* production_events (null on production deletion)
```

- Auth/profile deletion cascades only for the profile.
- Membership, invitation, domain creator, and selected participant references restrict destructive user deletion.
- Production deletion cascades memberships, invitations, and Phase 2 operational rows.
- A trigger removes operational rows in dependency order before a production is deleted: edit entries, then takes, then shots, then expense claims, then departments, then the production budget, then moodboard cards, then moodboards, then messages, then channels, then call-sheet children/sheets, tasks, casting, crew, scenes, and task categories. This preserves `RESTRICT` semantics for normal entity deletion (`shots.scene_id` is `ON DELETE RESTRICT`) and satisfies the `expense_claims.department_id` restriction, which requires the claims to be removed before their departments. The messages are removed before their channels so the cleanup order stays readable and does not depend on the cascade timing.
- The Phase 6B rows are removed with the production as well: the notifications first, then the unit alerts and the notification preferences, because a notification references its alert.
- Audit and event history is retained.
- Storage objects are not garbage-collected by the production-delete trigger. A deleted production leaves its casting photos, expense receipts, and moodboard images in their private buckets, unreachable because the storage policies resolve the production from the object path and the production no longer exists. Deleting a claim directly removes its receipt object, and deleting a card or a board removes the image objects of its cards.

## RLS

RLS is enabled on every public application table, including all 11 Phase 2 tables, both Phase 3 tables, the Phase 4 cut list table, the three Phase 5 tables, the two Phase 5B tables, the two Phase 6A tables, and the four Phase 6B tables.

### Phase 1

- **Profiles:** a user can read their own profile and profiles of users who share a production; users can update only their own profile.
- **Productions:** only members can read; mutations occur through audited RPCs with capability checks.
- **Members:** members can list memberships for their productions; mutation is handled by audited RPCs.
- **Invitations:** only managers can read; mutation is handled by an audited RPC.
- **Audit logs:** managers can read production audit history; actors retain access to their own audit rows.
- **Production events:** members can read production events; actors retain access to their own event rows.

### Phase 2

- **Crew:** broad readers with `crew.read` can see the directory. A linked crew member can read their own record, and limited records needed to hydrate assigned task/call-sheet labels are visible through scoped helper logic.
- **Task categories and tasks:** broad readers see all production records. Roles with assigned scope see only tasks assigned to their linked crew profile and only categories containing such tasks.
- **Task assignees and steps:** visible only when their parent task is readable.
- **Casting:** broad casting readers can see profiles. Assigned call-sheet hydration can expose the cast rows linked to a readable assigned schedule; the broad casting directory remains unavailable to `CREW_MEMBER`.
- **Scenes:** readable with `scenes.read`; `CREW_MEMBER` does not receive the planning-scene directory.
- **Call sheets:** broad schedule readers see all sheets. Roles with assigned scope see only sheets assigned to their linked crew member.
- **Call-sheet children:** visible only when their parent call sheet is readable.

- **Shots and takes:** readable with `shooting.read`; `CREW_MEMBER` does not receive the shooting directory. All mutations go through RPCs.

- **Edit entries:** readable with `edit.read`; every mutation goes through the Phase 4 RPCs.

### Phase 5

- **Production budgets:** readable with `budgets.read`; every mutation goes through the Phase 5 RPCs.
- **Departments:** readable with `budgets.read` or with `expenses.submit`, so a crew member can pick the department to charge a claim to without gaining access to the budget figures.
- **Expense claims:** readable by the callers who hold `expenses.review` and by the claimant of the claim. A `CREW_MEMBER` therefore sees only their own claims.

### Phase 5B

- **Moodboards and moodboard cards:** readable with `moodboards.read`; every mutation goes through the Phase 5B RPCs.

### Phase 6A

- **Channels and messages:** readable with `channels.read`; every mutation goes through the Phase 6A RPCs. The select policies read the `channels.read` capability, so a direct Data API query and a Realtime subscription are filtered by the same membership rules as the API routes.

### Phase 6B

- **Notifications:** readable by the recipient only. The select policy is `recipient_id = auth.uid()`, so the inbox of a member is never visible to another member, not even to an owner or a producer.
- **Notification preferences:** readable and writable by their owner only.
- **Push tokens:** readable by their owner only. A token is a device credential, so no other member and no manager can read it.
- **Unit alerts:** readable with `channels.read`; every mutation goes through the Phase 6B RPCs.

All authenticated clients receive `SELECT` only on Phase 2, Phase 3, Phase 4, Phase 5, Phase 5B, Phase 6A, and Phase 6B tables. Direct insert/update/delete privileges are revoked.

The server-only `service_role` receives the narrow privileges of the push dispatcher: `SELECT` and `UPDATE` on `notifications`, `SELECT` on `notification_preferences`, and `SELECT` and `DELETE` on `push_tokens`. The default privileges of the project grant the service role only `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER` on a table, so the dispatcher needs its privileges named explicitly. The role bypasses the row-level security and the key never leaves the server.

## Privileges and transactional RPCs

Authenticated clients may select from the Phase 1 tables. Direct insert/update/delete privileges are revoked for productions, memberships, invitations, audit logs, events, and profiles. Profiles permit column-level updates only for `display_name` and `avatar_url`.

Public Phase 2 state-changing RPC wrappers are executable by `authenticated` and use `security invoker`. Each delegates to a `security definer` implementation in the `private` schema. The private implementation rechecks `auth.uid()`, target-production membership, role capability, input, production ownership, and referential constraints before changing state and writing history.

Phase 2 public wrappers:

- crew: `create_crew_member`, `update_crew_member`, `update_crew_availability`, `delete_crew_member`;
- task categories: `create_task_category`, `update_task_category`, `delete_task_category`;
- tasks: `create_task`, `update_task`, `delete_task`;
- casting: `create_casting_actor`, `update_casting_actor`, `delete_casting_actor`, `update_casting_actor_photo`, `delete_casting_actor_photo`;
- planning scenes: `create_scene`, `update_scene`, `delete_scene`;
- call sheets: `create_call_sheet`, `update_call_sheet`, `duplicate_call_sheet`, `delete_call_sheet`.

Phase 3 public wrappers:

- shots: `create_shot`, `update_shot`, `delete_shot`, `approve_shot`;
- takes: `create_take`, `update_take`, `delete_take`.

Phase 4 public wrappers:

- edit entries: `create_edit_entry`, `update_edit_entry`, `delete_edit_entry`.

Phase 5 public wrappers:

- budget: `update_production_budget`, `set_shot_vfx_estimate`;
- departments: `create_department`, `update_department`, `delete_department`;
- expense claims: `create_expense_claim`, `update_expense_claim`, `attach_expense_receipt`, `approve_expense_claim`, `reject_expense_claim`, `reimburse_expense_claim`, `delete_expense_claim`.

Phase 5B public wrappers:

- moodboards: `create_moodboard`, `update_moodboard`, `delete_moodboard`;
- moodboard cards: `create_moodboard_card`, `update_moodboard_card`, `move_moodboard_card`, `attach_moodboard_card_image`, `delete_moodboard_card`.

Phase 6A public wrappers:

- channels: `create_channel`, `update_channel`, `delete_channel`;
- messages: `create_message`, `reply_to_message`, `update_message`, `delete_message`.

Phase 6B public wrappers:

- unit alerts: `create_unit_alert`;
- inbox: `mark_notification_read`, `mark_all_notifications_read`;
- preferences: `upsert_notification_preferences`;
- push tokens: `register_push_token`, `delete_push_token`.

The Phase 6B implementations re-resolve the actor from `auth.uid()` and the role from the target production. `private.create_unit_alert` requires the `alerts.manage` capability and fans the alert out to the other members of the production in the same transaction. `private.mark_notification_read` and `private.mark_all_notifications_read` only touch the rows of the caller, and a notification of another member is reported as "not found" rather than as a permission error. `private.register_push_token` hands an existing token over to the current user, and `private.delete_push_token` refuses a caller who does not own the token.

The Phase 6A implementations re-resolve the actor from `auth.uid()` and the role from the target production. `private.assert_can_post_in_channel` is the single place where the posting rule is applied: it requires `channels.read` and, for an `ANNOUNCEMENTS` channel, `channels.manage` as well. The message update and delete implementations resolve the author from the stored row and refuse a caller who is not the author, so the API never trusts a caller-supplied author. The channel and message delete RPCs return the deleted identifier as `uuid`.

The Phase 5 delete RPCs return the deleted identifier as `uuid`. The expense-claim transition RPCs raise `object_not_in_prerequisite_state` (`55000`) when the claim is not in a status that allows the transition, so the API maps an invalid transition to `409 CONFLICT` rather than to a validation error. The same SQLSTATE is used for editing or deleting a claim that is no longer `PENDING`.

The Phase 5B card RPCs raise the same `object_not_in_prerequisite_state` (`55000`) when `expected_version` does not match the stored `version`, so a stale move or edit is mapped to `409 CONFLICT`. The `move_moodboard_card` RPC writes only the position, the layer, and the version, so a drag never rewrites the content of a card; it still writes a `moodboard_card.updated` audit row.

`approve_shot` derives the approver from `auth.uid()` (no caller-supplied user ID), requires `shots.approve`, requires the take to belong to the shot, marks the take final, sets `shooting_status` to `FINAL_OK`, and writes `shot.approved` audit/event rows. It is idempotent when the shot is already `FINAL_OK` with that final take. `create_take` accepts an optional `take_is_final` argument.

Phase 1 continues to use the same public-wrapper/private-implementation split for production, membership, and invitation mutations. Its public wrappers are:

- productions: `create_production`, `update_production`, `delete_production`;
- memberships: `update_production_member_role`, `remove_production_member`;
- invitations: `create_production_invitation`, `accept_production_invitation`.

The Phase 1 private implementations also recheck `auth.uid()`, role capabilities, input, and final-owner protection before writing state and history in one transaction.

## Audit and event actions

Phase 2 mutations write both an `audit_logs` row and a `production_events` row in the same transaction. Action names include:

- `crew_member.created`, `crew_member.updated`, `crew_member.availability_updated`, `crew_member.deleted`;
- `task_category.created`, `task_category.updated`, `task_category.deleted`;
- `task.created`, `task.updated`, `task.deleted`;
- `casting_actor.created`, `casting_actor.updated`, `casting_actor.deleted`, `casting_actor.photo_updated`, `casting_actor.photo_deleted`;
- `scene.created`, `scene.updated`, `scene.deleted`;
- `call_sheet.created`, `call_sheet.updated`, `call_sheet.duplicated`, `call_sheet.deleted`.

Phase 3 mutations write both rows through the same private audit writer:

- `shot.created`, `shot.updated`, `shot.deleted`, `shot.approved`;
- `take.created`, `take.updated`, `take.deleted`.

Phase 4 mutations write both rows through the same private audit writer:

- `edit_entry.created`, `edit_entry.updated`, `edit_entry.deleted`.

Phase 5 mutations write both rows through the same private audit writer:

- `production_budget.updated`, `shot.vfx_estimate_updated`;
- `department.created`, `department.updated`, `department.deleted`;
- `expense_claim.created`, `expense_claim.updated`, `expense_claim.receipt_updated`, `expense_claim.approved`, `expense_claim.rejected`, `expense_claim.reimbursed`, `expense_claim.deleted`.

Phase 5B mutations write both rows through the same private audit writer:

- `moodboard.created`, `moodboard.updated`, `moodboard.deleted`;
- `moodboard_card.created`, `moodboard_card.updated`, `moodboard_card.image_updated`, `moodboard_card.deleted`.

Phase 6A mutations write both rows through the same private audit writer:

- `channel.created`, `channel.updated`, `channel.deleted`;
- `message.created`, `message.updated`, `message.deleted`.

A thread reply is recorded as a `message.created` action whose payload carries the parent message ID.

Phase 6B writes both rows through the same private audit writer for the unit-alert broadcast:

- `unit_alert.created`.

The notification rows themselves are not audited: a message notification is a consequence of an already-audited message, and an inbox is personal data that is read and removed by its owner.

## Storage

The Phase 2 migration creates the private `casting-photos` Supabase Storage bucket:

- `public = false`;
- 5 MiB file-size limit;
- allowed MIME types: JPEG, PNG, WebP;
- storage object policies derive the production ID from the first path segment and require `casting.read` or `casting.manage`.

The Phase 5 migration creates the private `expense-receipts` Supabase Storage bucket:

- `public = false`;
- 5 MiB file-size limit;
- allowed MIME types: JPEG, PNG, WebP, PDF;
- object paths are `{productionId}/{expenseId}/{uuid}.{ext}`;
- the insert policy requires `expenses.submit` on the production named by the first path segment;
- the select, update, and delete policies require `expenses.review` on that production, or ownership of the claim named by the second path segment.

The Phase 5B migration creates the private `moodboard-images` Supabase Storage bucket:

- `public = false`;
- 5 MiB file-size limit;
- allowed MIME types: JPEG, PNG, WebP;
- object paths are `{productionId}/{moodboardId}/{cardId}/{uuid}.{ext}`;
- the insert policy requires `moodboards.manage` on the production named by the first path segment;
- the select, update, and delete policies require `moodboards.read` on that production, resolved through `private.can_access_moodboard_storage`.

PostgreSQL stores only the internal object path and metadata. The API creates signed URLs for authorized reads; signed URLs are short-lived and are not durable public URLs.

Cloudflare R2 and Google Drive are not configured or implemented.

## Capability mapping

`private.role_has_capability(role, capability)` is the PostgreSQL mirror of `PRODUCTION_ROLE_CAPABILITIES` in `@sampada/types`. Owners have every capability. Producers have every capability except `production.delete`. Assigned-scope task and schedule capabilities are intentionally separate from broad reads. Phase 3 shooting capabilities are `shooting.read`, `shooting.manage`, and `shots.approve`; Phase 4 cut list capabilities are `edit.read` and `edit.manage`. Phase 5 capabilities are `budgets.read`, `budgets.manage`, `expenses.submit`, and `expenses.review`. Phase 5B capabilities are `moodboards.read` and `moodboards.manage`; they already existed in the matrix, so Phase 5B did not change it. Phase 6A capabilities are `channels.read` and `channels.manage`; they already existed in the matrix, so Phase 6A did not change it. Phase 6B adds `alerts.manage`, which only an owner and a producer hold. The role matrix is documented in `ARCHITECTURE.md` and `SECURITY.md`.

The Phase 5 capability assignment is deliberately narrow:

| Role             | `budgets.read` | `budgets.manage` | `expenses.submit` | `expenses.review` |
| ---------------- | -------------- | ---------------- | ----------------- | ----------------- |
| `OWNER`          | yes            | yes              | yes               | yes               |
| `PRODUCER`       | yes            | yes              | yes               | yes               |
| `LINE_PRODUCER`  | yes            | yes              | yes               | yes               |
| `CREW_MEMBER`    | no             | no               | yes               | no                |
| every other role | no             | no               | no                | no                |

`LINE_PRODUCER` additionally gained `shooting.read` in Phase 5, because the budget screen must list the shots of the production to attach a VFX estimate to, and the `shots` RLS policy requires `shooting.read`. No other role's shooting access changed.

The Phase 5B capability assignment:

| Role             | `moodboards.read` | `moodboards.manage` |
| ---------------- | ----------------- | ------------------- |
| `OWNER`          | yes               | yes                 |
| `PRODUCER`       | yes               | yes                 |
| `DIRECTOR`       | yes               | yes                 |
| every other role | no                | no                  |

The Phase 6A capability assignment:

| Role             | `channels.read` | `channels.manage` |
| ---------------- | --------------- | ----------------- |
| `OWNER`          | yes             | yes               |
| `PRODUCER`       | yes             | yes               |
| every other role | yes             | no                |

`channels.read` is held by every production role, so any member can read a channel and post in a `GENERAL` channel. `channels.manage` is held only by an owner and a producer, so only they can create, update, or delete a channel and post in an `ANNOUNCEMENTS` channel. The capabilities already existed in the Phase 1 matrix, so Phase 6A did not change it.

The Phase 6B capability assignment:

| Role             | `alerts.manage` |
| ---------------- | --------------- |
| `OWNER`          | yes             |
| `PRODUCER`       | yes             |
| every other role | no              |

`alerts.manage` is the only new capability of Phase 6B. It guards the unit-alert broadcast, so only the production leadership can reach the whole unit. Reading the inbox and the alert list needs no extra capability: the inbox is personal, and the alert list is already inside the production.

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
5. `20261211085648_phase2_production_management.sql`
6. `20261212090000_phase3_shooting_workflow.sql`
7. `20261212090500_phase3_shooting_rpcs.sql`
8. `20261212091000_phase3_takes_rpcs.sql`
9. `20261212091500_phase3_approval_rpcs.sql`
10. `20261212092000_phase3_grants.sql`
11. `20261212092500_phase3_update_delete_rpcs.sql`
12. `20261213093000_phase3_hosted_catchup.sql`
13. `20261213100000_phase3_private_grants.sql`
14. `20261213110000_phase4_edit_workflow.sql`
15. `20261213110500_phase4_edit_rpcs.sql`
16. `20261213111000_phase4_grants.sql`
17. `20261213120000_phase4_hosted_catchup.sql`
18. `20261214090000_phase5_finance_workflow.sql`
19. `20261214090500_phase5_finance_rpcs.sql`
20. `20261214091000_phase5_finance_grants.sql`
21. `20261214092000_phase5_hosted_catchup.sql`
22. `20261214100000_phase5_moodboard_workflow.sql`
23. `20261214100500_phase5_moodboard_rpcs.sql`
24. `20261214101000_phase5_moodboard_grants.sql`
25. `20261214101500_phase5b_hosted_catchup.sql`
26. `20261214110000_phase6_communication_workflow.sql`
27. `20261214110500_phase6_communication_rpcs.sql`
28. `20261214111000_phase6_communication_grants.sql`
29. `20261214111500_phase6a_hosted_catchup.sql`
30. `20261214120000_phase6b_notification_workflow.sql`
31. `20261214120500_phase6b_notification_rpcs.sql`
32. `20261214121000_phase6b_notification_grants.sql`
33. `20261214121500_phase6b_hosted_catchup.sql`

The third migration supersedes earlier public function implementations with the final private/public transactional split. The fourth consolidates equivalent audit/event read policies without changing access semantics. The fifth adds Phase 2 tables, enums, indexes, constraints, capability/scope helpers, RPCs, RLS, audit/event writes, and the private casting-photo bucket.

Migrations 6-11 add the Phase 3 shooting workflow: tables/enums/indexes and the extended production cleanup, shot and take RPCs, the approval RPC, grants/RLS/Realtime publication membership, and finally the update/delete RPCs plus the `create_take` signature that accepts `take_is_final`.

The twelfth migration is an idempotent catch-up for the hosted project, which was provisioned before several Phase 3 edits landed. It replays the approval idempotency guard, the consolidated production cleanup (removing the superseded `productions_cleanup_phase3` trigger), the update/delete RPCs, the new `create_take` signature, and the `authenticated` execute grants on the private implementations. Every statement is `create or replace`, `drop ... if exists`, or `revoke`/`grant`, so it is safe on an up-to-date database and on a fresh `pnpm db:reset` alike. It has been applied to the hosted project over the Postgres connection; because the hosted database has no Supabase CLI migration ledger, the hosted schema is patched by running this file rather than by `supabase db push`.

The thirteenth migration restores `EXECUTE` on the five private shooting RPCs for `authenticated`. The update/delete migration revoked the default `PUBLIC` grant without re-granting it, and the public wrappers are `security invoker`, so every update/delete/new-`create_take` call failed with `permission denied for function` until this grant was added. Grants are idempotent.

Migrations 14-16 add the Phase 4 editorial cut list: the `edit_entries` table with its enum, indexes, constraints, extended production cleanup, and capability matrix; the create/update/delete RPCs; and the grants, RLS policy, and Realtime publication membership.

The seventeenth migration is an idempotent catch-up for the hosted project. It replays the complete Phase 4 schema, RPCs, grants, and capability matrix in one file. Every statement is `create or replace`, `create ... if not exists`, `drop ... if exists`, `revoke`/`grant`, or a guarded `do` block, so it is safe on an up-to-date database and on a fresh `pnpm db:reset` alike. It has been applied to the hosted project over the Postgres connection after a `pg_dump` schema-and-data backup.

Migrations 18-20 add the Phase 5A finance workflow: the `production_budgets`, `departments`, and `expense_claims` tables with their enums, indexes, constraints, the production seeding trigger, and the extended production cleanup; the budget, department, and expense-claim RPCs; and the grants, RLS policies, the `department_budget_totals` view, the private `expense-receipts` bucket with its storage policies, and Realtime publication membership.

The twenty-first migration is an idempotent catch-up for the hosted project. It replays the complete Phase 5A schema, RPCs, grants, storage policies, and capability matrix in one file, using the same `create or replace`/`create ... if not exists`/`drop ... if exists`/`revoke`/`grant`/guarded-`do` shape as the Phase 4 catch-up. All fifteen function bodies it replays are byte-identical to the corresponding definitions in migrations 18-19. It has been applied to the hosted project over the Postgres connection after a `pg_dump` schema-and-data backup.

Migrations 22-24 add the Phase 5B moodboard canvas: the `moodboards` and `moodboard_cards` tables with the `moodboard_card_type` enum, indexes, constraints, the `clock_timestamp()` updated-at trigger, and the extended production cleanup; the board, card, move, and image-attachment RPCs with the grid-snap helper; and the grants, RLS policies, the private `moodboard-images` bucket with its storage policies, and Realtime publication membership.

The twenty-fifth migration is an idempotent catch-up for the hosted project. It replays the complete Phase 5B schema, RPCs, grants, and storage policies in one file, using the same statement shapes as the Phase 5A catch-up. All twenty-two function bodies it replays are byte-identical to the corresponding definitions in migrations 22-24; `scripts/build-phase5b-hosted-catchup.py` generates the file and fails the build when a body drifts. It has been applied to the hosted project over the Postgres connection after a `pg_dump` schema-and-data backup.

Migrations 26-28 add the Phase 6A communication workflow: the `channels` and `messages` tables with the `channel_type` enum, the unique channel-name index, the composite foreign keys, the reply-count trigger, the `clock_timestamp()` updated-at trigger, and the extended production cleanup; the channel, message, and reply RPCs with the shared `private.assert_can_post_in_channel` helper; and the grants, RLS policies, and Realtime publication membership.

The twenty-ninth migration is an idempotent catch-up for the hosted project. It replays the complete Phase 6A schema, RPCs, grants, and Realtime membership in one file, using the same statement shapes as the Phase 5B catch-up. All eighteen function bodies it replays are byte-identical to the corresponding definitions in migrations 26-27; `scripts/build-phase6a-hosted-catchup.py` generates the file and fails the build when a body drifts. It has been applied to the hosted project over the Postgres connection after a `pg_dump` schema-and-data backup.

Migrations 30-32 add the Phase 6B notification workflow: the `notifications`, `notification_preferences`, `unit_alerts`, and `push_tokens` tables with the `notification_kind`, `alert_severity`, and `push_platform` enums, the indexes, the uniqueness constraints, the message-notification trigger, and the extended production cleanup; the unit-alert, read-marker, preference, and push-token RPCs; and the grants, RLS policies, the narrow `service_role` grants of the push dispatcher, and the Realtime publication membership.

The thirty-third migration is an idempotent catch-up for the hosted project. It replays the complete Phase 6B schema, RPCs, grants, and Realtime membership in one file, using the same statement shapes as the Phase 6A catch-up. All fourteen function bodies it replays are byte-identical to the corresponding definitions in migrations 30-31; `scripts/build-phase6b-hosted-catchup.py` generates the file and fails the build when a body drifts. It has been applied to the hosted project over the Postgres connection after a `pg_dump` schema-and-data backup.

Migrations are append-only after they have been applied to a shared environment.

## Database tests

```bash
pnpm db:test
```

`supabase/tests/phase1_foundation.test.sql` uses pgTAP and verifies the Phase 1 profile, membership, invitation, RLS, transactional-operation, final-owner, and history-retention behavior.

`supabase/tests/phase2_production_management.test.sql` uses pgTAP and verifies:

- the Phase 2 schema, enums, four default categories, and constraints;
- public wrappers are `security invoker` and private mutation implementations are `security definer`;
- direct authenticated writes are denied;
- crew self-scope and crew-member availability ownership;
- task/category, call-sheet, and child assigned-scope reads;
- casting private photo metadata and storage controls;
- planning-scene ownership and cross-production reference rejection;
- call-sheet nested replacement, duplication, conflicts, and transactional audit/event writes;
- production isolation and cleanup.

`supabase/tests/phase3_shooting_workflow.test.sql` uses pgTAP and verifies:

- the `shots`/`takes` schema, both enums, uniqueness, and check constraints;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- capability gates for `shooting.read`, `shooting.manage`, and `shots.approve` across owner/director/DIT roles;
- shot and take CRUD, cross-production reference rejection, and complete-replacement updates;
- approval against a foreign take is rejected, approval marks the take final and writes `shot.approved` audit/event rows, and re-approval is idempotent;
- production cleanup deletes takes, then shots, then scenes;
- `shots` and `takes` are members of the `supabase_realtime` publication.

`supabase/tests/phase4_edit_workflow.test.sql` uses pgTAP and verifies:

- the `edit_entries` schema, the `edit_entry_status` enum, uniqueness, and check constraints;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- capability gates for `edit.read` and `edit.manage` across owner/director/editor/DIT roles;
- entry CRUD, duplicate-shot conflicts, take/shot mismatch rejection, and complete-replacement updates;
- production cleanup deletes edit entries before takes and shots;
- `edit_entries` is a member of the `supabase_realtime` publication.

The local `pnpm db:test` run covers all eight files with 416 pgTAP assertions. Counts are scoped to the production and entity created by each test file (the Phase 3, Phase 4, Phase 5, Phase 5B, Phase 6A, and Phase 6B files run with `set local role postgres`, which bypasses RLS), so results do not depend on other rows in the local database.

`supabase/tests/phase5_finance_workflow.test.sql` uses pgTAP and verifies:

- the `production_budgets`, `departments`, and `expense_claims` schemas, both enums, the `estimated_vfx_cost` column, uniqueness, and check constraints;
- the four seeded departments per production and the absence of a seeded VFX department;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- capability gates for `budgets.read`, `budgets.manage`, `expenses.submit`, and `expenses.review` across owner/producer/line-producer/crew/director roles, including the `shooting.read` grant that `LINE_PRODUCER` gained;
- budget updates, shot VFX estimates, and department CRUD, including the duplicate-code conflict and the department-with-claims deletion refusal;
- the expense-claim lifecycle: submission, editing and deletion only while `PENDING`, approval, rejection, reimbursement with a required reference, and the `55000` state conflict on an invalid transition;
- receipt attachment metadata and the private `expense-receipts` bucket controls;
- production cleanup deletes expense claims before departments;
- the three Phase 5 tables are members of the `supabase_realtime` publication.

`supabase/tests/phase5_moodboard_workflow.test.sql` uses pgTAP and verifies:

- the `moodboards` and `moodboard_cards` schemas, the `moodboard_card_type` enum, uniqueness, and check constraints;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- capability gates for `moodboards.read` and `moodboards.manage` across owner/producer/director/crew roles;
- board and card CRUD, complete-replacement updates, and cross-production reference rejection;
- the grid snap rounds a position to the shared eight-unit step;
- the move path writes only the position, the layer, and the version, and the stale `expected_version` raises the `55000` state conflict;
- the image attachment metadata and the private `moodboard-images` bucket controls;
- production cleanup deletes moodboard cards before their boards;
- the two Phase 5B tables are members of the `supabase_realtime` publication.

`supabase/tests/phase6_communication_workflow.test.sql` uses pgTAP and verifies:

- the `channels` and `messages` schemas, the `channel_type` enum, the unique channel-name index, the composite foreign keys, and the check constraints;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- capability gates for `channels.read` and `channels.manage` across owner/producer/crew roles;
- channel CRUD, the duplicate-channel conflict, and complete-replacement updates;
- message posting, the thread reply path, the reply-count trigger, and the two-level thread rule;
- the announcements rule: a member without `channels.manage` cannot post in an `ANNOUNCEMENTS` channel;
- the author-only rule for message edits and deletes;
- production cleanup deletes messages before channels;
- the two Phase 6A tables are members of the `supabase_realtime` publication.

`supabase/tests/phase6b_notification_workflow.test.sql` uses pgTAP and verifies:

- the `notifications`, `notification_preferences`, `unit_alerts`, and `push_tokens` schemas, the three enums, the uniqueness constraints, and the check constraints;
- public wrappers are `security invoker`, private implementations are `security definer`, and both use a fixed empty `search_path`;
- direct authenticated writes are denied while `SELECT` is granted;
- the inbox isolation: a member reads only their own notifications, and a notification of another member is reported as "not found";
- the capability gate for `alerts.manage` across owner/producer/crew roles;
- the message-notification trigger: a message raises a notification for the other members and never for the author;
- the preference rules: the defaults of a member without a stored row, the stored preferences, and the opt-out of a kind;
- the unit-alert broadcast and its fan-out;
- the push-token rules: the unique token, the handover to the member that signs in last, and the owner-only removal;
- the audit row of the unit alert;
- production cleanup deletes the notifications before the unit alerts and the preferences;
- the narrow `service_role` grants of the push dispatcher, including that the service role may not create a notification;
- the `notifications` table is a member of the `supabase_realtime` publication.

## Current limitations

- The local database is fully migrated and tested. The hosted project received `20261213093000_phase3_hosted_catchup.sql` and `20261213100000_phase3_private_grants.sql` over the Postgres connection after a `pg_dump` schema-and-data backup, and its Phase 3 contract was verified in place (RPC signatures, security attributes, execute grants, approval idempotency, cleanup consolidation, and a rolled-back CRUD/authorization round trip). The hosted path was then exercised over HTTP — hosted Auth sign-in, a hosted PostgREST RPC call, and the `/api/v1` production, scene, shot, take, and approval routes — and every verification record was deleted afterwards, so hosted operational row counts are unchanged. The append-only audit trail keeps the verification rows by design, with `production_id` set to `NULL` for the deleted verification productions. Phase 4 was applied the same way: `20261213120000_phase4_hosted_catchup.sql` was run over the Postgres connection after a `pg_dump` backup, the Phase 4 contract was verified in place (enum, table, RLS policy, Realtime membership, RPC wrappers, execute grants, capability matrix, and cleanup order), and the hosted HTTP path was exercised for cut list creation, duplicate rejection, listing, filtering, update, CSV/EDL summaries, and deletion before the verification records were removed. The hosted database is not managed by the Supabase CLI migration ledger, so future schema changes must be applied as reviewed SQL and recorded here. Phase 6A was applied the same way: `20261214111500_phase6a_hosted_catchup.sql` was run over the Postgres connection after a `pg_dump` backup, the Phase 6A contract was verified in place (the enum, the two tables, the RLS policies, the Realtime membership, the RPC wrappers, the execute grants, the capability matrix, the reply-count trigger, and the cleanup order), and the hosted HTTP path was exercised for channel creation, duplicate rejection, listing, a message, a thread reply, the maintained reply count, a message edit, the thread-depth rejection, a post in an announcements channel, the audit trail, and the cleanup before the verification records were removed.
- `shots`, `takes`, `edit_entries`, `production_budgets`, `departments`, `expense_claims`, `moodboards`, and `moodboard_cards` are members of the `supabase_realtime` publication, but no client subscribes to those changes yet. The Phase 6A `channels` and `messages` tables and the Phase 6B `notifications` table are published and **are** subscribed by the web client, scoped to the active production.
- The Phase 6B notification workflow was applied to the hosted project the same way: `20261214121500_phase6b_hosted_catchup.sql` was run over the Postgres connection after a `pg_dump` backup, the Phase 6B contract was verified in place (the three enums, the four tables, the RLS policies, the Realtime membership, the RPC wrappers, the execute grants, the narrow `service_role` grants, the capability matrix, and the cleanup order), and the hosted HTTP path was exercised for the preference defaults and update, the message notification, the unread count, the read markers, the unit-alert broadcast, the capability denial, the inbox isolation, the push-token registration and masking, the unconfigured push dispatch, and the cleanup before the verification records were removed. The real Expo push endpoint was exercised as well: a fake device token was rejected with `DeviceNotRegistered` and the dispatcher removed the dead token, and the notification was correctly not marked as pushed.
- Clip filenames are recorded metadata only; no media files are uploaded or stored.
- Casting photos, expense receipts, and moodboard images use local Supabase Storage only; R2 and Google Drive remain deferred.
- The database role/capability matrix and TypeScript map must be updated together.
- Storage objects are not garbage-collected when a production is deleted. The objects stay in their private buckets but are unreachable, because the storage policies resolve the production from the object path and the production no longer exists. Deleting an expense claim directly removes its receipt object, and deleting a moodboard card or board removes the image objects of its cards.
