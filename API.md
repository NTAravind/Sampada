# API

The Phase 1 through Phase 6B API is implemented by Next.js Route Handlers under `apps/web/src/app/api/v1`. Its source contract is `docs/openapi.yaml`.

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

Clients must not send a user ID, role, membership, or production ownership as authority. The API resolves the user from the verified token.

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

## Phase 2 endpoints

All Phase 2 routes are nested under a production ID. `productionId` and every resource ID are UUIDs.

### Crew

| Method   | Path                                                         | Required authority         | Purpose                               |
| -------- | ------------------------------------------------------------ | -------------------------- | ------------------------------------- |
| `GET`    | `/productions/:productionId/crew`                            | `crew.read`                | List/filter the broad crew directory  |
| `POST`   | `/productions/:productionId/crew`                            | `crew.manage`              | Create a crew record                  |
| `GET`    | `/productions/:productionId/crew/me`                         | `crew.self.read`           | Read the caller's linked crew profile |
| `GET`    | `/productions/:productionId/crew/:crewMemberId`              | `crew.read`                | Read one crew record                  |
| `PATCH`  | `/productions/:productionId/crew/:crewMemberId`              | `crew.manage`              | Update one crew record                |
| `DELETE` | `/productions/:productionId/crew/:crewMemberId`              | `crew.manage`              | Delete one crew record                |
| `PATCH`  | `/productions/:productionId/crew/:crewMemberId/availability` | `crew.availability.manage` | Update a crew record's availability   |

A `CREW_MEMBER` receives `crew.self.read` and `crew.availability.manage`, but not `crew.read`. The database additionally restricts a crew member's availability update to the crew record linked to the caller's own production membership.

Crew list filters are `department`, `availability`, `search`, and `sort` (`name`, `availability`, `createdAt`, `updatedAt`).

### Task categories

| Method   | Path                                                         | Required authority          | Purpose                    |
| -------- | ------------------------------------------------------------ | --------------------------- | -------------------------- |
| `GET`    | `/productions/:productionId/task-categories`                 | Broad or assigned task read | List task categories       |
| `POST`   | `/productions/:productionId/task-categories`                 | `tasks.manage`              | Create a category          |
| `GET`    | `/productions/:productionId/task-categories/:taskCategoryId` | Broad or assigned task read | Read one category          |
| `PATCH`  | `/productions/:productionId/task-categories/:taskCategoryId` | `tasks.manage`              | Update one category        |
| `DELETE` | `/productions/:productionId/task-categories/:taskCategoryId` | `tasks.manage`              | Delete one unused category |

Every production is seeded with these four default categories:

1. `Script & Development`
2. `Casting & Talent`
3. `Locations & Art Direction`
4. `Tech, Crew & Logistics`

Task-category list filters are `search` and `sort` (`name`, `sortOrder`, `createdAt`, `updatedAt`).

### Tasks

| Method   | Path                                       | Required authority          | Purpose         |
| -------- | ------------------------------------------ | --------------------------- | --------------- |
| `GET`    | `/productions/:productionId/tasks`         | Broad or assigned task read | List tasks      |
| `POST`   | `/productions/:productionId/tasks`         | `tasks.manage`              | Create a task   |
| `GET`    | `/productions/:productionId/tasks/:taskId` | Broad or assigned task read | Read one task   |
| `PATCH`  | `/productions/:productionId/tasks/:taskId` | `tasks.manage`              | Update one task |
| `DELETE` | `/productions/:productionId/tasks/:taskId` | `tasks.manage`              | Delete one task |

A task requires a category from the same production. It may include a due date, status, description, up to 100 unique crew assignee IDs, and ordered steps. On create, `assigneeCrewMemberIds` and `steps` become the initial complete lists. On update, each supplied array replaces the persisted list; an omitted array is retained.

Task list filters are `categoryId`, `status`, `assigneeCrewMemberId`, `dueFrom`, `dueTo`, `search`, and `sort` (`title`, `dueDate`, `status`, `createdAt`, `updatedAt`). `dueFrom` must not be later than `dueTo`.

### Casting

| Method   | Path                                                       | Required authority | Purpose                                   |
| -------- | ---------------------------------------------------------- | ------------------ | ----------------------------------------- |
| `GET`    | `/productions/:productionId/casting`                       | `casting.read`     | List casting profiles                     |
| `POST`   | `/productions/:productionId/casting`                       | `casting.manage`   | Create a casting profile                  |
| `GET`    | `/productions/:productionId/casting/:castingActorId`       | `casting.read`     | Read one casting profile                  |
| `PATCH`  | `/productions/:productionId/casting/:castingActorId`       | `casting.manage`   | Update one casting profile                |
| `DELETE` | `/productions/:productionId/casting/:castingActorId`       | `casting.manage`   | Delete one casting profile                |
| `POST`   | `/productions/:productionId/casting/:castingActorId/photo` | `casting.manage`   | Upload or replace a private casting photo |

Casting list filters are `status`, `search`, and `sort` (`name`, `status`, `createdAt`, `updatedAt`).

Photo upload uses `multipart/form-data` with one required `file` field. The API accepts only:

- `image/jpeg`
- `image/png`
- `image/webp`
- maximum 5 MiB

Photos are stored in a private Supabase Storage bucket. The response contains photo metadata and a short-lived signed URL (currently five minutes); it does not expose the storage object path. Uploading again replaces the profile's current photo.

### Planning scenes

| Method   | Path                                         | Required authority | Purpose                       |
| -------- | -------------------------------------------- | ------------------ | ----------------------------- |
| `GET`    | `/productions/:productionId/scenes`          | `scenes.read`      | List planning scenes          |
| `POST`   | `/productions/:productionId/scenes`          | `scenes.manage`    | Create a planning scene       |
| `GET`    | `/productions/:productionId/scenes/:sceneId` | `scenes.read`      | Read one planning scene       |
| `PATCH`  | `/productions/:productionId/scenes/:sceneId` | `scenes.manage`    | Update one planning scene     |
| `DELETE` | `/productions/:productionId/scenes/:sceneId` | `scenes.manage`    | Delete one unreferenced scene |

A scene contains a unique production-local scene number, slugline, optional location and script notes, and sort order. These are planning records for call sheets and the anchor for Phase 3 shots. Scenes themselves never carry shooting state.

Scene list filters are `search` and `sort` (`sceneNumber`, `sortOrder`, `createdAt`, `updatedAt`).

### Call sheets

| Method   | Path                                                            | Required authority              | Purpose                  |
| -------- | --------------------------------------------------------------- | ------------------------------- | ------------------------ |
| `GET`    | `/productions/:productionId/call-sheets`                        | Broad or assigned schedule read | List call sheets         |
| `POST`   | `/productions/:productionId/call-sheets`                        | `schedules.manage`              | Create a call sheet      |
| `GET`    | `/productions/:productionId/call-sheets/:callSheetId`           | Broad or assigned schedule read | Read one call sheet      |
| `PATCH`  | `/productions/:productionId/call-sheets/:callSheetId`           | `schedules.manage`              | Update one call sheet    |
| `DELETE` | `/productions/:productionId/call-sheets/:callSheetId`           | `schedules.manage`              | Delete one call sheet    |
| `POST`   | `/productions/:productionId/call-sheets/:callSheetId/duplicate` | `schedules.manage`              | Duplicate one call sheet |

A call sheet includes the shooting date, day label, crew call, optional first shot/wrap/basecamp/weather/sunset/hospital/notes/status, and three nested lists:

- `scenes`: scene references, descriptions, scheduled times, cast/crew requirements, completion status, and order;
- `crew`: crew-member references, call/preparation/on-set times, and confirmation status;
- `cast`: casting-actor references, call/preparation/on-set times, and confirmation status.

Nested arrays are complete replacement lists when supplied on create or update. An omitted array on update is retained. Every referenced scene, crew member, or casting actor must belong to the same production.

The duplicate request body is optional:

```json
{
  "dayLabel": "Day 12A",
  "shootingDate": "2026-12-23"
}
```

Duplication copies the source sheet's fields and all nested scene, crew, and cast assignments. The overrides are optional: an omitted date preserves the source date, and an omitted label receives a generated unique copy label.

Call-sheet list filters are `status`, `shootingDate`, and `sort` (`shootingDate`, `dayLabel`, `status`, `createdAt`, `updatedAt`).

## Phase 3 endpoints

All Phase 3 routes are nested under a production ID. `productionId`, `sceneId`, `shotId`, and `takeId` are UUIDs.

### Shots

| Method   | Path                                       | Required authority | Purpose                       |
| -------- | ------------------------------------------ | ------------------ | ----------------------------- |
| `GET`    | `/productions/:productionId/shots`         | `shooting.read`    | List shots                    |
| `POST`   | `/productions/:productionId/shots`         | `shooting.manage`  | Create a shot                 |
| `GET`    | `/productions/:productionId/shots/:shotId` | `shooting.read`    | Read one shot                 |
| `PATCH`  | `/productions/:productionId/shots/:shotId` | `shooting.manage`  | Update one shot               |
| `DELETE` | `/productions/:productionId/shots/:shotId` | `shooting.manage`  | Delete one shot and its takes |

A shot belongs to a planning scene and requires `sceneId`, `shotNumber`, and `description`. Optional fields are `framing`, `lensRig`, `productionMethod` (`PRACTICAL`, `HYBRID`, `FULL_VFX`), `cameraRollCard`, and `continuityNotes`. New shots start at `YET_TO_SHOOT`; `shootingStatus` on update accepts `YET_TO_SHOOT`, `ONGOING`, `FINAL_OK`, or `RETAKE`. `shootingStatus`, `approvedBy`, and `approvedAt` are accepted only on update; approval state changes through the approval endpoint.

Shot list filters are `sceneId`, `shootingStatus`, `search`, and `sort` (`shotNumber`, `shootingStatus`, `createdAt`, `updatedAt`).

### Takes

| Method   | Path                                       | Required authority | Purpose         |
| -------- | ------------------------------------------ | ------------------ | --------------- |
| `GET`    | `/productions/:productionId/takes`         | `shooting.read`    | List takes      |
| `POST`   | `/productions/:productionId/takes`         | `shooting.manage`  | Record a take   |
| `GET`    | `/productions/:productionId/takes/:takeId` | `shooting.read`    | Read one take   |
| `PATCH`  | `/productions/:productionId/takes/:takeId` | `shooting.manage`  | Update one take |
| `DELETE` | `/productions/:productionId/takes/:takeId` | `shooting.manage`  | Delete one take |

A take belongs to a shot and requires `shotId`, a positive integer `takeNumber`, and a `clipFilename`. Optional fields are `cameraIdentifier`, `recordingMetadata` (JSON object or `null`), `takeNotes`, and `isFinal`. Clip filenames are recorded metadata; no media file is uploaded.

Take list filters are `shotId`, `isFinal` (`"true"` or `"false"`), and `sort` (`takeNumber`, `isFinal`, `createdAt`, `updatedAt`).

### Shot approval

| Method | Path                                               | Required authority | Purpose                       |
| ------ | -------------------------------------------------- | ------------------ | ----------------------------- |
| `POST` | `/productions/:productionId/shots/:shotId/approve` | `shots.approve`    | Approve a shot against a take |

The body is `{ "takeId": "<uuid>" }`. The take must belong to the shot; otherwise the API returns `409 CONFLICT`. On success the shot becomes `FINAL_OK`, the take is marked final, `approved_by`/`approved_at` are set from the verified caller, and an audit/event pair is written in the same transaction. Approving an already-approved shot with its final take is idempotent and does not duplicate audit rows. Callers without `shots.approve` receive `403 FORBIDDEN`.

Updates use the Phase 2 convention: the service merges the partial body with the existing record and sends a complete row to the update RPC, so omitted fields keep their current values while an explicit `null` clears a nullable column.

## Phase 4 endpoints

All Phase 4 routes are nested under a production ID. `productionId`, `shotId`, `takeId`, and `entryId` are UUIDs.

### Cut list entries

| Method   | Path                                               | Required authority | Purpose                   |
| -------- | -------------------------------------------------- | ------------------ | ------------------------- |
| `GET`    | `/productions/:productionId/edit-entries`          | `edit.read`        | List cut list entries     |
| `POST`   | `/productions/:productionId/edit-entries`          | `edit.manage`      | Create a cut list entry   |
| `GET`    | `/productions/:productionId/edit-entries/:entryId` | `edit.read`        | Read one cut list entry   |
| `PATCH`  | `/productions/:productionId/edit-entries/:entryId` | `edit.manage`      | Update one cut list entry |
| `DELETE` | `/productions/:productionId/edit-entries/:entryId` | `edit.manage`      | Delete one cut list entry |

A cut list entry belongs to a shot of the production and requires `shotId`. Optional fields are `takeId`, `status` (`PENDING`, `SELECTED`, `REJECTED`, `ARCHIVED`), `notes`, `sortOrder`, `reel`, `transition`, and the `sourceIn`, `sourceOut`, `recordIn`, and `recordOut` timecodes (`HH:MM:SS:FF`). A production has at most one entry per shot, so a second entry for the same shot returns `409 CONFLICT`. When `takeId` is supplied, the take must belong to the referenced shot and production; otherwise the API returns `409 CONFLICT`.

The response resolves `shotNumber`, `sceneNumber`, and `clipFilename` from the referenced records, so a cut list can be read without a second lookup.

Cut list list filters are `shotId`, `status`, `search`, and `sort` (`sortOrder`, `status`, `createdAt`, `updatedAt`).

### Cut list summaries

| Method | Path                                                  | Required authority | Purpose                  |
| ------ | ----------------------------------------------------- | ------------------ | ------------------------ |
| `GET`  | `/productions/:productionId/edit-entries/summary.csv` | `edit.read`        | Download the CSV summary |
| `GET`  | `/productions/:productionId/edit-entries/summary.edl` | `edit.read`        | Download the EDL summary |

Both summaries are generated server-side from the stored cut order and cover every entry in the production, not only the current page. The CSV response is `text/csv` and carries the shot, scene, status, reel, transition, timecodes, clip filename, and notes columns. The EDL response is a CMX3600 (`FCM: NON-DROP FRAME`) edit decision list; when an entry has no record timecodes, the record timeline is derived from the source duration so it stays continuous. Both responses are sent with `Content-Disposition: attachment` and `Cache-Control: no-store`.

Updates use the same complete-replacement convention as Phases 2 and 3: omitted fields keep their stored value and an explicit `null` clears a nullable column.

## Phase 5A endpoints

All Phase 5A routes are nested under a production ID. `productionId`, `shotId`, `departmentId`, and `expenseId` are UUIDs.

### Production budget and VFX sandbox

| Method  | Path                                                    | Required authority | Purpose                            |
| ------- | ------------------------------------------------------- | ------------------ | ---------------------------------- |
| `GET`   | `/productions/:productionId/budget`                     | `budgets.read`     | Read the budget overview           |
| `PATCH` | `/productions/:productionId/budget`                     | `budgets.manage`   | Update the VFX cap and contingency |
| `PATCH` | `/productions/:productionId/shots/:shotId/vfx-estimate` | `budgets.manage`   | Set one shot's VFX estimate        |

The budget overview returns the production's VFX settings, the projected VFX spend, and the departmental budgets:

```json
{
  "productionId": "<uuid>",
  "vfx": {
    "cap": 1500000,
    "contingencyPercent": 10,
    "contingencyAmount": 150000,
    "projectedExpenditure": 500000,
    "remaining": 1000000,
    "remainingAfterContingency": 850000,
    "overCap": false,
    "contingencyExceeded": false,
    "estimatedShotCount": 1,
    "byMethod": [
      { "method": "HYBRID", "shotCount": 1, "estimatedAmount": 500000 }
    ]
  },
  "departments": []
}
```

The VFX sandbox is an estimate sandbox, not an accounting ledger: `projectedExpenditure` is the sum of the persisted `estimatedVfxCost` values on shots whose production method is `HYBRID` or `FULL_VFX`, and `remaining` is `cap - projectedExpenditure`. A `PRACTICAL` shot never contributes. `overCap` is true when the projection exceeds the cap, and `contingencyExceeded` is true when `remainingAfterContingency` is negative. `byMethod[].shotCount` counts every shot of that method, while `estimatedShotCount` counts only the shots that carry an estimate.

The `PATCH /budget` body accepts `vfxCap` and `vfxContingencyPercent`; at least one field is required. Omitted fields keep their stored value, so a cap-only update does not reset the contingency. `vfxCap` must be zero or greater and `vfxContingencyPercent` must be between 0 and 100.

The `PATCH /shots/:shotId/vfx-estimate` body is `{ "estimatedVfxCost": <number|null> }`. A `null` clears the estimate. The shot must belong to the production, and the value must be zero or greater.

### Departmental budgets

| Method   | Path                                                   | Required authority | Purpose                        |
| -------- | ------------------------------------------------------ | ------------------ | ------------------------------ |
| `GET`    | `/productions/:productionId/departments`               | `budgets.read`     | List departmental budgets      |
| `POST`   | `/productions/:productionId/departments`               | `budgets.manage`   | Create a departmental budget   |
| `GET`    | `/productions/:productionId/departments/:departmentId` | `budgets.read`     | Read one departmental budget   |
| `PATCH`  | `/productions/:productionId/departments/:departmentId` | `budgets.manage`   | Update one departmental budget |
| `DELETE` | `/productions/:productionId/departments/:departmentId` | `budgets.manage`   | Delete one departmental budget |

A department requires `name` (2-80 characters) and a `code` matching `^[A-Z][A-Z0-9_]{1,15}$`. The code is unique per production, so a duplicate code returns `409 CONFLICT`. `allocatedAmount` defaults to `0` and must be zero or greater.

Every production is seeded with four departments on creation: **Camera** (`CAMERA`), **Art** (`ART`), and **Sound** (`SOUND`) with no allocation, and **Marketing** (`MARKETING`) with an allocation of `2000000`. **VFX is deliberately not seeded**: the VFX spend is tracked by the per-shot estimates in the sandbox, not by a departmental budget.

The response resolves `spentAmount` from the approved and reimbursed expense claims of that department and `remainingAmount` as `allocatedAmount - spentAmount`.

A department that still has expense claims cannot be deleted; the API returns `409 CONFLICT`.

### Expense claims

| Method   | Path                                                       | Required authority | Purpose                     |
| -------- | ---------------------------------------------------------- | ------------------ | --------------------------- |
| `GET`    | `/productions/:productionId/expenses`                      | `expenses.submit`  | List expense claims         |
| `POST`   | `/productions/:productionId/expenses`                      | `expenses.submit`  | Submit an expense claim     |
| `GET`    | `/productions/:productionId/expenses/:expenseId`           | `expenses.submit`  | Read one expense claim      |
| `PATCH`  | `/productions/:productionId/expenses/:expenseId`           | `expenses.submit`  | Edit one pending claim      |
| `DELETE` | `/productions/:productionId/expenses/:expenseId`           | `expenses.submit`  | Delete one pending claim    |
| `POST`   | `/productions/:productionId/expenses/:expenseId/receipt`   | `expenses.submit`  | Attach a private receipt    |
| `POST`   | `/productions/:productionId/expenses/:expenseId/approve`   | `expenses.review`  | Approve a pending claim     |
| `POST`   | `/productions/:productionId/expenses/:expenseId/reject`    | `expenses.review`  | Reject a pending claim      |
| `POST`   | `/productions/:productionId/expenses/:expenseId/reimburse` | `expenses.review`  | Mark an approved claim paid |

An expense claim requires `departmentId`, `category` (2-80 characters), `description` (2-2000 characters), a positive `amount`, and a `paymentMode` (`UPI`, `CASH`, or `CARD`). The department must belong to the production.

A claim starts at `PENDING`. Only the claimant can edit or delete their own claim, and only while it is `PENDING`; any other combination returns `403 FORBIDDEN` or `409 CONFLICT`. The lifecycle is `PENDING` → `APPROVED` → `REIMBURSED`, with `PENDING` → `REJECTED` as the alternative branch. Approving or rejecting a claim that is not `PENDING` returns `409 CONFLICT`, and reimbursing a claim that is not `APPROVED` returns `409 CONFLICT`. Reimbursement requires a non-empty `reference` (up to 120 characters).

The review body is `{ "note": "<string>" }` and is optional; an empty note is stored as `null`. The reimbursement body is `{ "reference": "<string>" }` and is required.

Expense list filters are `departmentId`, `status` (`PENDING`, `APPROVED`, `REIMBURSED`, `REJECTED`), `mine` (`"true"` or `"false"`), and `sort` (`amount`, `status`, `createdAt`, `updatedAt`). The response is paginated in the standard envelope.

A caller sees the claims of a production when they hold `expenses.review`, or when the claim is their own. A `CREW_MEMBER` holds `expenses.submit` and therefore sees and submits their own claims without seeing anyone else's.

### Expense receipts

The receipt route accepts `multipart/form-data` with a single `file` field. The file must be a JPEG, PNG, WebP image, or a PDF document, and must not exceed 5 MB; anything else returns `400 VALIDATION_ERROR`. Receipts are stored in the private `expense-receipts` bucket under `{productionId}/{expenseId}/{uuid}.{ext}`. The API never returns a public URL: the response carries a signed URL with a 300-second lifetime, which is regenerated on every read.

A receipt can only be attached while the claim is `PENDING`, and only by the claimant. Replacing a receipt deletes the previous object from the bucket, and deleting a claim deletes its receipt object.

## Phase 5B endpoints

### Moodboards

All Phase 5B routes are nested under a production ID. `productionId`, `moodboardId`, and `cardId` are UUIDs.

| Method   | Path                                                                     | Required authority  | Purpose                         |
| -------- | ------------------------------------------------------------------------ | ------------------- | ------------------------------- |
| `GET`    | `/productions/:productionId/moodboards`                                  | `moodboards.read`   | List the boards of a production |
| `POST`   | `/productions/:productionId/moodboards`                                  | `moodboards.manage` | Create a board                  |
| `GET`    | `/productions/:productionId/moodboards/:moodboardId`                     | `moodboards.read`   | Read one board with its cards   |
| `PATCH`  | `/productions/:productionId/moodboards/:moodboardId`                     | `moodboards.manage` | Update one board                |
| `DELETE` | `/productions/:productionId/moodboards/:moodboardId`                     | `moodboards.manage` | Delete one board                |
| `GET`    | `/productions/:productionId/moodboards/:moodboardId/cards`               | `moodboards.read`   | List the cards of a board       |
| `POST`   | `/productions/:productionId/moodboards/:moodboardId/cards`               | `moodboards.manage` | Create a card                   |
| `PATCH`  | `/productions/:productionId/moodboards/:moodboardId/cards/:cardId`       | `moodboards.manage` | Edit one card                   |
| `DELETE` | `/productions/:productionId/moodboards/:moodboardId/cards/:cardId`       | `moodboards.manage` | Delete one card                 |
| `POST`   | `/productions/:productionId/moodboards/:moodboardId/cards/:cardId/move`  | `moodboards.manage` | Move one card                   |
| `POST`   | `/productions/:productionId/moodboards/:moodboardId/cards/:cardId/image` | `moodboards.manage` | Attach a private image          |

A board requires a `title` of 2-120 characters and accepts an optional `description` of up to 2000 characters. A board update is a complete-replacement payload: omitted fields keep their stored value and an explicit `null` clears the description.

A card requires a `cardType` of `IMAGE`, `TEXT`, or `COLOUR_SWATCH`. A `TEXT` card requires a non-empty `content` (up to 5000 characters); a `COLOUR_SWATCH` card requires a `colourValue` matching `^#[0-9A-Fa-f]{6}$`; an `IMAGE` card may be created empty and receive its image afterwards. `positionX`, `positionY`, `width`, `height`, and `zIndex` are optional and default to `0`, `0`, `240`, `180`, and `0`.

#### Canvas positions and the grid

A position is stored in **canvas units**, not pixels, so the same layout renders correctly at every zoom level. The client renders a card at `position * zoom`, and the server snaps a position to the shared eight-unit grid (`MOODBOARD_GRID_SIZE` in `@sampada/types`, mirrored by `private.snap_to_moodboard_grid`), so the persisted layout is canonical no matter which client moved the card. A position outside `-100000..100000` is rejected with `400 VALIDATION_ERROR`.

#### Optimistic concurrency

Every card carries a `version` that starts at `1` and increments on every update, move, and image attachment. A move or an edit may carry `expectedVersion`; a stale value is rejected with `409 CONFLICT` and the message "The moodboard card was changed by someone else. Reload the board and try again." The database raises `object_not_in_prerequisite_state` (`55000`) for the rejection, which the API maps to a conflict.

The `move` route writes only the position, the layer, and the version, so a drag never rewrites the content of a card. It still writes a `moodboard_card.updated` audit row.

A card edit is a complete-replacement payload: an omitted `content` or `colourValue` keeps the stored value, and an explicit `null` clears it. Clearing the text of a `TEXT` card is rejected with `400 VALIDATION_ERROR`.

#### Moodboard images

The image route accepts `multipart/form-data` with a single `file` field. The file must be a JPEG, PNG, or WebP image and must not exceed 5 MB; anything else returns `400 VALIDATION_ERROR`. Images are stored in the private `moodboard-images` bucket under `{productionId}/{moodboardId}/{cardId}/{uuid}.{ext}`. The API never returns a public URL: the response carries a signed URL with a 300-second lifetime, which is regenerated on every read.

An image can only be attached to an `IMAGE` card. Replacing an image deletes the previous object from the bucket, and deleting a card or a board deletes the image objects of its cards.

## Phase 6A endpoints

### Channels

All Phase 6A routes are nested under a production ID. `productionId`, `channelId`, and `messageId` are UUIDs.

| Method   | Path                                                                         | Required authority | Purpose                           |
| -------- | ---------------------------------------------------------------------------- | ------------------ | --------------------------------- |
| `GET`    | `/productions/:productionId/channels`                                        | `channels.read`    | List the channels of a production |
| `POST`   | `/productions/:productionId/channels`                                        | `channels.manage`  | Create a channel                  |
| `GET`    | `/productions/:productionId/channels/:channelId`                             | `channels.read`    | Read one channel                  |
| `PATCH`  | `/productions/:productionId/channels/:channelId`                             | `channels.manage`  | Update one channel                |
| `DELETE` | `/productions/:productionId/channels/:channelId`                             | `channels.manage`  | Delete one channel                |
| `GET`    | `/productions/:productionId/channels/:channelId/messages`                    | `channels.read`    | List the messages of a channel    |
| `POST`   | `/productions/:productionId/channels/:channelId/messages`                    | `channels.read`    | Post a message                    |
| `GET`    | `/productions/:productionId/channels/:channelId/messages/:messageId`         | `channels.read`    | Read one message                  |
| `PATCH`  | `/productions/:productionId/channels/:channelId/messages/:messageId`         | author only        | Edit one message                  |
| `DELETE` | `/productions/:productionId/channels/:channelId/messages/:messageId`         | author only        | Delete one message                |
| `GET`    | `/productions/:productionId/channels/:channelId/messages/:messageId/replies` | `channels.read`    | List the replies of a thread      |
| `POST`   | `/productions/:productionId/channels/:channelId/messages/:messageId/replies` | `channels.read`    | Reply in a thread                 |

A channel requires a `name` of 2-80 characters and accepts an optional `description` of up to 500 characters. The `channelType` is `GENERAL` (default) or `ANNOUNCEMENTS`. A channel update is a complete-replacement payload: omitted fields keep their stored value and an explicit `null` clears the description.

The channel name is unique inside the production, compared without case and without surrounding whitespace. A duplicate name is rejected with `409 CONFLICT` and the message "A channel with that name already exists in this production."

### Messages and threads

A message requires a `body` of 1-10000 characters. The API never accepts an author: a new message is authored by the authenticated user, and an edit or a delete is authorized against the author stored in the row. A member who is not the author receives `403 FORBIDDEN` for the edit and the delete.

A thread has exactly two levels. A reply must reference a **root** message of the same channel; replying to a reply is rejected with `404 NOT_FOUND`. Deleting a root message removes its replies, and deleting a channel removes its messages.

The `replyCount` of a root message is maintained by the database, so the count always matches the stored replies.

#### Announcements channels

Posting in an `ANNOUNCEMENTS` channel additionally requires `channels.manage`, so an announcements channel stays write-once for the members. A member who posts there receives `403 FORBIDDEN` with the message "Only a producer can post in an announcements channel."

#### Listing

The channel list accepts the standard pagination parameters plus an optional `search` (up to 120 characters) and a `sort` of `name`, `createdAt`, or `updatedAt`. The message list accepts the standard pagination parameters plus a `sort` of `createdAt` or `updatedAt`. Both default to the newest first.

## Phase 6B endpoints

### Notifications

The inbox is personal: every route below reads or writes the notifications of the **authenticated caller** only. `productionId` and `notificationId` are UUIDs.

| Method  | Path                                                       | Required authority | Purpose                                           |
| ------- | ---------------------------------------------------------- | ------------------ | ------------------------------------------------- |
| `GET`   | `/productions/:productionId/notifications`                 | `channels.read`    | List the notifications of the caller              |
| `GET`   | `/productions/:productionId/notifications/unread-count`    | `channels.read`    | Count the unread notifications of the caller      |
| `GET`   | `/productions/:productionId/notifications/:notificationId` | `channels.read`    | Read one notification of the caller               |
| `PATCH` | `/productions/:productionId/notifications/:notificationId` | `channels.read`    | Mark one notification as read                     |
| `POST`  | `/productions/:productionId/notifications/read-all`        | `channels.read`    | Mark every notification of the caller as read     |
| `GET`   | `/productions/:productionId/notification-preferences`      | `channels.read`    | Read the notification preferences of the caller   |
| `PATCH` | `/productions/:productionId/notification-preferences`      | `channels.read`    | Update the notification preferences of the caller |
| `GET`   | `/productions/:productionId/unit-alerts`                   | `channels.read`    | List the unit alerts of a production              |
| `POST`  | `/productions/:productionId/unit-alerts`                   | `alerts.manage`    | Broadcast a unit alert                            |
| `POST`  | `/productions/:productionId/notifications/push-dispatch`   | `channels.read`    | Deliver the pending push notifications            |

A notification belongs to its recipient. A caller who asks for a notification of another member receives `404 NOT_FOUND` with the message "The notification was not found.", and the list route never contains a notification of another member.

The notification list accepts the standard pagination parameters plus an optional `kind` of `MESSAGE` or `UNIT_ALERT` and an optional `unread` boolean, and it defaults to the newest first.

The `PATCH` on a notification marks it as read and returns the updated notification. The `read-all` route marks every unread notification of the caller in the production as read and returns `{ "updated": <count> }`.

#### Notification preferences

A preference update accepts any combination of `messageNotifications`, `unitAlertNotifications`, `pushNotifications`, and `inAppNotifications`, and at least one field. A member without a stored row has the effective defaults (all four on); the read route returns those defaults with an empty `id` and empty timestamps, so the client can render them before the first write. The update is a merge: an omitted field keeps its stored value.

The preferences are read by the database when a notification is raised, so a member that turned a kind off is not notified at all instead of receiving a row that is filtered out later.

#### Unit alerts

A unit alert requires a `title` of 1-120 characters and a `body` of 1-2000 characters, and accepts a `severity` of `INFO` (default), `WARNING`, or `CRITICAL`.

Broadcasting requires the `alerts.manage` capability, which only an owner and a producer hold. A member without it receives `403 FORBIDDEN` with the message "You do not have permission to perform this action." The alert reaches every other member of the production, and the sender is not notified about their own broadcast.

#### Push dispatch

The `push-dispatch` route delivers the pending push notifications of a production through the Expo push service. It is the durable path for the delivery: a scheduler can call it after every mutation.

The response reports what happened: `dispatched`, `sent`, `failed`, `skipped`, and `removedTokens`. A server without the push configuration answers `503 CONFIGURATION_ERROR` with the message "Push delivery is not configured on this server. Set SUPABASE_SERVICE_ROLE_KEY to enable it." instead of pretending that the notifications were delivered.

### Push tokens

| Method   | Path                                      | Required authority | Purpose                            |
| -------- | ----------------------------------------- | ------------------ | ---------------------------------- |
| `GET`    | `/notifications/push-tokens`              | signed in          | List the push tokens of the caller |
| `POST`   | `/notifications/push-tokens`              | signed in          | Register a push token              |
| `DELETE` | `/notifications/push-tokens/:pushTokenId` | owner of the token | Remove a push token                |

A push token requires a `token` of 8-512 characters, a `platform` of `IOS` or `ANDROID`, and an optional `deviceName` of up to 120 characters.

The stored token is a credential that can address the device, so the API never returns it: the response carries only the platform, the device name, and a masked `tokenSuffix` of `••••` plus the last six characters of the token. A caller who asks for a token of another member receives `404 NOT_FOUND`, and only the owner of a token may remove it.

A token is unique. When a device that already registered a token signs in as another user, the token is handed over to that user, so the device follows the person who uses it.

## Assigned-scope behavior

Task/category and call-sheet read routes accept either the broad capability or the assigned-scope capability:

- task reads: `tasks.read` or `tasks.assigned.read`;
- task-category reads: `tasks.read` or `tasks.assigned.read`;
- call-sheet reads: `schedules.read` or `schedules.assigned.read`.

For `CREW_MEMBER`, RLS narrows those results to assigned records. The broad crew, casting, and planning-scene routes remain unavailable. The service intentionally does not infer broad access from assigned-scope access.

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

Unknown query parameters are rejected for Phase 2 list endpoints.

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

Deletion requires `production.delete`. It cascades to memberships, invitations, and Phase 2 production data while retaining audit/event history with a null production reference.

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

Sensitive operations use a process-local limiter keyed by authenticated user and operation:

| Operation                | Limit                   |
| ------------------------ | ----------------------- |
| Create production        | 10 per user per minute  |
| Create invitation        | 20 per user per minute  |
| Accept invitation        | 30 per user per minute  |
| Create crew record       | 30 per user per minute  |
| Update crew record       | 60 per user per minute  |
| Delete crew record       | 30 per user per minute  |
| Update crew availability | 60 per user per minute  |
| Create task category     | 30 per user per minute  |
| Update task category     | 60 per user per minute  |
| Delete task category     | 30 per user per minute  |
| Create task              | 60 per user per minute  |
| Update task              | 120 per user per minute |
| Delete task              | 60 per user per minute  |
| Create casting profile   | 30 per user per minute  |
| Update casting profile   | 60 per user per minute  |
| Delete casting profile   | 30 per user per minute  |
| Upload casting photo     | 20 per user per minute  |
| Create planning scene    | 60 per user per minute  |
| Update planning scene    | 120 per user per minute |
| Delete planning scene    | 60 per user per minute  |
| Create call sheet        | 30 per user per minute  |
| Update call sheet        | 60 per user per minute  |
| Delete call sheet        | 30 per user per minute  |
| Duplicate call sheet     | 30 per user per minute  |
| Create shot              | 60 per user per minute  |
| Update shot              | 120 per user per minute |
| Delete shot              | 60 per user per minute  |
| Approve shot             | 60 per user per minute  |
| Record take              | 60 per user per minute  |
| Update take              | 120 per user per minute |
| Delete take              | 60 per user per minute  |
| Create cut list entry    | 60 per user per minute  |
| Update cut list entry    | 120 per user per minute |
| Delete cut list entry    | 60 per user per minute  |
| Create moodboard         | 60 per user per minute  |
| Update moodboard         | 120 per user per minute |
| Delete moodboard         | 60 per user per minute  |
| Create moodboard card    | 240 per user per minute |
| Update moodboard card    | 240 per user per minute |
| Delete moodboard card    | 240 per user per minute |
| Move moodboard card      | 600 per user per minute |
| Upload moodboard image   | 30 per user per minute  |
| Create channel           | 30 per user per minute  |
| Update channel           | 60 per user per minute  |
| Delete channel           | 30 per user per minute  |
| Create message           | 120 per user per minute |
| Reply in a thread        | 120 per user per minute |
| Update message           | 120 per user per minute |
| Delete message           | 60 per user per minute  |

A limited request returns `429 RATE_LIMITED` with `retryAfterSeconds` in `details`. The limiter is intentionally process-local; a multi-instance deployment requires a shared store.

## Isolation behavior

A caller who is not a member of a production receives `404 NOT_FOUND` for that production or its resources. This prevents both data disclosure and a membership oracle. Capability failures for an accessible production return `403 FORBIDDEN`. Cross-production task/category/scene/crew/cast/shot/take/cut-list/moodboard references are rejected by the database transaction and surface as a safe conflict error. A message that belongs to another channel or another production is not found, and a reply to a message of another production is rejected.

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
- serializes JSON and supports `FormData` photo upload;
- applies a configurable timeout (default 15 seconds);
- unwraps successful envelopes;
- throws `SampadaApiError` with code, status, message, and optional details;
- exposes Phase 1 methods plus `crew`, `taskCategories`, `tasks`, `casting`, `scenes`, `callSheets`, `shots`, `takes`, `editEntries`, `budget`, `departments`, `expenses`, `moodboards`, and `channels` resource groups. The `editEntries` group also exposes `summaryCsv` and `summaryEdl`, which return the raw summary text instead of the JSON envelope. The `moodboards` group also exposes `uploadCardImage`, which posts `multipart/form-data`. The `channels` group also exposes the message and reply methods: `listMessages`, `createMessage`, `getMessage`, `updateMessage`, `removeMessage`, `listReplies`, and `reply`.

Web and mobile both invoke these resource groups from their production-management screens.

## Contract workflow

When changing an endpoint:

1. update `docs/openapi.yaml`;
2. run `pnpm openapi:generate`;
3. update the client and server implementation;
4. update unit/integration tests;
5. run typecheck, lint, tests, and builds.
