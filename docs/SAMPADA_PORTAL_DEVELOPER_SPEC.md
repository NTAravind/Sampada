# SAMPADA PORTAL

## Master Product, Architecture & Engineering Specification

**Document type:** OpenCode implementation specification\
**Product:** SAMPADA PORTAL --- Cinema Production Management System\
**Architecture:** API-first, multi-platform, multi-production\
**Clients:** Next.js Web + Expo Mobile\
**Backend:** Next.js Route Handlers (initial deployment)\
**Database/Auth/Realtime:** Supabase\
**Media storage:** Supabase Storage + Cloudflare R2, with optional
Google Drive integration

------------------------------------------------------------------------

# 1. Product overview

SAMPADA PORTAL is a collaborative operating system for managing the
lifecycle of a film production: pre-production, casting, scheduling,
live shooting, post-production coordination, budgeting, crew expenses,
creative references and team communication.

It is not a video editor and does not initially need to store raw camera
footage. Its core responsibility is to coordinate people, production
data, decisions and media references. Actual footage can remain on
external drives or be stored in an optional cloud media provider.

## Product goals

-   Give each film production a centralized workspace.
-   Allow directors, producers, assistant directors, editors and crew to
    collaborate.
-   Track tasks, cast, crew, schedules, scenes, shots and takes.
-   Hand approved shots from the shoot workflow to the editing workflow.
-   Track production budgets and crew reimbursements.
-   Work consistently across web and mobile.
-   Keep the backend API independent of either client.
-   Support optional media storage without coupling the product to one
    vendor.

## Core workflow

1.  A user creates a production workspace.
2.  The production team adds members, crew and cast.
3.  The team completes pre-production tasks and creates call sheets.
4.  The crew logs scenes, shots and takes during filming.
5.  An authorized user approves a final take.
6.  The approved shot appears in the post-production cut list.
7.  Editors track the edit status and add notes.
8.  Producers track budgets, expenses and reimbursements throughout
    production.

------------------------------------------------------------------------

# 2. Architecture principles

These principles are mandatory.

1.  **API-first:** All business operations go through a versioned
    backend API.
2.  **One backend, multiple clients:** Next.js Web and Expo Mobile
    consume the same API.
3.  **No duplicated business logic:** Do not implement separate shot
    approval, budget calculations or permission rules in the clients.
4.  **Production isolation:** Every production-owned record must be
    scoped to a production and checked for membership/permission.
5.  **Provider abstraction:** Storage operations go through a common
    interface, not directly through R2 or Drive calls in feature
    modules.
6.  **Server-authoritative security:** Never trust client-supplied user
    IDs, roles, production membership or approval state.
7.  **Database-backed state:** Do not use localStorage as the source of
    truth for production data.
8.  **Explicit workflows:** Important state transitions must be
    validated by backend services.
9.  **Auditable operations:** Financial actions, approvals, membership
    changes and sensitive operations must be logged.
10. **Incremental delivery:** Implement and test one phase at a time.

## High-level architecture

``` text
                    ┌───────────────────────┐
                    │     Next.js Web       │
                    │  Admin / Production   │
                    └───────────┬───────────┘
                                │
                                │ HTTPS / JSON
                                │
                    ┌───────────▼───────────┐
                    │    Shared REST API    │
                    │     /api/v1/*         │
                    │                       │
                    │ Auth / Validation     │
                    │ Authorization         │
                    │ Business Services     │
                    │ Repositories          │
                    │ Storage Orchestration │
                    └───────────▲───────────┘
                                │
                                │ HTTPS / JSON
                                │
                    ┌───────────┴───────────┐
                    │      Expo Mobile      │
                    │    On-set / Crew      │
                    └───────────────────────┘

                         Backend services
                  ┌────────────┼─────────────┐
                  │            │             │
          ┌───────▼──────┐ ┌───▼────────┐ ┌──▼────────────┐
          │ Supabase    │ │ Supabase   │ │ Storage       │
          │ PostgreSQL  │ │ Auth       │ │ abstraction   │
          │ + Realtime  │ │            │ │               │
          └─────────────┘ └────────────┘ └──┬────────────┘
                                            │
                                  ┌─────────┴──────────┐
                                  │                    │
                             ┌────▼────┐         ┌─────▼──────┐
                             │ R2      │         │ Google     │
                             │ (media) │         │ Drive      │
                             └─────────┘         └────────────┘
```

## Initial deployment choice

Start with Next.js Route Handlers as the API server. The API can live in
`apps/web` initially. Keep modules, services and repositories separated
so the API can later be extracted into a dedicated service without
rewriting business logic.

Do not create a separate backend deployment on day one unless there is a
concrete operational reason.

------------------------------------------------------------------------

# 3. Technology stack

## Web application

-   Next.js App Router
-   TypeScript
-   Tailwind CSS
-   shadcn/ui
-   TanStack Query for server/API state
-   React Hook Form
-   Zod

Primary users: directors, producers, assistant directors, editors and
production administrators.

## Mobile application

-   Expo
-   React Native
-   TypeScript
-   Expo Router
-   TanStack Query
-   React Hook Form
-   Zod
-   Expo SecureStore
-   Expo Notifications

Primary users: crew, assistant directors, camera departments and
production staff working on set.

## Backend

-   Next.js Route Handlers
-   TypeScript
-   Zod validation
-   Supabase server-side client
-   Modular services and repositories
-   OpenAPI documentation

## Supabase

-   PostgreSQL for structured application data.
-   Auth for user authentication.
-   Realtime for selected live updates.
-   Storage for small application assets such as headshots, receipts and
    moodboard images.
-   RLS as an additional data access boundary.

## Storage

-   Cloudflare R2: recommended primary provider for large footage and
    video proxies.
-   Supabase Storage: small app assets.
-   Google Drive: optional integration for productions already using
    Drive.

## Tooling

-   pnpm workspaces
-   Turborepo
-   ESLint
-   Prettier
-   Vitest or Jest for unit/integration tests
-   Playwright for web end-to-end tests
-   Expo testing appropriate to the mobile workflows

Use current stable compatible package versions when implementation
begins. Do not blindly copy deprecated APIs.

------------------------------------------------------------------------

# 4. Monorepo structure

Use a pnpm + Turborepo monorepo.

``` text
sampada/
├── apps/
│   ├── web/                         # Next.js app and initial API server
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (auth)/
│   │   │   │   ├── (workspace)/
│   │   │   │   └── api/
│   │   │   │       └── v1/
│   │   │   ├── modules/
│   │   │   ├── components/
│   │   │   └── lib/
│   │   └── package.json
│   │
│   └── mobile/                      # Expo application
│       ├── app/
│       ├── src/
│       │   ├── features/
│       │   ├── components/
│       │   └── lib/
│       └── package.json
│
├── packages/
│   ├── api-client/                  # Shared typed API client
│   ├── types/                       # Shared DTOs and domain types
│   ├── validators/                  # Shared Zod schemas where suitable
│   ├── config/                      # Shared lint/TS config
│   └── design-tokens/               # Shared brand tokens
│
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── config.toml
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   ├── SECURITY.md
│   └── DEVELOPMENT.md
│
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

Keep API modules in the web app initially, organized so they can be
extracted later. Do not import Next.js-specific modules into shared
packages.

------------------------------------------------------------------------

# 5. API contract and conventions

All endpoints use:

``` text
/api/v1/
```

Use REST conventions, JSON request/response bodies, consistent errors,
pagination, filtering and server-side validation.

## Example endpoints

``` text
GET     /api/v1/me
GET     /api/v1/productions
POST    /api/v1/productions
GET     /api/v1/productions/:productionId
PATCH   /api/v1/productions/:productionId
DELETE  /api/v1/productions/:productionId

GET     /api/v1/productions/:productionId/members
POST    /api/v1/productions/:productionId/invitations

GET     /api/v1/productions/:productionId/crew
POST    /api/v1/productions/:productionId/crew

GET     /api/v1/productions/:productionId/casting
POST    /api/v1/productions/:productionId/casting

GET     /api/v1/productions/:productionId/tasks
POST    /api/v1/productions/:productionId/tasks

GET     /api/v1/productions/:productionId/scenes
POST    /api/v1/productions/:productionId/scenes

GET     /api/v1/productions/:productionId/shots
POST    /api/v1/productions/:productionId/shots
POST    /api/v1/shots/:shotId/takes
POST    /api/v1/shots/:shotId/approve

GET     /api/v1/productions/:productionId/edit-records
PATCH   /api/v1/edit-records/:editRecordId

GET     /api/v1/productions/:productionId/call-sheets
POST    /api/v1/productions/:productionId/call-sheets

GET     /api/v1/productions/:productionId/budgets
GET     /api/v1/productions/:productionId/expenses
POST    /api/v1/productions/:productionId/expenses
POST    /api/v1/expenses/:expenseId/approve

GET     /api/v1/productions/:productionId/moodboards
POST    /api/v1/productions/:productionId/moodboards

GET     /api/v1/productions/:productionId/channels
POST    /api/v1/channels/:channelId/messages

POST    /api/v1/media/upload-intents
POST    /api/v1/media/:mediaId/complete
GET     /api/v1/media/:mediaId/access-url
DELETE  /api/v1/media/:mediaId
```

The endpoint list is an initial contract, not a requirement to implement
every route in the first phase. Refine endpoint shapes as domain models
are finalized.

## Authentication

1.  User signs in through Supabase Auth.
2.  Client obtains the Supabase access token.
3.  Client sends `Authorization: Bearer <access_token>`.
4.  API verifies the token server-side.
5.  API resolves the user and production membership.
6.  API checks permission for the requested operation.
7.  Service executes the operation.

Do not trust role or membership values supplied by a client.

## Response format

Success:

``` json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Sample Film"
  }
}
```

Error:

``` json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action."
  }
}
```

Use appropriate HTTP status codes. Never return stack traces, secrets or
internal provider credentials.

## API documentation

Generate and maintain an OpenAPI specification. Document:

-   Authentication requirements.
-   Request schemas.
-   Response schemas.
-   Error codes.
-   Pagination.
-   Permissions.
-   State transitions.
-   Upload workflows.

------------------------------------------------------------------------

# 6. Shared API client

Create `packages/api-client` and use it from both web and mobile.

The client should accept:

-   Base URL.
-   Access-token provider.
-   Optional request timeout.
-   Error handling configuration.

Example usage:

``` ts
const api = createSampadaClient({
  baseUrl: API_URL,
  getAccessToken: async () => auth.getAccessToken(),
});

const productions = await api.productions.list();
const shots = await api.shots.list(productionId);
```

The example is illustrative. Implement a typed client based on the
actual OpenAPI contract.

The web and mobile apps must not independently reimplement API request
logic.

Use platform-specific secure token handling:

-   Web: Supabase's recommended secure session handling for the chosen
    Next.js setup.
-   Mobile: Expo SecureStore for persisted credentials/session material
    as appropriate.

Never put service-role keys or storage provider secrets in the shared
client.

------------------------------------------------------------------------

# 7. Workspace model and permissions

A user can participate in multiple productions and may have a different
role in each production.

Example:

-   Production A: Director.
-   Production B: Editor.
-   Production C: Crew Member.

Each production has isolated records and members.

## Initial roles

### OWNER / PRODUCER

-   Manage production settings.
-   Invite and remove members.
-   Manage budgets.
-   Approve expenses.
-   Access all modules.

### DIRECTOR

-   Manage casting.
-   Manage shooting information.
-   Approve shots.
-   Access moodboards.
-   View production progress.

### FIRST ASSISTANT DIRECTOR

-   Manage schedules and call sheets.
-   Track scenes and shots.
-   Coordinate crew.
-   Update on-set progress.

### EDITOR

-   Access approved shots.
-   Manage editing pipeline.
-   Add timecode notes.
-   Export editing summaries.

### DOP / CAMERA / DIT

-   Access shooting information.
-   Record takes and camera clip details.
-   Update permitted shooting fields.

### LINE PRODUCER

-   Manage expenses.
-   Track departmental budgets.
-   Manage reimbursement approvals.

### CREW MEMBER

-   View assigned schedules.
-   View permitted production information.
-   Submit expenses.
-   Receive notifications.

Implement permissions as explicit capabilities rather than scattering
role-name checks throughout the code. Role-to-capability mappings should
be centralized and tested.

Enforce permissions in backend services and database policies. Hiding UI
controls is not security.

------------------------------------------------------------------------

# 8. Functional modules

## Module 01 --- Executive Overview

Create the production dashboard.

Features:

-   Production title and logline.
-   Director and producer information.
-   Pre-production completion.
-   Shooting completion.
-   Post-production completion.
-   Crew presence/status.
-   Studio bulletin announcements.
-   Interactive digital clapperboard.

Clapperboard fields:

-   Scene.
-   Shot.
-   Roll / take.

The clap action increments the take counter according to the active
production/session workflow.

Dashboard metrics must be derived from real database data, not hardcoded
values.

## Module 02 --- Pre-production tasks

Categories:

1.  Script & Development.
2.  Casting & Talent.
3.  Locations & Art Direction.
4.  Tech, Crew & Logistics.

Features:

-   Create, edit and delete tasks.
-   Assign crew members.
-   Set due dates.
-   Add descriptions.
-   Mark complete.
-   Add custom steps/categories.
-   Filter by category, status and assignee.

Task completion updates pre-production progress.

## Module 03 --- Casting and talent

Actor fields:

-   Full name.
-   Age.
-   Character/role.
-   Languages.
-   Contact details.
-   Instagram handle/URL.
-   Photograph.
-   Audition notes.
-   Status.

Statuses:

-   NOT REACHED OUT.
-   REACHED OUT.
-   AVAILABLE.
-   IN CONSIDERATION.
-   SELECTED.
-   REJECTED.

Features:

-   Upload and compress images.
-   Drag and drop on web.
-   Clipboard paste on web.
-   Search and filter.
-   Actor profile CRUD.
-   Status tracking.
-   Optional Instagram metadata resolver.

Instagram URL resolution must be treated as best-effort and subject to
platform access restrictions. Do not promise extraction for every URL.

Store image bytes in object storage and metadata in PostgreSQL.

## Module 04 --- Live Shoot and camera clip logger

This is a critical workflow.

Terminology:

-   Scene: A part of the film's story.
-   Shot: A specific camera setup/view.
-   Take: One attempt at recording a shot.
-   Clip: The recorded video file.

Example:

``` text
Scene 01
  Shot 01
    Take 01 — RETAKE
    Take 02 — RETAKE
    Take 03 — FINAL / OK
```

Scene fields:

-   Production ID.
-   Scene number.
-   Slugline/description.
-   Location.
-   Script notes.
-   Sort order.

Shot fields:

-   Scene ID.
-   Shot number.
-   Description.
-   Framing.
-   Lens/rig.
-   Production method: PRACTICAL / HYBRID / FULL VFX.
-   Camera roll/card.
-   Continuity notes.
-   Shooting status.

Take fields:

-   Shot ID.
-   Take number.
-   Clip filename.
-   Camera identifier.
-   Recording metadata.
-   Take notes.
-   Final selection indicator.
-   Optional linked media asset.

Shooting statuses:

-   YET TO SHOOT.
-   ONGOING.
-   FINAL / OK.
-   RETAKE.

Features:

-   Create scenes and shots.
-   Add multiple takes.
-   Record clip filenames.
-   Select a final take.
-   Update shooting status.
-   Add continuity notes.
-   Filter by scene/status.
-   View shoot progress.
-   Fast mobile shot logging.

### Mandatory approval workflow

When an authorized user approves a shot:

1.  Verify production access and approval permission.
2.  Verify the shot and selected final take.
3.  Validate that the final take belongs to the shot.
4.  Persist approval state and approver metadata.
5.  Create or update the corresponding post-production record.
6.  Preserve final clip filename and continuity/technical metadata.
7.  Emit a production event.
8.  Notify relevant editors when configured.

This operation must be transactional where possible and idempotent.
Repeated requests must not create duplicate editor records.

A shot can be sent back for retake through an explicit, audited state
transition. Define how the editor record behaves when a previously
approved shot is revoked.

## Module 05 --- Call sheets

Support multiple shooting days.

Call sheet fields:

-   Day label.
-   Shooting date.
-   Crew call.
-   First shot.
-   Estimated wrap.
-   Basecamp location.
-   Weather.
-   Sunset.
-   Nearest hospital.
-   First AD notes.

Schedule entries:

-   Scene.
-   Description.
-   Scheduled time.
-   Cast requirements.
-   Crew requirements.
-   Completion status.

Individual reporting details:

-   Call time.
-   Hair/makeup/wardrobe time.
-   On-set time.
-   Confirmation status.

Features:

-   Create/edit/duplicate call sheets.
-   Link scenes to Live Shoot.
-   Track cast and crew confirmations.
-   Copy text summary.
-   Broadcast unit alerts.
-   Print-friendly layout.
-   PDF export.

## Module 06 --- Post-production editor cut list

Only approved shots should enter the cut list automatically.

Display:

-   Scene number.
-   Shot number.
-   Description.
-   Final clip filename.
-   Framing.
-   Lens/rig.
-   Practical/Hybrid/VFX tag.
-   Continuity notes.
-   Editor notes.

Statuses:

-   READY TO CUT.
-   IN ROUGH CUT.
-   VFX / GRADE.
-   LOCKED IN CUT.

Features:

-   Update editing status.
-   Add editor notes.
-   Add timecode notes.
-   Copy clip filename.
-   Filter by scene and status.
-   Export CSV.
-   Export EDL-compatible summaries.

This is an editorial coordination tool, not a replacement for Premiere
Pro or DaVinci Resolve. Do not claim that exporting a summary creates a
fully compatible project/timeline without implementing and testing the
required format.

## Module 07 --- Practical vs VFX budget sandbox

Initial VFX budget cap: ₹15,00,000.

Each shot can be categorized:

-   PRACTICAL.
-   HYBRID.
-   FULL VFX.

Features:

-   Assign production method.
-   Enter estimated cost.
-   Calculate total projected VFX expenditure.
-   Calculate remaining budget.
-   Display contingency.
-   Warn when cap is exceeded.

Use database-backed shot estimates and server-authoritative
calculations. Clearly distinguish estimates from actual expenses.

## Module 08 --- Infinite moodboard

Create a Milanote-style 2D board.

Features:

-   Pan.
-   Zoom between 55% and 150%.
-   Drag cards.
-   Snap to grid.
-   Image cards.
-   Text cards.
-   Colour swatches.
-   Edit/delete cards.
-   Persist layout.

Card fields:

-   ID.
-   Board ID.
-   Type.
-   X/Y position.
-   Width/height.
-   Content.
-   Image URL/reference.
-   Z-index.
-   Created/updated timestamps.

Store image files in object storage. Persist board/card data in
PostgreSQL. Use debounced saves and handle concurrent updates sensibly.

## Module 09 --- Crew directory

Centralized crew fields:

-   Name.
-   Role/title.
-   Department.
-   Contact.
-   Day/project rate.
-   Avatar.
-   Availability/status.

Departments:

-   Direction.
-   Camera.
-   Lighting.
-   Sound.
-   Makeup.
-   Costume.
-   Art Direction.
-   Editing.
-   VFX.
-   Production.
-   Marketing.

Features:

-   CRUD.
-   Search/filter.
-   Availability updates.
-   Task assignment.
-   Call sheet assignment.
-   Expense claimant association.

Do not create separate crew records inside each module. Other modules
should reference the central crew record.

## Module 10 --- Budgets and expense claims

Initial campaign/marketing budget cap: ₹20,00,000.

Features:

-   Departmental budget allocations.
-   Department spending.
-   Remaining budget.
-   Expense submissions.
-   Expense descriptions.
-   Payment mode.
-   Receipt uploads.
-   Reimbursement workflow.

Payment modes:

-   UPI.
-   Cash.
-   Card.

Statuses:

-   PENDING.
-   APPROVED.
-   REIMBURSED.
-   REJECTED.

Expense fields:

-   Claimant.
-   Department.
-   Category.
-   Description.
-   Amount.
-   Payment mode.
-   Receipt reference.
-   Approval metadata.
-   Reimbursement metadata.

Only authorized users can approve/reimburse claims. Audit financial
actions. Keep the VFX budget and campaign/department budgets distinct
unless the product owner explicitly defines a shared accounting model.

## Module 11 --- Channels, alerts and utilities

Initial channels:

-   #General.
-   #Direction.
-   #VFX-Post.
-   #Marketing.

Features:

-   Create channels.
-   Channel membership.
-   Send/read messages.
-   Message history.
-   Threaded discussions.
-   Unit-wide alerts.
-   Notification drawer.
-   Unread counts.
-   Notification preferences.

Use Supabase Realtime for message delivery and selected production
updates. Persist messages in PostgreSQL. Realtime is a delivery
mechanism, not the source of truth.

Additional utilities:

-   Reorder navigation.
-   Rename/hide sections.
-   Edit mode / locked view.
-   JSON workspace export/import.
-   Interactive guided product tour.

------------------------------------------------------------------------

# 9. Media and storage architecture

## Important distinction

The initial production workflow does not require actual video uploads.
The Live Shoot module must work with clip filenames and references even
when footage remains on a camera card, external drive or NAS.

Video upload and preview management are an optional later capability.

## Storage provider abstraction

Create a provider interface with operations conceptually equivalent to:

-   `createUploadIntent`
-   `completeUpload`
-   `getDownloadUrl`
-   `deleteObject`
-   `getObjectMetadata`
-   `listObjects` where supported

Implement adapters:

1.  Cloudflare R2.
2.  Google Drive.
3.  Supabase Storage.

Feature modules must call the storage service, not provider SDKs
directly.

## Provider responsibilities

### Supabase Storage

Use for:

-   Actor headshots.
-   Moodboard images.
-   Expense receipts.
-   Small documents.
-   App assets.

### Cloudflare R2

Recommended for:

-   Large camera footage.
-   Video proxies.
-   Preview files.
-   Production media archives.

Use the S3-compatible API.

For large files:

-   Use presigned upload URLs.
-   Use multipart uploads where appropriate.
-   Support resumable/retry-safe workflows.
-   Do not stream large video bytes through Next.js server memory.
-   Keep buckets private by default.
-   Issue short-lived signed download access after authorization.

### Google Drive

Optional integration for productions that already store assets in Drive.

Features:

-   Google OAuth connection.
-   Select a production folder.
-   Import existing media references.
-   Store Drive file IDs and metadata.
-   Access files using the connected account's permissions.
-   Generate authorized access links where supported.

Never assume a Drive file is public. Store refresh tokens securely
server-side, encrypt credentials at rest, and implement
disconnect/revocation handling.

## Media asset model

Suggested fields:

-   ID.
-   Production ID.
-   File name.
-   MIME type.
-   File size.
-   Storage provider.
-   Provider object ID.
-   Storage key/location.
-   Media category.
-   Scene ID (optional).
-   Shot ID (optional).
-   Take ID (optional).
-   Upload status.
-   Duration (optional).
-   Thumbnail reference (optional).
-   Proxy reference (optional).
-   Created by.
-   Created at.

Categories:

-   RAW_FOOTAGE.
-   VIDEO_PROXY.
-   ACTOR_PHOTO.
-   MOODBOARD.
-   RECEIPT.
-   DOCUMENT.
-   OTHER.

Upload states should include a clear lifecycle such as PENDING,
UPLOADING, PROCESSING, READY, FAILED and DELETED where applicable.

Do not build a transcoding pipeline in the first release. Video proxy
generation and in-browser preview can be a later phase.

------------------------------------------------------------------------

# 10. Database model

Use normalized PostgreSQL tables with UUID primary keys, foreign keys,
indexes and timestamps.

Suggested entities:

## Identity and workspace

-   `profiles`
-   `productions`
-   `production_members`
-   `invitations`

## Crew and casting

-   `crew_members`
-   `casting_actors`

## Planning

-   `task_categories`
-   `tasks`

## Production

-   `scenes`
-   `shots`
-   `takes`
-   `call_sheets`
-   `call_sheet_scenes`
-   `call_sheet_cast`
-   `call_sheet_crew`

## Post-production

-   `edit_records`
-   `editor_notes`

## Finance

-   `departments`
-   `budgets`
-   `budget_transactions` where needed
-   `expense_claims`
-   `expense_approvals`

## Creative

-   `moodboards`
-   `moodboard_cards`

## Media

-   `storage_connections`
-   `media_assets`
-   `media_upload_sessions`

## Communication

-   `channels`
-   `channel_members`
-   `messages`
-   `message_threads`
-   `notifications`

## System

-   `audit_logs`
-   `production_events`
-   `user_preferences`

Use JSONB only for genuinely flexible metadata, not as a substitute for
relational tables. Add indexes for common filters, foreign keys and
production-scoped queries.

Financial/audit records require deliberate retention and deletion
policies. Do not blindly cascade-delete them when a user or production
is removed.

Create SQL migrations for all schema changes. Generate Supabase
TypeScript database types after migrations.

The final schema must be designed and reviewed before implementing
dependent modules. The list above is a domain inventory, not a fully
specified SQL schema.

------------------------------------------------------------------------

# 11. Realtime and event handling

Use Supabase Realtime for:

-   Crew presence/status where appropriate.
-   Shooting progress.
-   Shot approval updates.
-   Editor cut list updates.
-   Channel messages.
-   Notifications.

Recommended flow:

1.  Client submits an API request.
2.  API authenticates and authorizes.
3.  API validates the request.
4.  Service writes to PostgreSQL.
5.  Database change/event becomes available.
6.  Connected clients receive the update.
7.  TanStack Query cache is invalidated or updated.

The backend remains authoritative. Do not use client-side realtime
messages to authorize business operations.

For important multi-step workflows, use durable database state and
idempotent event handling. Do not assume a browser connection or mobile
device remains online.

------------------------------------------------------------------------

# 12. Mobile application requirements

The Expo app uses the exact same REST API.

Prioritize these workflows:

-   Sign in and select production.
-   Crew dashboard.
-   Today's call sheet.
-   Shooting schedule.
-   Quick scene/shot logging.
-   Add takes.
-   Enter clip filenames.
-   Select final takes if permission allows.
-   Update crew availability.
-   Submit expenses.
-   Upload receipts.
-   Receive push notifications.
-   View relevant channels.
-   Read production announcements.

Mobile UX requirements:

-   Large touch targets.
-   Minimal navigation depth for on-set actions.
-   Clear loading, success and error states.
-   Network/offline indicators.
-   Safe retry behaviour.
-   Secure session handling.

Where practical, allow temporary local drafts for shot logging while
offline. Queue mutations and synchronize when connectivity returns. Use
idempotency keys or equivalent safeguards so retries do not create
duplicate takes or expenses.

Do not assume every web screen needs to be reproduced identically on
mobile. Keep the same business capabilities but optimize the interaction
for mobile.

------------------------------------------------------------------------

# 13. Web application requirements

The web application is the main administrative workspace.

Prioritize:

-   Production dashboard.
-   Production setup.
-   Member and role management.
-   Crew directory.
-   Casting management.
-   Task management.
-   Call sheet editor.
-   Detailed shooting tracker.
-   Post-production cut list.
-   Budget management.
-   Expense approvals.
-   Infinite moodboard.
-   Team communication.
-   Workspace configuration.

Use tables for administrative data and cards where visual organization
is useful. Provide search, filters, sorting and pagination for large
collections.

The shooting tracker should work well on tablets.

------------------------------------------------------------------------

# 14. Design system

Product name: SAMPADA PORTAL.

Visual direction: minimalist, monochrome, architectural and editorial.

Strict four-colour palette:

  Token      Hex         Use
  ---------- ----------- --------------------------------
  BLACK      `#111111`   Main canvas
  GRAPHITE   `#191919`   Panels and cards
  GREY       `#7F7F7F`   Secondary labels
  WHITE      `#FFFFFF`   Primary text and active states

Typography: Manrope.

Design rules:

-   Sharp rectangular geometry.
-   Zero border radius for the main design system.
-   Thin dividers.
-   Minimal visual noise.
-   Strong typography hierarchy.
-   High-contrast active states.
-   Subtle hover interactions.
-   Consistent spacing.
-   Monochrome actor/moodboard imagery by default, with optional colour
    reveal on hover.

Use shared design tokens. Web and mobile should share branding and
visual language without forcing identical layouts.

------------------------------------------------------------------------

# 15. Security requirements

Implement:

-   Supabase Auth.
-   Server-side access-token verification.
-   Production membership checks.
-   Capability-based authorization.
-   Supabase RLS.
-   Private media access.
-   Signed upload/download URLs.
-   OAuth credential encryption.
-   API validation.
-   Rate limiting for sensitive endpoints.
-   Audit logging.
-   Secure environment variables.
-   Safe error responses.

Never:

-   Expose Supabase service-role credentials.
-   Store storage provider secrets in frontend code.
-   Trust client-supplied roles.
-   Allow cross-production data access.
-   Make private production media public by default.
-   Allow unauthorized budget or expense changes.
-   Return long-lived public URLs for private footage.

Test RLS and API authorization independently. RLS is an additional
security layer, not a substitute for backend authorization.

------------------------------------------------------------------------

# 16. Testing requirements

## Unit tests

-   Budget calculations.
-   Shooting progress calculations.
-   Permission checks.
-   Status transitions.
-   Zod schemas.
-   Idempotency behaviour.

## API integration tests

-   Authentication.
-   Production isolation.
-   CRUD operations.
-   Shot approval.
-   Editor cut list synchronization.
-   Expense approval.
-   Upload authorization.
-   Storage provider failure handling.

## End-to-end tests

1.  Create a production.
2.  Add crew.
3.  Create a casting profile.
4.  Create a scene and shot.
5.  Record multiple takes.
6.  Approve a final take.
7.  Verify the editor cut list.
8.  Submit an expense.
9.  Approve a reimbursement.

## Cross-platform tests

Verify that records created from the website are visible in the mobile
application and vice versa.

Test unauthorized access, cross-production access and offline retry
behaviour.

------------------------------------------------------------------------

# 17. Development phases and acceptance criteria

Do not implement all modules in one pass.

## Phase 1 --- Foundation

Implement:

-   Monorepo setup.
-   Next.js web app.
-   Expo app shell.
-   Supabase configuration.
-   Database migrations.
-   Authentication.
-   Production workspaces.
-   Membership and permissions.
-   API conventions.
-   Shared API client.
-   OpenAPI documentation.

**Acceptance criteria:**

-   User can sign in.
-   User can create a production.
-   User can invite/add a member through the supported workflow.
-   Membership roles are enforced by the API.
-   Web and mobile can retrieve the same production data.
-   Cross-production access is blocked.

## Phase 2 --- Production management

Implement:

-   Crew directory.
-   Pre-production tasks.
-   Casting.
-   Call sheets.

**Acceptance criteria:**

-   Crew data is shared across modules.
-   Tasks can be assigned to crew.
-   Casting profiles and photos persist.
-   Call sheets can be created and linked to production scenes.
-   Web and mobile see consistent records.

## Phase 3 --- Shooting workflow

Implement:

-   Scenes.
-   Shots.
-   Takes.
-   Camera clip logger.
-   Final approval.
-   Realtime updates.

**Acceptance criteria:**

-   A shot can have multiple takes.
-   A final take can be selected.
-   Only authorized users can approve.
-   Approval is idempotent.
-   Approved shots appear in the editor cut list.
-   Clip filename and continuity metadata are preserved.

## Phase 4 --- Post-production

Implement:

-   Editor cut list.
-   Editing statuses.
-   Timecode notes.
-   CSV export.
-   EDL-compatible summary export.

**Acceptance criteria:**

-   Editors see approved shots only.
-   Editing status persists.
-   Notes persist.
-   Exports contain the expected scene/shot/clip information.

## Phase 5 --- Finance and creative

Implement:

-   VFX budget simulator.
-   Departmental budgets.
-   Expense claims.
-   Receipt uploads.
-   Moodboard canvas.

**Acceptance criteria:**

-   Budget calculations use persisted data.
-   Expense approval is permission-checked and audited.
-   Receipts are stored privately.
-   Moodboard layout persists across devices.

## Phase 6 --- Communication

Implement:

-   Channels.
-   Messages.
-   Threads.
-   Notifications.
-   Unit alerts.
-   Expo push notifications.

**Acceptance criteria:**

-   Messages persist.
-   Authorized members receive live updates.
-   Notification preferences are respected.
-   Push tokens are registered and managed securely.

## Phase 7 --- Media storage

Implement:

-   Storage abstraction.
-   R2 adapter.
-   Google Drive adapter.
-   Media asset management.
-   Secure upload/download.
-   Optional video preview support.

**Acceptance criteria:**

-   Provider-specific details are hidden behind the storage service.
-   Large uploads do not pass through Next.js server memory.
-   Private objects require authorized access.
-   Media records can link to scenes, shots and takes.
-   The application still works when no video storage provider is
    connected.

## Phase 8 --- Production readiness

Implement:

-   Security review.
-   RLS audit.
-   Performance testing.
-   Mobile testing.
-   Error handling.
-   Monitoring.
-   Backup/recovery procedures.
-   Deployment documentation.

**Acceptance criteria:**

-   Critical workflows pass automated tests.
-   No known cross-production access vulnerability.
-   Secrets are not exposed.
-   Deployment and recovery steps are documented.

------------------------------------------------------------------------

# 18. OpenCode execution instructions

Before writing code:

1.  Inspect the repository and existing implementation.
2.  Identify conventions, dependencies and existing working features.
3.  Do not overwrite working functionality without understanding it.
4.  Produce a concise implementation plan.
5.  Identify required environment variables.
6.  Design and document the database schema.
7.  Define API contracts.
8.  Record important architectural decisions.

Then implement Phase 1 only.

After Phase 1:

-   Run type checks.
-   Run lint.
-   Run tests.
-   Run database migrations against the configured development project.
-   Verify authentication and authorization.
-   Verify web and mobile use the same API.
-   Update progress documentation.

Do not move to the next phase until the current phase meets its
acceptance criteria.

Maintain these documents:

-   `README.md`
-   `ARCHITECTURE.md`
-   `API.md`
-   `DATABASE.md`
-   `SECURITY.md`
-   `DEVELOPMENT.md`
-   `DEVELOPMENT_PROGRESS.md`
-   `.env.example`

`DEVELOPMENT_PROGRESS.md` must track:

-   Current phase.
-   Completed modules.
-   Pending modules.
-   Tests run and their results.
-   Known bugs.
-   Architectural decisions.
-   Required external credentials.
-   Next implementation tasks.

Do not mark features complete unless they are implemented and tested.

Do not create fake backend functionality or placeholder buttons that
appear functional.

Use realistic demo data only in development environments.

If an external integration requires credentials, implement its interface
and configuration documentation, and clearly mark it unconfigured until
credentials are supplied. Never pretend it works.

Do not silently change the product requirements. If a requirement is
ambiguous or technically constrained, document the issue and choose the
smallest reversible implementation.

**Immediate task: Inspect the repository and implement Phase 1 only. Do
not start Phase 2 until Phase 1 is tested and documented.**

------------------------------------------------------------------------

# 19. Environment variables

Create `.env.example` with placeholders only.

Suggested variables:

``` env
# App
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_API_URL=

# Supabase public configuration
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Supabase server-only configuration
SUPABASE_SERVICE_ROLE_KEY=

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_ENDPOINT=
R2_PUBLIC_BASE_URL=

# Google Drive OAuth (optional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=

# Mobile
EXPO_PUBLIC_API_URL=
```

Review the exact Supabase key format and SDK conventions at
implementation time. Keep server-only variables out of client bundles.
Do not commit real `.env` files.

------------------------------------------------------------------------

# 20. Important product boundaries and decisions

-   SAMPADA is a production coordination platform, not a nonlinear video
    editor.
-   Raw footage upload is optional and should be implemented after the
    core production workflow.
-   The Live Shoot module must work with filenames alone.
-   Supabase Storage is for application assets; R2 is the preferred
    option for large footage.
-   Google Drive is an optional connected provider, not a hard
    dependency.
-   Web and mobile must use the same API and permission model.
-   The API is the source of business rules; the database is the source
    of persisted state.
-   Realtime is for updates, not authorization.
-   The initial VFX budget cap is ₹15,00,000.
-   The initial campaign/marketing budget cap is ₹20,00,000.
-   Budget caps should be configurable per production rather than
    hardcoded in business logic.

**Final objective:** Deliver one centralized, secure, API-first cinema
production platform with a web application and an Expo mobile
application, sharing the same backend, database, permissions and
production workflows.
