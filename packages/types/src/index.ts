export const PRODUCTION_ROLES = [
  "OWNER",
  "PRODUCER",
  "DIRECTOR",
  "FIRST_ASSISTANT_DIRECTOR",
  "EDITOR",
  "DOP",
  "CAMERA",
  "DIT",
  "LINE_PRODUCER",
  "CREW_MEMBER",
] as const;

export type ProductionRole = (typeof PRODUCTION_ROLES)[number];

export const PRODUCTION_CAPABILITIES = [
  "production.read",
  "production.update",
  "production.delete",
  "members.read",
  "members.manage",
  "invitations.manage",
  "crew.read",
  "crew.manage",
  "crew.self.read",
  "crew.availability.manage",
  "casting.read",
  "casting.manage",
  "tasks.read",
  "tasks.manage",
  "tasks.assigned.read",
  "scenes.read",
  "scenes.manage",
  "schedules.read",
  "schedules.manage",
  "schedules.assigned.read",
  "shooting.read",
  "shooting.manage",
  "shots.approve",
  "edit.read",
  "edit.manage",
  "budgets.read",
  "budgets.manage",
  "expenses.submit",
  "expenses.review",
  "moodboards.read",
  "moodboards.manage",
  "channels.read",
  "channels.manage",
  "alerts.manage",
] as const;

export type ProductionCapability = (typeof PRODUCTION_CAPABILITIES)[number];

const sharedReadCapabilities = [
  "production.read",
  "members.read",
  "channels.read",
] as const satisfies readonly ProductionCapability[];

export const PRODUCTION_ROLE_CAPABILITIES: Readonly<
  Record<ProductionRole, readonly ProductionCapability[]>
> = {
  OWNER: PRODUCTION_CAPABILITIES,
  PRODUCER: PRODUCTION_CAPABILITIES.filter(
    (capability) => capability !== "production.delete",
  ),
  DIRECTOR: [
    ...sharedReadCapabilities,
    "production.update",
    "crew.read",
    "casting.read",
    "casting.manage",
    "tasks.read",
    "tasks.manage",
    "tasks.assigned.read",
    "scenes.read",
    "scenes.manage",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "shooting.manage",
    "shots.approve",
    "edit.read",
    "edit.manage",
    "moodboards.read",
    "moodboards.manage",
  ],
  FIRST_ASSISTANT_DIRECTOR: [
    ...sharedReadCapabilities,
    "production.update",
    "crew.read",
    "crew.manage",
    "crew.availability.manage",
    "casting.read",
    "tasks.read",
    "tasks.manage",
    "tasks.assigned.read",
    "scenes.read",
    "scenes.manage",
    "schedules.read",
    "schedules.manage",
    "schedules.assigned.read",
    "shooting.read",
    "shooting.manage",
    "shots.approve",
    "edit.read",
  ],
  EDITOR: [
    ...sharedReadCapabilities,
    "crew.read",
    "casting.read",
    "tasks.read",
    "tasks.assigned.read",
    "scenes.read",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "edit.read",
    "edit.manage",
  ],
  DOP: [
    ...sharedReadCapabilities,
    "crew.read",
    "tasks.read",
    "tasks.assigned.read",
    "scenes.read",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "shooting.manage",
  ],
  CAMERA: [
    ...sharedReadCapabilities,
    "crew.read",
    "tasks.read",
    "tasks.assigned.read",
    "scenes.read",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "shooting.manage",
  ],
  DIT: [
    ...sharedReadCapabilities,
    "crew.read",
    "tasks.read",
    "tasks.assigned.read",
    "scenes.read",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "shooting.manage",
    "edit.read",
  ],
  LINE_PRODUCER: [
    ...sharedReadCapabilities,
    "crew.read",
    "tasks.read",
    "tasks.assigned.read",
    "scenes.read",
    "schedules.read",
    "schedules.assigned.read",
    "shooting.read",
    "budgets.read",
    "budgets.manage",
    "expenses.submit",
    "expenses.review",
  ],
  CREW_MEMBER: [
    ...sharedReadCapabilities,
    "crew.self.read",
    "crew.availability.manage",
    "tasks.assigned.read",
    "schedules.assigned.read",
    "expenses.submit",
  ],
};

export function roleHasCapability(
  role: ProductionRole,
  capability: ProductionCapability,
): boolean {
  return PRODUCTION_ROLE_CAPABILITIES[role].includes(capability);
}

export const PRODUCTION_STATUSES = ["ACTIVE", "ARCHIVED"] as const;
export type ProductionStatus = (typeof PRODUCTION_STATUSES)[number];

export const INVITATION_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REVOKED",
  "EXPIRED",
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const CREW_DEPARTMENTS = [
  "DIRECTION",
  "CAMERA",
  "LIGHTING",
  "SOUND",
  "MAKEUP",
  "COSTUME",
  "ART_DIRECTION",
  "EDITING",
  "VFX",
  "PRODUCTION",
  "MARKETING",
] as const;

export type CrewDepartment = (typeof CREW_DEPARTMENTS)[number];

export const CREW_AVAILABILITIES = [
  "AVAILABLE",
  "LIMITED",
  "UNAVAILABLE",
] as const;

export type CrewAvailability = (typeof CREW_AVAILABILITIES)[number];

export const TASK_STATUSES = [
  "TODO",
  "IN_PROGRESS",
  "BLOCKED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const DEFAULT_TASK_CATEGORY_NAMES = [
  "Script & Development",
  "Casting & Talent",
  "Locations & Art Direction",
  "Tech, Crew & Logistics",
] as const;

export type DefaultTaskCategoryName =
  (typeof DEFAULT_TASK_CATEGORY_NAMES)[number];

export const CASTING_STATUSES = [
  "NOT_REACHED_OUT",
  "REACHED_OUT",
  "AVAILABLE",
  "IN_CONSIDERATION",
  "SELECTED",
  "REJECTED",
] as const;

export type CastingStatus = (typeof CASTING_STATUSES)[number];

export const CASTING_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type CastingPhotoMimeType = (typeof CASTING_PHOTO_MIME_TYPES)[number];

export const CASTING_PHOTO_MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const CALL_SHEET_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type CallSheetStatus = (typeof CALL_SHEET_STATUSES)[number];

export const CALL_SHEET_SCENE_COMPLETION_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
] as const;

export type CallSheetSceneCompletionStatus =
  (typeof CALL_SHEET_SCENE_COMPLETION_STATUSES)[number];

export const CONFIRMATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "DECLINED",
] as const;

export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export const API_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "CONFLICT",
  "RATE_LIMITED",
  "CONFIGURATION_ERROR",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorBody;
}

export interface PageInfo {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pageInfo: PageInfo;
}

export interface ProfileDto {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionDto {
  id: string;
  name: string;
  slug: string;
  logline: string | null;
  status: ProductionStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  role: ProductionRole;
}

export interface ProductionMemberDto {
  id: string;
  productionId: string;
  userId: string;
  role: ProductionRole;
  profile: Pick<ProfileDto, "id" | "email" | "displayName" | "avatarUrl">;
  joinedAt: string;
  createdAt: string;
}

export interface InvitationDto {
  id: string;
  productionId: string;
  email: string;
  role: ProductionRole;
  status: InvitationStatus;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface InvitationCreatedDto extends InvitationDto {
  token: string;
  acceptUrl: string;
}

export interface MeDto {
  user: {
    id: string;
    email: string;
  };
  profile: ProfileDto;
  productions: Array<
    Pick<ProductionDto, "id" | "name" | "slug" | "status" | "role">
  >;
}

export interface AcceptInvitationDto {
  invitationId: string;
  production: Pick<ProductionDto, "id" | "name" | "slug" | "status" | "role">;
}

export interface CrewMemberDto {
  id: string;
  productionId: string;
  productionMemberId: string | null;
  name: string;
  title: string;
  department: CrewDepartment;
  email: string | null;
  phone: string | null;
  dayRate: number | null;
  projectRate: number | null;
  currency: "INR";
  availability: CrewAvailability;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrewMemberCreateRequest {
  productionMemberId?: string | null;
  name: string;
  title: string;
  department: CrewDepartment;
  email?: string | null;
  phone?: string | null;
  dayRate?: number | null;
  projectRate?: number | null;
  availability?: CrewAvailability;
  notes?: string | null;
}

export interface CrewMemberUpdateRequest {
  productionMemberId?: string | null;
  name?: string;
  title?: string;
  department?: CrewDepartment;
  email?: string | null;
  phone?: string | null;
  dayRate?: number | null;
  projectRate?: number | null;
  availability?: CrewAvailability;
  notes?: string | null;
}

export interface CrewAvailabilityUpdateRequest {
  availability: CrewAvailability;
}

export interface TaskCategoryDto {
  id: string;
  productionId: string;
  name: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCategoryCreateRequest {
  name: string;
  sortOrder?: number;
}

export interface TaskCategoryUpdateRequest {
  name?: string;
  sortOrder?: number;
}

export interface TaskAssigneeDto {
  id: string;
  crewMemberId: string;
  name: string;
  title: string;
  department: CrewDepartment;
}

export interface TaskStepDto {
  id: string;
  label: string;
  completed: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDto {
  id: string;
  productionId: string;
  categoryId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueDate: string | null;
  assignees: TaskAssigneeDto[];
  steps: TaskStepDto[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskStepInput {
  label: string;
  completed: boolean;
  position: number;
}

export interface TaskCreateRequest {
  categoryId: string;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  dueDate?: string | null;
  assigneeCrewMemberIds?: string[];
  steps?: TaskStepInput[];
}

export interface TaskUpdateRequest {
  categoryId?: string;
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  dueDate?: string | null;
  assigneeCrewMemberIds?: string[];
  steps?: TaskStepInput[];
}

export interface CastingPhotoMetadataDto {
  mimeType: CastingPhotoMimeType;
  sizeBytes: number;
  uploadedAt: string;
  signedUrl: string;
}

export interface CastingActorDto {
  id: string;
  productionId: string;
  name: string;
  age: number | null;
  characterRole: string | null;
  languages: string[];
  email: string | null;
  phone: string | null;
  instagramUrl: string | null;
  photo: CastingPhotoMetadataDto | null;
  auditionNotes: string | null;
  status: CastingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CastingActorCreateRequest {
  name: string;
  age?: number | null;
  characterRole?: string | null;
  languages?: string[];
  email?: string | null;
  phone?: string | null;
  instagramUrl?: string | null;
  auditionNotes?: string | null;
  status?: CastingStatus;
}

export interface CastingActorUpdateRequest {
  name?: string;
  age?: number | null;
  characterRole?: string | null;
  languages?: string[];
  email?: string | null;
  phone?: string | null;
  instagramUrl?: string | null;
  auditionNotes?: string | null;
  status?: CastingStatus;
}

export interface SceneDto {
  id: string;
  productionId: string;
  sceneNumber: string;
  slugline: string;
  location: string | null;
  scriptNotes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SceneCreateRequest {
  sceneNumber: string;
  slugline: string;
  location?: string | null;
  scriptNotes?: string | null;
  sortOrder?: number;
}

export interface SceneUpdateRequest {
  sceneNumber?: string;
  slugline?: string;
  location?: string | null;
  scriptNotes?: string | null;
  sortOrder?: number;
}

export interface CallSheetSceneDto {
  id: string;
  callSheetId: string;
  sceneId: string;
  description: string | null;
  scheduledTime: string | null;
  castRequirements: string[];
  crewRequirements: string[];
  completionStatus: CallSheetSceneCompletionStatus;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CallSheetCrewDto {
  id: string;
  callSheetId: string;
  crewMemberId: string;
  name: string;
  title: string;
  department: CrewDepartment;
  callTime: string;
  hairMakeupWardrobeTime: string | null;
  onSetTime: string | null;
  confirmationStatus: ConfirmationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CallSheetCastDto {
  id: string;
  callSheetId: string;
  castingActorId: string;
  name: string;
  characterRole: string | null;
  callTime: string;
  hairMakeupWardrobeTime: string | null;
  onSetTime: string | null;
  confirmationStatus: ConfirmationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CallSheetDto {
  id: string;
  productionId: string;
  status: CallSheetStatus;
  dayLabel: string;
  shootingDate: string;
  crewCall: string;
  firstShot: string | null;
  estimatedWrap: string | null;
  basecampLocation: string | null;
  weather: string | null;
  sunset: string | null;
  nearestHospital: string | null;
  firstAdNotes: string | null;
  scenes: CallSheetSceneDto[];
  crew: CallSheetCrewDto[];
  cast: CallSheetCastDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CallSheetSceneInput {
  sceneId: string;
  description?: string | null;
  scheduledTime?: string | null;
  castRequirements?: string[];
  crewRequirements?: string[];
  completionStatus?: CallSheetSceneCompletionStatus;
  position: number;
}

export interface CallSheetCrewInput {
  crewMemberId: string;
  callTime: string;
  hairMakeupWardrobeTime?: string | null;
  onSetTime?: string | null;
  confirmationStatus?: ConfirmationStatus;
}

export interface CallSheetCastInput {
  castingActorId: string;
  callTime: string;
  hairMakeupWardrobeTime?: string | null;
  onSetTime?: string | null;
  confirmationStatus?: ConfirmationStatus;
}

export interface CallSheetCreateRequest {
  status?: CallSheetStatus;
  dayLabel: string;
  shootingDate: string;
  crewCall: string;
  firstShot?: string | null;
  estimatedWrap?: string | null;
  basecampLocation?: string | null;
  weather?: string | null;
  sunset?: string | null;
  nearestHospital?: string | null;
  firstAdNotes?: string | null;
  scenes?: CallSheetSceneInput[];
  crew?: CallSheetCrewInput[];
  cast?: CallSheetCastInput[];
}

export interface CallSheetUpdateRequest {
  status?: CallSheetStatus;
  dayLabel?: string;
  shootingDate?: string;
  crewCall?: string;
  firstShot?: string | null;
  estimatedWrap?: string | null;
  basecampLocation?: string | null;
  weather?: string | null;
  sunset?: string | null;
  nearestHospital?: string | null;
  firstAdNotes?: string | null;
  scenes?: CallSheetSceneInput[];
  crew?: CallSheetCrewInput[];
  cast?: CallSheetCastInput[];
}

export interface CallSheetDuplicateRequest {
  dayLabel?: string;
  shootingDate?: string;
}

export interface CrewMemberListQuery {
  page?: number;
  pageSize?: number;
  department?: CrewDepartment;
  availability?: CrewAvailability;
  search?: string;
  sort?: "name" | "availability" | "createdAt" | "updatedAt";
}

export interface TaskCategoryListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: "name" | "sortOrder" | "createdAt" | "updatedAt";
}

export interface TaskListQuery {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  status?: TaskStatus;
  assigneeCrewMemberId?: string;
  dueFrom?: string;
  dueTo?: string;
  search?: string;
  sort?: "title" | "dueDate" | "status" | "createdAt" | "updatedAt";
}

export interface CastingActorListQuery {
  page?: number;
  pageSize?: number;
  status?: CastingStatus;
  search?: string;
  sort?: "name" | "status" | "createdAt" | "updatedAt";
}

export interface SceneListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: "sceneNumber" | "sortOrder" | "createdAt" | "updatedAt";
}

export interface CallSheetListQuery {
  page?: number;
  pageSize?: number;
  status?: CallSheetStatus;
  shootingDate?: string;
  sort?: "shootingDate" | "dayLabel" | "status" | "createdAt" | "updatedAt";
}

export type TaskStepInputRequest = TaskStepInput;
export type CallSheetSceneInputRequest = CallSheetSceneInput;
export type CallSheetCrewInputRequest = CallSheetCrewInput;
export type CallSheetCastInputRequest = CallSheetCastInput;

export type CrewMemberResponse = CrewMemberDto;
export type CrewMemberListResponse = PaginatedResponse<CrewMemberDto>;
export type TaskCategoryResponse = TaskCategoryDto;
export type TaskCategoryListResponse = PaginatedResponse<TaskCategoryDto>;
export type TaskResponse = TaskDto;
export type TaskListResponse = PaginatedResponse<TaskDto>;
export type CastingActorResponse = CastingActorDto;
export type CastingActorListResponse = PaginatedResponse<CastingActorDto>;
export type SceneResponse = SceneDto;
export type SceneListResponse = PaginatedResponse<SceneDto>;
export type CallSheetResponse = CallSheetDto;

export const SHOOTING_STATUSES = [
  "YET_TO_SHOOT",
  "ONGOING",
  "FINAL_OK",
  "RETAKE",
] as const;

export type ShootingStatus = (typeof SHOOTING_STATUSES)[number];

export const PRODUCTION_METHODS = ["PRACTICAL", "HYBRID", "FULL_VFX"] as const;

export type ProductionMethod = (typeof PRODUCTION_METHODS)[number];

export interface ShotDto {
  id: string;
  productionId: string;
  sceneId: string;
  shotNumber: string;
  description: string;
  framing: string | null;
  lensRig: string | null;
  productionMethod: ProductionMethod;
  cameraRollCard: string | null;
  continuityNotes: string | null;
  shootingStatus: ShootingStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  /**
   * The estimated VFX cost of the shot. Estimates are financial data, so
   * they are written through the budget-scoped RPC rather than the shooting
   * RPCs.
   */
  estimatedVfxCost: number | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShotCreateRequest {
  sceneId: string;
  shotNumber: string;
  description: string;
  framing?: string | null;
  lensRig?: string | null;
  productionMethod?: ProductionMethod;
  cameraRollCard?: string | null;
  continuityNotes?: string | null;
}

export interface ShotUpdateRequest {
  sceneId?: string;
  shotNumber?: string;
  description?: string;
  framing?: string | null;
  lensRig?: string | null;
  productionMethod?: ProductionMethod;
  cameraRollCard?: string | null;
  continuityNotes?: string | null;
  shootingStatus?: ShootingStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface TakeDto {
  id: string;
  productionId: string;
  shotId: string;
  takeNumber: number;
  clipFilename: string;
  cameraIdentifier: string | null;
  recordingMetadata: Record<string, unknown> | null;
  takeNotes: string | null;
  isFinal: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TakeCreateRequest {
  shotId: string;
  takeNumber: number;
  clipFilename: string;
  cameraIdentifier?: string | null;
  recordingMetadata?: Record<string, unknown> | null;
  takeNotes?: string | null;
  isFinal?: boolean;
}

export interface TakeUpdateRequest {
  shotId?: string;
  takeNumber?: number;
  clipFilename?: string;
  cameraIdentifier?: string | null;
  recordingMetadata?: Record<string, unknown> | null;
  takeNotes?: string | null;
  isFinal?: boolean;
}

// The API derives the approver from the verified caller; the request only
// selects which take the shot is approved against.
export interface ShotApprovalRequest {
  takeId: string;
}

export interface ShotValues {
  sceneId: string;
  shotNumber: string;
  description: string;
  framing?: string | null;
  lensRig?: string | null;
  productionMethod?: "PRACTICAL" | "HYBRID" | "FULL_VFX";
  cameraRollCard?: string | null;
  continuityNotes?: string | null;
  shootingStatus?: ShootingStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface TakeValues {
  shotId: string;
  takeNumber: number;
  clipFilename: string;
  cameraIdentifier?: string | null;
  recordingMetadata?: Record<string, unknown> | null;
  takeNotes?: string | null;
  isFinal?: boolean;
}

export interface ShotApprovalValues {
  shotId: string;
  takeId: string;
}

export type ShotListResponse = PaginatedResponse<ShotDto>;
export type TakeListResponse = PaginatedResponse<TakeDto>;
export type CallSheetListResponse = PaginatedResponse<CallSheetDto>;

export const EDIT_ENTRY_STATUSES = [
  "PENDING",
  "SELECTED",
  "REJECTED",
  "ARCHIVED",
] as const;

export type EditEntryStatus = (typeof EDIT_ENTRY_STATUSES)[number];

/**
 * A cut list entry. The shot, scene, and clip columns are resolved by the API
 * from the referenced records so a cut list can be read (and exported)
 * without a second lookup.
 */
export interface EditEntryDto {
  id: string;
  productionId: string;
  shotId: string;
  takeId: string | null;
  status: EditEntryStatus;
  notes: string | null;
  sortOrder: number;
  reel: string | null;
  transition: string | null;
  sourceIn: string | null;
  sourceOut: string | null;
  recordIn: string | null;
  recordOut: string | null;
  shotNumber: string | null;
  sceneNumber: string | null;
  clipFilename: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EditEntryCreateRequest {
  shotId: string;
  takeId?: string | null;
  status?: EditEntryStatus;
  notes?: string | null;
  sortOrder?: number;
  reel?: string | null;
  transition?: string | null;
  sourceIn?: string | null;
  sourceOut?: string | null;
  recordIn?: string | null;
  recordOut?: string | null;
}

export interface EditEntryUpdateRequest {
  shotId?: string;
  takeId?: string | null;
  status?: EditEntryStatus;
  notes?: string | null;
  sortOrder?: number;
  reel?: string | null;
  transition?: string | null;
  sourceIn?: string | null;
  sourceOut?: string | null;
  recordIn?: string | null;
  recordOut?: string | null;
}

export interface EditEntryValues {
  shotId: string;
  takeId: string | null;
  status: EditEntryStatus;
  notes: string | null;
  sortOrder: number;
  reel: string | null;
  transition: string | null;
  sourceIn: string | null;
  sourceOut: string | null;
  recordIn: string | null;
  recordOut: string | null;
}

export interface EditEntryListQuery {
  page?: number;
  pageSize?: number;
  shotId?: string;
  status?: EditEntryStatus;
  search?: string;
  sort?: "sortOrder" | "status" | "createdAt" | "updatedAt";
}

export type EditEntryResponse = EditEntryDto;
export type EditEntryListResponse = PaginatedResponse<EditEntryDto>;

export interface ShotListQuery {
  page?: number;
  pageSize?: number;
  sceneId?: string;
  shootingStatus?: ShootingStatus;
  search?: string;
  sort?: "shotNumber" | "shootingStatus" | "createdAt" | "updatedAt";
}

export type TakeListQuery = {
  page?: number;
  pageSize?: number;
  shotId?: string;
  isFinal?: boolean;
  sort?: "takeNumber" | "isFinal" | "createdAt" | "updatedAt";
};

// Phase 5A — finance -------------------------------------------------------

export const EXPENSE_PAYMENT_MODES = ["UPI", "CASH", "CARD"] as const;

export type ExpensePaymentMode = (typeof EXPENSE_PAYMENT_MODES)[number];

export const EXPENSE_CLAIM_STATUSES = [
  "PENDING",
  "APPROVED",
  "REIMBURSED",
  "REJECTED",
] as const;

export type ExpenseClaimStatus = (typeof EXPENSE_CLAIM_STATUSES)[number];

export const EXPENSE_RECEIPT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export type ExpenseReceiptMimeType =
  (typeof EXPENSE_RECEIPT_MIME_TYPES)[number];

export const EXPENSE_RECEIPT_MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const EXPENSE_RECEIPT_BUCKET = "expense-receipts";

/** The initial VFX cap from the product spec (INR 15,00,000). */
export const DEFAULT_VFX_BUDGET_CAP = 1_500_000;

/** The initial campaign/marketing cap from the product spec (INR 20,00,000). */
export const DEFAULT_MARKETING_BUDGET_ALLOCATION = 2_000_000;

export interface DepartmentDto {
  id: string;
  productionId: string;
  name: string;
  code: string;
  allocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentCreateRequest {
  name: string;
  code: string;
  allocatedAmount?: number;
}

export interface DepartmentUpdateRequest {
  name?: string;
  code?: string;
  allocatedAmount?: number;
}

export interface ExpenseClaimDto {
  id: string;
  productionId: string;
  claimantUserId: string;
  claimantName: string | null;
  departmentId: string;
  departmentName: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: ExpensePaymentMode;
  status: ExpenseClaimStatus;
  receiptFilename: string | null;
  receiptMimeType: string | null;
  receiptSizeBytes: number | null;
  receiptUrl: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  reimbursementReference: string | null;
  reimbursedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseClaimCreateRequest {
  departmentId: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: ExpensePaymentMode;
}

export interface ExpenseClaimUpdateRequest {
  departmentId?: string;
  category?: string;
  description?: string;
  amount?: number;
  paymentMode?: ExpensePaymentMode;
}

export interface ExpenseClaimReviewRequest {
  note?: string | null;
}

export interface ExpenseClaimReimbursementRequest {
  reference: string;
}

export interface ExpenseClaimListQuery {
  page?: number;
  pageSize?: number;
  departmentId?: string;
  status?: ExpenseClaimStatus;
  mine?: boolean;
  sort?: "createdAt" | "amount" | "status";
}

export interface VfxMethodBreakdownDto {
  method: ProductionMethod;
  shotCount: number;
  estimatedAmount: number;
}

/**
 * The VFX sandbox projects the persisted shot estimates against the
 * production's VFX cap. Estimates are not actual expenses.
 */
export interface VfxBudgetSummaryDto {
  cap: number;
  contingencyPercent: number;
  contingencyAmount: number;
  projectedExpenditure: number;
  remaining: number;
  remainingAfterContingency: number;
  overCap: boolean;
  contingencyExceeded: boolean;
  estimatedShotCount: number;
  byMethod: VfxMethodBreakdownDto[];
}

export interface BudgetOverviewDto {
  productionId: string;
  vfx: VfxBudgetSummaryDto;
  departments: DepartmentDto[];
}

export interface BudgetUpdateRequest {
  vfxCap?: number;
  vfxContingencyPercent?: number;
}

export interface ShotVfxEstimateRequest {
  estimatedVfxCost?: number | null;
}

export type DepartmentListResponse = PaginatedResponse<DepartmentDto>;
export type ExpenseClaimListResponse = PaginatedResponse<ExpenseClaimDto>;

// Phase 5B — moodboard canvas ------------------------------------------------

export const MOODBOARD_CARD_TYPES = ["IMAGE", "TEXT", "COLOUR_SWATCH"] as const;

export type MoodboardCardType = (typeof MOODBOARD_CARD_TYPES)[number];

export const MOODBOARD_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type MoodboardImageMimeType =
  (typeof MOODBOARD_IMAGE_MIME_TYPES)[number];

export const MOODBOARD_IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const MOODBOARD_IMAGE_BUCKET = "moodboard-images";

/**
 * The snap-to-grid step, in canvas units. The database applies the same step
 * in `private.snap_to_moodboard_grid`, so the client and the server agree on
 * where a card lands.
 */
export const MOODBOARD_GRID_SIZE = 8;

/** The zoom range of the canvas, as a percentage. */
export const MOODBOARD_MIN_ZOOM_PERCENT = 55;
export const MOODBOARD_MAX_ZOOM_PERCENT = 150;

/** The default zoom level of a freshly opened board. */
export const MOODBOARD_DEFAULT_ZOOM_PERCENT = 100;

/** The default size of a new card, in canvas units. */
export const MOODBOARD_DEFAULT_CARD_WIDTH = 240;
export const MOODBOARD_DEFAULT_CARD_HEIGHT = 180;

/** The inclusive bounds of a card position, in canvas units. */
export const MOODBOARD_MIN_POSITION = -100_000;
export const MOODBOARD_MAX_POSITION = 100_000;

export interface MoodboardDto {
  id: string;
  productionId: string;
  title: string;
  description: string | null;
  cardCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MoodboardCardDto {
  id: string;
  moodboardId: string;
  productionId: string;
  cardType: MoodboardCardType;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  zIndex: number;
  content: string | null;
  imageFilename: string | null;
  imageMimeType: string | null;
  imageSizeBytes: number | null;
  imageUrl: string | null;
  colourValue: string | null;
  /** The optimistic-concurrency token of the card. */
  version: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/** A board with its cards, the payload the canvas renders. */
export interface MoodboardDetailDto extends MoodboardDto {
  cards: MoodboardCardDto[];
}

export interface MoodboardCreateRequest {
  title: string;
  description?: string | null;
}

export interface MoodboardUpdateRequest {
  title?: string;
  description?: string | null;
}

export interface MoodboardCardCreateRequest {
  cardType: MoodboardCardType;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  content?: string | null;
  colourValue?: string | null;
}

export interface MoodboardCardUpdateRequest {
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  content?: string | null;
  colourValue?: string | null;
  /**
   * The version the client loaded. When it is stale the update is rejected
   * with a conflict instead of overwriting a newer layout.
   */
  expectedVersion?: number;
}

export interface MoodboardCardMoveRequest {
  positionX: number;
  positionY: number;
  zIndex?: number;
  expectedVersion?: number;
}

export interface MoodboardListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: "title" | "createdAt" | "updatedAt";
}

/**
 * The kind of a channel.
 *
 * `GENERAL` accepts a post from every member that can read the channel.
 * `ANNOUNCEMENTS` is write-once for the members: only a caller that holds
 * `channels.manage` may post there.
 */
export const CHANNEL_TYPES = ["GENERAL", "ANNOUNCEMENTS"] as const;

export type ChannelType = (typeof CHANNEL_TYPES)[number];

/** The inclusive bounds of the length of a message body. */
export const MESSAGE_BODY_MIN_LENGTH = 1;
export const MESSAGE_BODY_MAX_LENGTH = 10_000;

export interface ChannelDto {
  id: string;
  productionId: string;
  name: string;
  description: string | null;
  channelType: ChannelType;
  messageCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  channelId: string;
  productionId: string;
  authorId: string;
  body: string;
  /** The root message of the thread, or null for a root message. */
  parentMessageId: string | null;
  /** The number of replies of the thread. */
  replyCount: number;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
}

export interface ChannelCreateRequest {
  name: string;
  description?: string | null;
  channelType?: ChannelType;
}

export interface ChannelUpdateRequest {
  name?: string;
  description?: string | null;
  channelType?: ChannelType;
}

export interface MessageCreateRequest {
  body: string;
}

export interface MessageUpdateRequest {
  body: string;
}

export interface ChannelListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: "name" | "createdAt" | "updatedAt";
}

export interface MessageListQuery {
  page?: number;
  pageSize?: number;
  sort?: "createdAt" | "updatedAt";
}

/**
 * The kind of a notification.
 *
 * `MESSAGE` is raised when a member posts in a channel. `UNIT_ALERT` is
 * raised when a producer broadcasts a unit-wide alert.
 */
export const NOTIFICATION_KINDS = ["MESSAGE", "UNIT_ALERT"] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** How prominently a unit alert is presented. */
export const ALERT_SEVERITIES = ["INFO", "WARNING", "CRITICAL"] as const;

export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

/** The platform of a registered device push token. */
export const PUSH_PLATFORMS = ["IOS", "ANDROID"] as const;

export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

/** The inclusive bounds of the length of a unit-alert title. */
export const UNIT_ALERT_TITLE_MAX_LENGTH = 120;

/** The inclusive bounds of the length of a unit-alert body. */
export const UNIT_ALERT_BODY_MAX_LENGTH = 2000;

/** The inclusive bounds of the length of a push token. */
export const PUSH_TOKEN_MIN_LENGTH = 8;

export interface NotificationDto {
  id: string;
  productionId: string;
  recipientId: string;
  actorId: string | null;
  kind: NotificationKind;
  channelId: string | null;
  messageId: string | null;
  unitAlertId: string | null;
  title: string;
  body: string;
  readAt: string | null;
  pushedAt: string | null;
  createdAt: string;
}

export interface NotificationPreferenceDto {
  id: string;
  userId: string;
  productionId: string;
  messageNotifications: boolean;
  unitAlertNotifications: boolean;
  pushNotifications: boolean;
  inAppNotifications: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UnitAlertDto {
  id: string;
  productionId: string;
  title: string;
  body: string;
  severity: AlertSeverity;
  createdBy: string;
  createdAt: string;
}

export interface PushTokenDto {
  id: string;
  userId: string;
  platform: PushPlatform;
  /**
   * The masked token. The stored token is a credential that can address the
   * device, so only a suffix of it is returned to the client.
   */
  tokenSuffix: string;
  deviceName: string | null;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
}

export interface NotificationListQuery {
  page?: number;
  pageSize?: number;
  kind?: NotificationKind;
  unreadOnly?: boolean;
}

export interface UnitAlertListQuery {
  page?: number;
  pageSize?: number;
  severity?: AlertSeverity;
}

export interface NotificationPreferenceUpdateRequest {
  messageNotifications?: boolean;
  unitAlertNotifications?: boolean;
  pushNotifications?: boolean;
  inAppNotifications?: boolean;
}

export interface UnitAlertCreateRequest {
  title: string;
  body: string;
  severity?: AlertSeverity;
}

export interface PushTokenCreateRequest {
  token: string;
  platform: PushPlatform;
  deviceName?: string | null;
}
