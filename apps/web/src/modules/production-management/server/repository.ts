import "server-only";

import type {
  CallSheetCastDto,
  CallSheetCrewDto,
  CallSheetDto,
  CallSheetSceneDto,
  CastingActorDto,
  CastingPhotoMimeType,
  ChannelDto,
  CrewMemberDto,
  DepartmentDto,
  EditEntryDto,
  EditEntryValues,
  ExpenseClaimDto,
  ExpenseReceiptMimeType,
  MessageDto,
  MoodboardCardDto,
  MoodboardDto,
  MoodboardImageMimeType,
  NotificationDto,
  NotificationPreferenceDto,
  ProductionMethod,
  PushTokenDto,
  SceneDto,
  ShotApprovalValues,
  ShotDto,
  ShotValues,
  TaskCategoryDto,
  TaskDto,
  TakeDto,
  TakeValues,
  UnitAlertDto,
} from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";

type CrewRow = Database["public"]["Tables"]["crew_members"]["Row"];
type TaskCategoryRow = Database["public"]["Tables"]["task_categories"]["Row"];
type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
type TaskAssigneeRow = Database["public"]["Tables"]["task_assignees"]["Row"];
type TaskStepRow = Database["public"]["Tables"]["task_steps"]["Row"];
type CastingActorRow = Database["public"]["Tables"]["casting_actors"]["Row"];
type SceneRow = Database["public"]["Tables"]["scenes"]["Row"];
type CallSheetRow = Database["public"]["Tables"]["call_sheets"]["Row"];
type CallSheetSceneRow =
  Database["public"]["Tables"]["call_sheet_scenes"]["Row"];
type CallSheetCrewRow = Database["public"]["Tables"]["call_sheet_crew"]["Row"];
type CallSheetCastRow = Database["public"]["Tables"]["call_sheet_cast"]["Row"];

type TakeRow = Database["public"]["Tables"]["takes"]["Row"];
type ShotRow = Database["public"]["Tables"]["shots"]["Row"];
type EditEntryRow = Database["public"]["Tables"]["edit_entries"]["Row"];
type ProductionBudgetRow =
  Database["public"]["Tables"]["production_budgets"]["Row"];
type ExpenseClaimRow = Database["public"]["Tables"]["expense_claims"]["Row"];
type DepartmentTotalRow =
  Database["public"]["Views"]["department_budget_totals"]["Row"];
type MoodboardRow = Database["public"]["Tables"]["moodboards"]["Row"];
type MoodboardCardRow = Database["public"]["Tables"]["moodboard_cards"]["Row"];
type ChannelRow = Database["public"]["Tables"]["channels"]["Row"];
type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
type NotificationPreferenceRow =
  Database["public"]["Tables"]["notification_preferences"]["Row"];
type UnitAlertRow = Database["public"]["Tables"]["unit_alerts"]["Row"];
type PushTokenRow = Database["public"]["Tables"]["push_tokens"]["Row"];

/**
 * An expense claim joined with its department. The claimant display name is
 * resolved separately because the claim references `auth.users` directly.
 */
type ExpenseClaimWithRelations = ExpenseClaimRow & {
  departments: { name: string } | null;
};

/**
 * An edit entry joined with the shot and take it references. The relations
 * are optional because the API resolves them through PostgREST embeds.
 */
type EditEntryWithRelations = EditEntryRow & {
  shots: {
    shot_number: string;
    scenes: { scene_number: string } | null;
  } | null;
  takes: { clip_filename: string } | null;
};

export interface RepositoryPage<T> {
  rows: T[];
  total: number;
}

export interface ShotListOptions {
  page: number;
  pageSize: number;
  sceneId?: string;
  shootingStatus?: Database["public"]["Enums"]["shooting_status"];
  search?: string;
  sort?: "shotNumber" | "shootingStatus" | "createdAt" | "updatedAt";
}

export interface TakeListOptions {
  page: number;
  pageSize: number;
  shotId?: string;
  isFinal?: boolean;
  sort?: "takeNumber" | "isFinal" | "createdAt" | "updatedAt";
}

export interface EditEntryListOptions {
  page: number;
  pageSize: number;
  shotId?: string;
  status?: Database["public"]["Enums"]["edit_entry_status"];
  search?: string;
  sort?: "sortOrder" | "status" | "createdAt" | "updatedAt";
}

export interface ExpenseClaimListOptions {
  page: number;
  pageSize: number;
  departmentId?: string;
  status?: Database["public"]["Enums"]["expense_claim_status"];
  mine?: boolean;
  claimantUserId: string;
  sort?: "createdAt" | "amount" | "status";
}

export interface MoodboardListOptions {
  page: number;
  pageSize: number;
  search?: string;
  sort?: "title" | "createdAt" | "updatedAt";
}

export interface ChannelListOptions {
  page: number;
  pageSize: number;
  search?: string;
  sort?: "name" | "createdAt" | "updatedAt";
}

export interface MessageListOptions {
  page: number;
  pageSize: number;
  sort?: "createdAt" | "updatedAt";
}

export interface NotificationListOptions {
  page: number;
  pageSize: number;
  kind?: Database["public"]["Enums"]["notification_kind"];
  unreadOnly?: boolean;
}

export interface UnitAlertListOptions {
  page: number;
  pageSize: number;
  severity?: Database["public"]["Enums"]["alert_severity"];
}

export interface CrewMemberListOptions {
  page: number;
  pageSize: number;
  department?: Database["public"]["Enums"]["crew_department"];
  availability?: Database["public"]["Enums"]["crew_availability"];
  search?: string;
  sort?: "name" | "availability" | "createdAt" | "updatedAt";
}

export interface TaskCategoryListOptions {
  page: number;
  pageSize: number;
  search?: string;
  sort?: "name" | "sortOrder" | "createdAt" | "updatedAt";
}

export interface TaskListOptions {
  page: number;
  pageSize: number;
  categoryId?: string;
  status?: Database["public"]["Enums"]["task_status"];
  assigneeCrewMemberId?: string;
  dueFrom?: string;
  dueTo?: string;
  search?: string;
  sort?: "title" | "dueDate" | "status" | "createdAt" | "updatedAt";
}

export interface CastingActorListOptions {
  page: number;
  pageSize: number;
  status?: Database["public"]["Enums"]["casting_status"];
  search?: string;
  sort?: "name" | "status" | "createdAt" | "updatedAt";
}

export interface SceneListOptions {
  page: number;
  pageSize: number;
  search?: string;
  sort?: "sceneNumber" | "sortOrder" | "createdAt" | "updatedAt";
}

export interface CallSheetListOptions {
  page: number;
  pageSize: number;
  status?: Database["public"]["Enums"]["call_sheet_status"];
  shootingDate?: string;
  sort?: "shootingDate" | "dayLabel" | "status" | "createdAt" | "updatedAt";
}

export interface CrewMemberValues {
  productionMemberId: string | null;
  name: string;
  title: string;
  department: Database["public"]["Enums"]["crew_department"];
  email: string | null;
  phone: string | null;
  dayRate: number | null;
  projectRate: number | null;
  availability: Database["public"]["Enums"]["crew_availability"];
  notes: string | null;
}

export interface TaskCategoryValues {
  name: string;
  sortOrder?: number;
}

export interface TaskValues {
  categoryId: string;
  title: string;
  description: string | null;
  status: Database["public"]["Enums"]["task_status"];
  dueDate: string | null;
  assigneeCrewMemberIds: string[];
  steps: Array<{
    label: string;
    completed: boolean;
    position: number;
  }>;
}

export interface CastingActorValues {
  name: string;
  age: number | null;
  characterRole: string | null;
  languages: string[];
  email: string | null;
  phone: string | null;
  instagramUrl: string | null;
  auditionNotes: string | null;
  status: Database["public"]["Enums"]["casting_status"];
}

export interface SceneValues {
  sceneNumber: string;
  slugline: string;
  location: string | null;
  scriptNotes: string | null;
  sortOrder: number;
}

export interface CallSheetValues {
  status: Database["public"]["Enums"]["call_sheet_status"];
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
  scenes: Array<{
    sceneId: string;
    description: string | null;
    scheduledTime: string | null;
    castRequirements: string[];
    crewRequirements: string[];
    completionStatus: Database["public"]["Enums"]["call_sheet_completion_status"];
    position: number;
  }>;
  crew: Array<{
    crewMemberId: string;
    callTime: string;
    hairMakeupWardrobeTime: string | null;
    onSetTime: string | null;
    confirmationStatus: Database["public"]["Enums"]["call_sheet_confirmation_status"];
  }>;
  cast: Array<{
    castingActorId: string;
    callTime: string;
    hairMakeupWardrobeTime: string | null;
    onSetTime: string | null;
    confirmationStatus: Database["public"]["Enums"]["call_sheet_confirmation_status"];
  }>;
}

const CASTING_PHOTO_BUCKET = "casting-photos";
const CASTING_PHOTO_URL_TTL_SECONDS = 300;

const EXPENSE_RECEIPT_BUCKET = "expense-receipts";
const EXPENSE_RECEIPT_URL_TTL_SECONDS = 300;

const MOODBOARD_IMAGE_BUCKET = "moodboard-images";
const MOODBOARD_IMAGE_URL_TTL_SECONDS = 300;

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function receiptExtension(mimeType: ExpenseReceiptMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "application/pdf":
      return "pdf";
  }
}

function moodboardImageExtension(mimeType: MoodboardImageMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

function toMoodboardDto(row: MoodboardRow, cardCount: number): MoodboardDto {
  return {
    id: row.id,
    productionId: row.production_id,
    title: row.title,
    description: row.description,
    cardCount,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMoodboardCardDto(
  row: MoodboardCardRow,
  imageUrl: string | null,
): MoodboardCardDto {
  return {
    id: row.id,
    moodboardId: row.moodboard_id,
    productionId: row.production_id,
    cardType: row.card_type,
    positionX: Number(row.position_x),
    positionY: Number(row.position_y),
    width: Number(row.width),
    height: Number(row.height),
    zIndex: row.z_index,
    content: row.content,
    imageFilename: row.image_filename,
    imageMimeType: row.image_mime_type,
    imageSizeBytes: row.image_size_bytes,
    imageUrl,
    colourValue: row.colour_value,
    version: row.version,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toChannelDto(row: ChannelRow, messageCount: number): ChannelDto {
  return {
    id: row.id,
    productionId: row.production_id,
    name: row.name,
    description: row.description,
    channelType: row.channel_type,
    messageCount,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessageDto(row: MessageRow): MessageDto {
  return {
    id: row.id,
    channelId: row.channel_id,
    productionId: row.production_id,
    authorId: row.author_id,
    body: row.body,
    parentMessageId: row.parent_message_id,
    replyCount: row.reply_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    editedAt: row.edited_at,
  };
}

function toNotificationDto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    productionId: row.production_id,
    recipientId: row.recipient_id,
    actorId: row.actor_id,
    kind: row.kind,
    channelId: row.channel_id,
    messageId: row.message_id,
    unitAlertId: row.unit_alert_id,
    title: row.title,
    body: row.body,
    readAt: row.read_at,
    pushedAt: row.pushed_at,
    createdAt: row.created_at,
  };
}

function toNotificationPreferenceDto(
  row: NotificationPreferenceRow,
): NotificationPreferenceDto {
  return {
    id: row.id,
    userId: row.user_id,
    productionId: row.production_id,
    messageNotifications: row.message_notifications,
    unitAlertNotifications: row.unit_alert_notifications,
    pushNotifications: row.push_notifications,
    inAppNotifications: row.in_app_notifications,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toUnitAlertDto(row: UnitAlertRow): UnitAlertDto {
  return {
    id: row.id,
    productionId: row.production_id,
    title: row.title,
    body: row.body,
    severity: row.severity,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

/**
 * The stored push token is a credential that can address the device, so only
 * a suffix of it is handed to the client.
 */
function maskPushToken(token: string): string {
  if (token.length <= 6) {
    return "••••";
  }
  return `••••${token.slice(-6)}`;
}

function toPushTokenDto(row: PushTokenRow): PushTokenDto {
  return {
    id: row.id,
    userId: row.user_id,
    platform: row.platform,
    tokenSuffix: maskPushToken(row.token),
    deviceName: row.device_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSeenAt: row.last_seen_at,
  };
}

function toDepartmentDto(row: DepartmentTotalRow): DepartmentDto {
  const allocatedAmount = Number(row.allocated_amount ?? 0);
  const spentAmount = Number(row.spent_amount ?? 0);
  return {
    id: row.id ?? "",
    productionId: row.production_id ?? "",
    name: row.name ?? "",
    code: row.code ?? "",
    allocatedAmount,
    spentAmount,
    remainingAmount: allocatedAmount - spentAmount,
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
  };
}

function pageRange(page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return { start, end: start + pageSize - 1 };
}

function isDescendingSort(sort: string | undefined): boolean {
  return sort === "createdAt" || sort === "updatedAt";
}

function toCrewMemberDto(row: CrewRow): CrewMemberDto {
  return {
    id: row.id,
    productionId: row.production_id,
    productionMemberId: row.production_member_id,
    name: row.name,
    title: row.role_title,
    department: row.department,
    email: row.contact_email,
    phone: row.contact_phone,
    dayRate: row.day_rate === null ? null : Number(row.day_rate),
    projectRate: row.project_rate === null ? null : Number(row.project_rate),
    currency: "INR",
    availability: row.availability,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toTaskCategoryDto(row: TaskCategoryRow): TaskCategoryDto {
  return {
    id: row.id,
    productionId: row.production_id,
    name: row.name,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSceneDto(row: SceneRow): SceneDto {
  return {
    id: row.id,
    productionId: row.production_id,
    sceneNumber: row.scene_number,
    slugline: row.slugline,
    location: row.location,
    scriptNotes: row.script_notes,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCallSheetSceneDto(row: CallSheetSceneRow): CallSheetSceneDto {
  return {
    id: row.id,
    callSheetId: row.call_sheet_id,
    sceneId: row.scene_id,
    description: row.description,
    scheduledTime: row.scheduled_time,
    castRequirements: row.cast_requirements,
    crewRequirements: row.crew_requirements,
    completionStatus: row.completion_status,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCallSheetCrewDto(
  row: CallSheetCrewRow,
  crew: CrewRow,
): CallSheetCrewDto {
  return {
    id: row.id,
    callSheetId: row.call_sheet_id,
    crewMemberId: row.crew_member_id,
    name: crew.name,
    title: crew.role_title,
    department: crew.department,
    callTime: row.call_time,
    hairMakeupWardrobeTime: row.hair_makeup_wardrobe_time,
    onSetTime: row.on_set_time,
    confirmationStatus: row.confirmation_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCallSheetCastDto(
  row: CallSheetCastRow,
  actor: CastingActorRow,
): CallSheetCastDto {
  return {
    id: row.id,
    callSheetId: row.call_sheet_id,
    castingActorId: row.casting_actor_id,
    name: actor.full_name,
    characterRole: actor.character_role,
    callTime: row.call_time,
    hairMakeupWardrobeTime: row.hair_makeup_wardrobe_time,
    onSetTime: row.on_set_time,
    confirmationStatus: row.confirmation_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toShotDto(row: ShotRow): ShotDto {
  return {
    id: row.id,
    productionId: row.production_id,
    sceneId: row.scene_id,
    shotNumber: row.shot_number,
    description: row.description,
    framing: row.framing,
    lensRig: row.lens_rig,
    productionMethod: row.production_method,
    cameraRollCard: row.camera_roll_card,
    continuityNotes: row.continuity_notes,
    shootingStatus: row.shooting_status,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    estimatedVfxCost:
      row.estimated_vfx_cost === null ? null : Number(row.estimated_vfx_cost),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toTakeDto(row: TakeRow): TakeDto {
  return {
    id: row.id,
    productionId: row.production_id,
    shotId: row.shot_id,
    takeNumber: row.take_number,
    clipFilename: row.clip_filename,
    cameraIdentifier: row.camera_identifier,
    recordingMetadata: (row.recording_metadata ?? null) as Record<
      string,
      unknown
    > | null,
    takeNotes: row.take_notes,
    isFinal: row.is_final,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toEditEntryDto(row: EditEntryWithRelations): EditEntryDto {
  return {
    id: row.id,
    productionId: row.production_id,
    shotId: row.shot_id,
    takeId: row.take_id,
    status: row.status,
    notes: row.notes,
    sortOrder: row.sort_order,
    reel: row.reel,
    transition: row.transition,
    sourceIn: row.source_in,
    sourceOut: row.source_out,
    recordIn: row.record_in,
    recordOut: row.record_out,
    shotNumber: row.shots?.shot_number ?? null,
    sceneNumber: row.shots?.scenes?.scene_number ?? null,
    clipFilename: row.takes?.clip_filename ?? null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toTaskStepsJson(steps: TaskValues["steps"]): Json {
  return steps.map((step) => ({
    label: step.label,
    is_completed: step.completed,
    position: step.position,
  }));
}

function toCallSheetScenesJson(scenes: CallSheetValues["scenes"]): Json {
  return scenes.map((scene) => ({
    scene_id: scene.sceneId,
    description: scene.description,
    scheduled_time: scene.scheduledTime,
    cast_requirements: scene.castRequirements,
    crew_requirements: scene.crewRequirements,
    completion_status: scene.completionStatus,
    position: scene.position,
  }));
}

function toCallSheetCrewJson(crew: CallSheetValues["crew"]): Json {
  return crew.map((entry) => ({
    crew_member_id: entry.crewMemberId,
    call_time: entry.callTime,
    hair_makeup_wardrobe_time: entry.hairMakeupWardrobeTime,
    on_set_time: entry.onSetTime,
    confirmation_status: entry.confirmationStatus,
  }));
}

function toCallSheetCastJson(cast: CallSheetValues["cast"]): Json {
  return cast.map((entry) => ({
    casting_actor_id: entry.castingActorId,
    call_time: entry.callTime,
    hair_makeup_wardrobe_time: entry.hairMakeupWardrobeTime,
    on_set_time: entry.onSetTime,
    confirmation_status: entry.confirmationStatus,
  }));
}

function photoExtension(mimeType: CastingPhotoMimeType): string {
  if (mimeType === "image/png") {
    return "png";
  }
  if (mimeType === "image/webp") {
    return "webp";
  }
  return "jpg";
}

export class ProductionManagementRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async listCrewMembers(
    productionId: string,
    options: CrewMemberListOptions,
  ): Promise<RepositoryPage<CrewMemberDto>> {
    let query = this.supabase
      .from("crew_members")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.department) {
      query = query.eq("department", options.department);
    }
    if (options.availability) {
      query = query.eq("availability", options.availability);
    }
    if (options.search) {
      query = query.ilike("name", `%${escapeLikePattern(options.search)}%`);
    }

    const sort = options.sort ?? "name";
    const sortColumn =
      sort === "name"
        ? "name"
        : sort === "availability"
          ? "availability"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: (data ?? []).map(toCrewMemberDto),
      total: count ?? data?.length ?? 0,
    };
  }

  async findCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<CrewMemberDto | null> {
    const { data, error } = await this.supabase
      .from("crew_members")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", crewMemberId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toCrewMemberDto(data) : null;
  }

  async findCrewMemberByProductionMemberId(
    productionId: string,
    productionMemberId: string,
  ): Promise<CrewMemberDto | null> {
    const { data, error } = await this.supabase
      .from("crew_members")
      .select("*")
      .eq("production_id", productionId)
      .eq("production_member_id", productionMemberId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toCrewMemberDto(data) : null;
  }

  async createCrewMember(
    productionId: string,
    values: CrewMemberValues,
  ): Promise<CrewMemberDto> {
    const { data, error } = await this.supabase.rpc("create_crew_member", {
      target_production_id: productionId,
      crew_name: values.name,
      crew_role_title: values.title,
      crew_department: values.department,
      crew_currency: "INR",
      crew_availability: values.availability,
      ...(values.email ? { crew_contact_email: values.email } : {}),
      ...(values.phone ? { crew_contact_phone: values.phone } : {}),
      ...(values.dayRate === null || values.dayRate === undefined
        ? {}
        : { crew_day_rate: values.dayRate }),
      ...(values.projectRate === null || values.projectRate === undefined
        ? {}
        : { crew_project_rate: values.projectRate }),
      ...(values.notes ? { crew_notes: values.notes } : {}),
      ...(values.productionMemberId
        ? { crew_production_member_id: values.productionMemberId }
        : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_crew_member returned no record.");
    }
    return toCrewMemberDto(data);
  }

  async updateCrewMember(
    productionId: string,
    crewMemberId: string,
    values: CrewMemberValues,
  ): Promise<CrewMemberDto | null> {
    const args = {
      target_production_id: productionId,
      target_crew_member_id: crewMemberId,
      new_name: values.name,
      new_role_title: values.title,
      new_department: values.department,
      new_availability: values.availability,
      new_contact_email: values.email ?? "",
      new_contact_phone: values.phone ?? "",
      new_day_rate: values.dayRate ?? 0,
      new_project_rate: values.projectRate ?? 0,
      new_currency: "INR",
      new_production_member_id: values.productionMemberId ?? null,
      new_notes: values.notes ?? "",
      new_avatar_path: "",
    } as unknown as Database["public"]["Functions"]["update_crew_member"]["Args"];

    const { data, error } = await this.supabase.rpc("update_crew_member", args);
    assertDatabaseSuccess(error);
    return data ? toCrewMemberDto(data) : null;
  }

  async updateCrewAvailability(
    productionId: string,
    crewMemberId: string,
    availability: Database["public"]["Enums"]["crew_availability"],
  ): Promise<CrewMemberDto | null> {
    const { data, error } = await this.supabase.rpc(
      "update_crew_availability",
      {
        target_production_id: productionId,
        target_crew_member_id: crewMemberId,
        new_availability: availability,
      },
    );

    assertDatabaseSuccess(error);
    return data ? toCrewMemberDto(data) : null;
  }

  async deleteCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_crew_member", {
      target_production_id: productionId,
      target_crew_member_id: crewMemberId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listTaskCategories(
    productionId: string,
    options: TaskCategoryListOptions,
  ): Promise<RepositoryPage<TaskCategoryDto>> {
    let query = this.supabase
      .from("task_categories")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.search) {
      query = query.ilike("name", `%${escapeLikePattern(options.search)}%`);
    }

    const sort = options.sort ?? "sortOrder";
    const sortColumn =
      sort === "name"
        ? "name"
        : sort === "sortOrder"
          ? "sort_order"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: (data ?? []).map(toTaskCategoryDto),
      total: count ?? data?.length ?? 0,
    };
  }

  async findTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<TaskCategoryDto | null> {
    const { data, error } = await this.supabase
      .from("task_categories")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", taskCategoryId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toTaskCategoryDto(data) : null;
  }

  async createTaskCategory(
    productionId: string,
    values: TaskCategoryValues,
  ): Promise<TaskCategoryDto> {
    const { data, error } = await this.supabase.rpc("create_task_category", {
      target_production_id: productionId,
      category_name: values.name,
      ...(values.sortOrder === undefined
        ? {}
        : { category_sort_order: values.sortOrder }),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_task_category returned no record.");
    }
    return toTaskCategoryDto(data);
  }

  async updateTaskCategory(
    productionId: string,
    taskCategoryId: string,
    values: TaskCategoryValues,
  ): Promise<TaskCategoryDto | null> {
    const { data, error } = await this.supabase.rpc("update_task_category", {
      target_production_id: productionId,
      target_category_id: taskCategoryId,
      new_name: values.name,
      new_sort_order: values.sortOrder ?? 0,
    });

    assertDatabaseSuccess(error);
    return data ? toTaskCategoryDto(data) : null;
  }

  async deleteTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_task_category", {
      target_production_id: productionId,
      target_category_id: taskCategoryId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listTasks(
    productionId: string,
    options: TaskListOptions,
  ): Promise<RepositoryPage<TaskDto>> {
    let query = this.supabase
      .from("tasks")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.categoryId) {
      query = query.eq("category_id", options.categoryId);
    }
    if (options.status) {
      query = query.eq("status", options.status);
    }
    if (options.dueFrom) {
      query = query.gte("due_date", options.dueFrom);
    }
    if (options.dueTo) {
      query = query.lte("due_date", options.dueTo);
    }
    if (options.search) {
      query = query.ilike("title", `%${escapeLikePattern(options.search)}%`);
    }

    if (options.assigneeCrewMemberId) {
      const { data: assignments, error: assignmentError } = await this.supabase
        .from("task_assignees")
        .select("task_id")
        .eq("production_id", productionId)
        .eq("crew_member_id", options.assigneeCrewMemberId);

      assertDatabaseSuccess(assignmentError);
      const taskIds = (assignments ?? []).map(
        (assignment) => assignment.task_id,
      );
      if (taskIds.length === 0) {
        return { rows: [], total: 0 };
      }
      query = query.in("id", taskIds);
    }

    const sort = options.sort ?? "createdAt";
    const sortColumn =
      sort === "title"
        ? "title"
        : sort === "dueDate"
          ? "due_date"
          : sort === "status"
            ? "status"
            : sort === "createdAt"
              ? "created_at"
              : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = await this.hydrateTasks(data ?? []);
    return { rows, total: count ?? data?.length ?? 0 };
  }

  async findTask(
    productionId: string,
    taskId: string,
  ): Promise<TaskDto | null> {
    const { data, error } = await this.supabase
      .from("tasks")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", taskId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    const rows = await this.hydrateTasks(data ? [data] : []);
    return rows[0] ?? null;
  }

  async createTask(productionId: string, values: TaskValues): Promise<TaskDto> {
    const { data, error } = await this.supabase.rpc("create_task", {
      target_production_id: productionId,
      task_category_id: values.categoryId,
      task_title: values.title,
      task_status: values.status,
      ...(values.description === null
        ? {}
        : values.description === undefined
          ? {}
          : { task_description: values.description }),
      ...(values.dueDate ? { task_due_date: values.dueDate } : {}),
      assignee_crew_ids: values.assigneeCrewMemberIds,
      task_steps: toTaskStepsJson(values.steps),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_task returned no record.");
    }
    const task = await this.findTask(productionId, data.id);
    if (!task) {
      throw new Error("The created task could not be loaded.");
    }
    return task;
  }

  async updateTask(
    productionId: string,
    taskId: string,
    values: TaskValues,
  ): Promise<TaskDto | null> {
    const args = {
      target_production_id: productionId,
      target_task_id: taskId,
      new_category_id: values.categoryId,
      new_title: values.title,
      new_description: values.description ?? "",
      new_due_date: values.dueDate ?? null,
      new_status: values.status,
      new_assignee_crew_ids: values.assigneeCrewMemberIds,
      new_task_steps: toTaskStepsJson(values.steps),
    } as unknown as Database["public"]["Functions"]["update_task"]["Args"];

    const { data, error } = await this.supabase.rpc("update_task", args);
    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findTask(productionId, data.id);
  }

  async deleteTask(
    productionId: string,
    taskId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_task", {
      target_production_id: productionId,
      target_task_id: taskId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listCastingActors(
    productionId: string,
    options: CastingActorListOptions,
  ): Promise<RepositoryPage<CastingActorDto>> {
    let query = this.supabase
      .from("casting_actors")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.status) {
      query = query.eq("status", options.status);
    }
    if (options.search) {
      query = query.ilike(
        "full_name",
        `%${escapeLikePattern(options.search)}%`,
      );
    }

    const sort = options.sort ?? "name";
    const sortColumn =
      sort === "name"
        ? "full_name"
        : sort === "status"
          ? "status"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: await this.toCastingActorDtos(data ?? []),
      total: count ?? data?.length ?? 0,
    };
  }

  async findCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<CastingActorDto | null> {
    const { data, error } = await this.supabase
      .from("casting_actors")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", castingActorId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [actor] = await this.toCastingActorDtos([data]);
    return actor ?? null;
  }

  async createCastingActor(
    productionId: string,
    values: CastingActorValues,
  ): Promise<CastingActorDto> {
    const { data, error } = await this.supabase.rpc("create_casting_actor", {
      target_production_id: productionId,
      actor_full_name: values.name,
      actor_languages: values.languages,
      actor_status: values.status,
      ...(values.age === null || values.age === undefined
        ? {}
        : { actor_age: values.age }),
      ...(values.characterRole
        ? { actor_character_role: values.characterRole }
        : {}),
      ...(values.email ? { actor_contact_email: values.email } : {}),
      ...(values.phone ? { actor_contact_phone: values.phone } : {}),
      ...(values.instagramUrl
        ? { actor_instagram_url: values.instagramUrl }
        : {}),
      ...(values.auditionNotes
        ? { actor_audition_notes: values.auditionNotes }
        : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_casting_actor returned no record.");
    }
    const [actor] = await this.toCastingActorDtos([data]);
    if (!actor) {
      throw new Error("The created casting profile could not be loaded.");
    }
    return actor;
  }

  async updateCastingActor(
    productionId: string,
    castingActorId: string,
    values: CastingActorValues,
  ): Promise<CastingActorDto | null> {
    const args = {
      target_production_id: productionId,
      target_actor_id: castingActorId,
      new_full_name: values.name,
      new_age: values.age ?? null,
      new_character_role: values.characterRole ?? "",
      new_languages: values.languages,
      new_contact_email: values.email ?? "",
      new_contact_phone: values.phone ?? "",
      new_instagram_url: values.instagramUrl ?? "",
      new_audition_notes: values.auditionNotes ?? "",
      new_status: values.status,
    } as unknown as Database["public"]["Functions"]["update_casting_actor"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "update_casting_actor",
      args,
    );
    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [actor] = await this.toCastingActorDtos([data]);
    return actor ?? null;
  }

  async uploadCastingPhoto(
    productionId: string,
    castingActorId: string,
    bytes: Uint8Array,
    mimeType: CastingPhotoMimeType,
  ): Promise<CastingActorDto> {
    const existing = await this.findCastingActorRow(
      productionId,
      castingActorId,
    );
    if (!existing) {
      throw new Error("Casting actor was not found.");
    }

    const path = `${productionId}/${castingActorId}/${crypto.randomUUID()}.${photoExtension(mimeType)}`;
    const storage = this.supabase.storage.from(CASTING_PHOTO_BUCKET);
    const { error: uploadError } = await storage.upload(path, bytes, {
      contentType: mimeType,
      upsert: false,
    });
    if (uploadError) {
      throw uploadError;
    }

    try {
      const { data, error } = await this.supabase.rpc(
        "update_casting_actor_photo",
        {
          target_production_id: productionId,
          target_actor_id: castingActorId,
          new_photo_path: path,
          new_photo_mime_type: mimeType,
          new_photo_size_bytes: bytes.byteLength,
          new_photo_uploaded_at: new Date().toISOString(),
        },
      );

      assertDatabaseSuccess(error);
      if (!data) {
        throw new Error("update_casting_actor_photo returned no record.");
      }

      if (existing.photo_path && existing.photo_path !== path) {
        const { error: removeError } = await storage.remove([
          existing.photo_path,
        ]);
        if (removeError) {
          console.error(
            "The replaced casting photo could not be removed.",
            removeError,
          );
        }
      }

      const [actor] = await this.toCastingActorDtos([data]);
      if (!actor) {
        throw new Error("The updated casting profile could not be loaded.");
      }
      return actor;
    } catch (error) {
      const { error: cleanupError } = await storage.remove([path]);
      if (cleanupError) {
        console.error(
          "The failed casting photo upload could not be cleaned up.",
          cleanupError,
        );
      }
      throw error;
    }
  }

  async deleteCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<string | null> {
    const existing = await this.findCastingActorRow(
      productionId,
      castingActorId,
    );
    const { data, error } = await this.supabase.rpc("delete_casting_actor", {
      target_production_id: productionId,
      target_actor_id: castingActorId,
    });

    assertDatabaseSuccess(error);
    if (existing?.photo_path) {
      const { error: removeError } = await this.supabase.storage
        .from(CASTING_PHOTO_BUCKET)
        .remove([existing.photo_path]);
      if (removeError) {
        console.error(
          "The deleted casting photo could not be removed.",
          removeError,
        );
      }
    }
    return data;
  }

  async listScenes(
    productionId: string,
    options: SceneListOptions,
  ): Promise<RepositoryPage<SceneDto>> {
    let query = this.supabase
      .from("scenes")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.search) {
      query = query.ilike(
        "scene_number",
        `%${escapeLikePattern(options.search)}%`,
      );
    }

    const sort = options.sort ?? "sortOrder";
    const sortColumn =
      sort === "sceneNumber"
        ? "scene_number"
        : sort === "sortOrder"
          ? "sort_order"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: (data ?? []).map(toSceneDto),
      total: count ?? data?.length ?? 0,
    };
  }

  async findScene(
    productionId: string,
    sceneId: string,
  ): Promise<SceneDto | null> {
    const { data, error } = await this.supabase
      .from("scenes")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", sceneId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toSceneDto(data) : null;
  }

  async createScene(
    productionId: string,
    values: SceneValues,
  ): Promise<SceneDto> {
    const { data, error } = await this.supabase.rpc("create_scene", {
      target_production_id: productionId,
      scene_number: values.sceneNumber,
      scene_slugline: values.slugline,
      scene_sort_order: values.sortOrder ?? 0,
      ...(values.location ? { scene_location: values.location } : {}),
      ...(values.scriptNotes ? { scene_script_notes: values.scriptNotes } : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_scene returned no record.");
    }
    return toSceneDto(data);
  }

  async updateScene(
    productionId: string,
    sceneId: string,
    values: SceneValues,
  ): Promise<SceneDto | null> {
    const args = {
      target_production_id: productionId,
      target_scene_id: sceneId,
      new_scene_number: values.sceneNumber,
      new_slugline: values.slugline,
      new_location: values.location ?? "",
      new_script_notes: values.scriptNotes ?? "",
      new_sort_order: values.sortOrder,
    } as unknown as Database["public"]["Functions"]["update_scene"]["Args"];

    const { data, error } = await this.supabase.rpc("update_scene", args);
    assertDatabaseSuccess(error);
    return data ? toSceneDto(data) : null;
  }

  async deleteScene(
    productionId: string,
    sceneId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_scene", {
      target_production_id: productionId,
      target_scene_id: sceneId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listShots(
    productionId: string,
    options: ShotListOptions,
  ): Promise<RepositoryPage<ShotDto>> {
    let query = this.supabase
      .from("shots")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.sceneId) {
      query = query.eq("scene_id", options.sceneId);
    }
    if (options.shootingStatus) {
      query = query.eq("shooting_status", options.shootingStatus);
    }
    if (options.search) {
      query = query.ilike(
        "shot_number",
        `%${escapeLikePattern(options.search)}%`,
      );
    }

    const sort = options.sort ?? "shotNumber";
    const sortColumn =
      sort === "shotNumber"
        ? "shot_number"
        : sort === "shootingStatus"
          ? "shooting_status"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: (data ?? []).map(toShotDto),
      total: count ?? data?.length ?? 0,
    };
  }

  async findShot(
    productionId: string,
    shotId: string,
  ): Promise<ShotDto | null> {
    const { data, error } = await this.supabase
      .from("shots")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", shotId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toShotDto(data) : null;
  }

  async findShotBySceneAndNumber(
    productionId: string,
    sceneId: string,
    shotNumber: string,
  ): Promise<ShotDto | null> {
    const { data, error } = await this.supabase
      .from("shots")
      .select("*")
      .eq("production_id", productionId)
      .eq("scene_id", sceneId)
      .eq("shot_number", shotNumber)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toShotDto(data) : null;
  }

  async createShot(productionId: string, values: ShotValues): Promise<ShotDto> {
    const { data, error } = await this.supabase.rpc("create_shot", {
      target_production_id: productionId,
      target_scene_id: values.sceneId,
      shot_number: values.shotNumber,
      description: values.description,
      ...(values.framing ? { framing: values.framing } : {}),
      ...(values.lensRig ? { lens_rig: values.lensRig } : {}),
      ...(values.productionMethod
        ? { production_method: values.productionMethod }
        : {}),
      ...(values.cameraRollCard
        ? { camera_roll_card: values.cameraRollCard }
        : {}),
      ...(values.continuityNotes
        ? { continuity_notes: values.continuityNotes }
        : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_shot returned no record.");
    }
    return toShotDto(data);
  }

  async updateShot(
    productionId: string,
    shotId: string,
    values: ShotValues,
  ): Promise<ShotDto | null> {
    const args = {
      target_production_id: productionId,
      target_shot_id: shotId,
      new_scene_id: values.sceneId,
      new_shot_number: values.shotNumber,
      new_description: values.description,
      new_framing: values.framing ?? null,
      new_lens_rig: values.lensRig ?? null,
      new_production_method: values.productionMethod ?? "PRACTICAL",
      new_camera_roll_card: values.cameraRollCard ?? null,
      new_continuity_notes: values.continuityNotes ?? null,
      new_shooting_status: values.shootingStatus ?? "YET_TO_SHOOT",
      new_approved_by: values.approvedBy ?? null,
      new_approved_at: values.approvedAt ?? null,
    } as unknown as Database["public"]["Functions"]["update_shot"]["Args"];

    const { data, error } = await this.supabase.rpc("update_shot", args);
    assertDatabaseSuccess(error);
    return data ? toShotDto(data) : null;
  }

  async deleteShot(
    productionId: string,
    shotId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_shot", {
      target_production_id: productionId,
      target_shot_id: shotId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listTakes(
    productionId: string,
    options: TakeListOptions,
  ): Promise<RepositoryPage<TakeDto>> {
    let query = this.supabase
      .from("takes")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.shotId) {
      query = query.eq("shot_id", options.shotId);
    }
    if (options.isFinal !== undefined) {
      query = query.eq("is_final", options.isFinal);
    }

    const sort = options.sort ?? "takeNumber";
    const sortColumn =
      sort === "takeNumber"
        ? "take_number"
        : sort === "isFinal"
          ? "is_final"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    return {
      rows: (data ?? []).map(toTakeDto),
      total: count ?? data?.length ?? 0,
    };
  }

  async findTake(
    productionId: string,
    takeId: string,
  ): Promise<TakeDto | null> {
    const { data, error } = await this.supabase
      .from("takes")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", takeId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toTakeDto(data) : null;
  }

  async createTake(productionId: string, values: TakeValues): Promise<TakeDto> {
    const { data, error } = await this.supabase.rpc("create_take", {
      target_production_id: productionId,
      target_shot_id: values.shotId,
      take_number: values.takeNumber,
      clip_filename: values.clipFilename,
      ...(values.cameraIdentifier
        ? { camera_identifier: values.cameraIdentifier }
        : {}),
      ...(values.recordingMetadata
        ? { recording_metadata: values.recordingMetadata as Json }
        : {}),
      ...(values.takeNotes ? { take_notes: values.takeNotes } : {}),
      ...(values.isFinal !== undefined
        ? { take_is_final: values.isFinal }
        : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_take returned no record.");
    }
    return toTakeDto(data);
  }

  async updateTake(
    productionId: string,
    takeId: string,
    values: TakeValues,
  ): Promise<TakeDto | null> {
    const args = {
      target_production_id: productionId,
      target_take_id: takeId,
      ...(values.shotId !== undefined && { new_shot_id: values.shotId }),
      ...(values.takeNumber !== undefined && {
        new_take_number: values.takeNumber,
      }),
      ...(values.clipFilename !== undefined && {
        new_clip_filename: values.clipFilename,
      }),
      ...(values.cameraIdentifier !== undefined && {
        new_camera_identifier: values.cameraIdentifier ?? "",
      }),
      ...(values.recordingMetadata !== undefined && {
        new_recording_metadata: (values.recordingMetadata as Json) ?? null,
      }),
      ...(values.takeNotes !== undefined && {
        new_take_notes: values.takeNotes ?? "",
      }),
      ...(values.isFinal !== undefined && { new_is_final: values.isFinal }),
    } as unknown as Database["public"]["Functions"]["update_take"]["Args"];

    const { data, error } = await this.supabase.rpc("update_take", args);
    assertDatabaseSuccess(error);
    return data ? toTakeDto(data) : null;
  }

  async deleteTake(
    productionId: string,
    takeId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_take", {
      target_production_id: productionId,
      target_take_id: takeId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async approveShot(
    productionId: string,
    values: ShotApprovalValues,
  ): Promise<ShotDto> {
    const { data, error } = await this.supabase.rpc("approve_shot", {
      target_production_id: productionId,
      target_shot_id: values.shotId,
      target_take_id: values.takeId,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("approve_shot returned no record.");
    }
    return toShotDto(data);
  }

  async listEditEntries(
    productionId: string,
    options: EditEntryListOptions,
  ): Promise<RepositoryPage<EditEntryDto>> {
    let query = this.supabase
      .from("edit_entries")
      .select(
        "*, shots!inner (shot_number, scenes:scene_id (scene_number)), takes:take_id (clip_filename)",
        { count: "exact" },
      )
      .eq("production_id", productionId);

    if (options.shotId) {
      query = query.eq("shot_id", options.shotId);
    }
    if (options.status) {
      query = query.eq("status", options.status);
    }
    if (options.search) {
      // `shots!inner` makes PostgREST filter on the embedded shot, so the
      // pagination counts stay correct.
      query = query.filter(
        "shots.shot_number",
        "ilike",
        `%${escapeLikePattern(options.search)}%`,
      );
    }

    const sort = options.sort ?? "sortOrder";
    const sortColumn =
      sort === "sortOrder"
        ? "sort_order"
        : sort === "status"
          ? "status"
          : sort === "createdAt"
            ? "created_at"
            : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = (data ?? []) as unknown as EditEntryWithRelations[];
    return {
      rows: rows.map(toEditEntryDto),
      total: count ?? rows.length,
    };
  }

  async listAllEditEntries(productionId: string): Promise<EditEntryDto[]> {
    const { data, error } = await this.supabase
      .from("edit_entries")
      .select(
        "*, shots:shot_id (shot_number, scenes:scene_id (scene_number)), takes:take_id (clip_filename)",
      )
      .eq("production_id", productionId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    assertDatabaseSuccess(error);
    const rows = (data ?? []) as unknown as EditEntryWithRelations[];
    return rows.map(toEditEntryDto);
  }

  async findEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<EditEntryDto | null> {
    const { data, error } = await this.supabase
      .from("edit_entries")
      .select(
        "*, shots:shot_id (shot_number, scenes:scene_id (scene_number)), takes:take_id (clip_filename)",
      )
      .eq("production_id", productionId)
      .eq("id", entryId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data
      ? toEditEntryDto(data as unknown as EditEntryWithRelations)
      : null;
  }

  async createEditEntry(
    productionId: string,
    values: EditEntryValues,
  ): Promise<EditEntryDto> {
    const { data, error } = await this.supabase.rpc("create_edit_entry", {
      target_production_id: productionId,
      target_shot_id: values.shotId,
      ...(values.takeId ? { target_take_id: values.takeId } : {}),
      entry_status: values.status,
      ...(values.notes ? { entry_notes: values.notes } : {}),
      entry_sort_order: values.sortOrder,
      ...(values.reel ? { entry_reel: values.reel } : {}),
      ...(values.transition ? { entry_transition: values.transition } : {}),
      ...(values.sourceIn ? { entry_source_in: values.sourceIn } : {}),
      ...(values.sourceOut ? { entry_source_out: values.sourceOut } : {}),
      ...(values.recordIn ? { entry_record_in: values.recordIn } : {}),
      ...(values.recordOut ? { entry_record_out: values.recordOut } : {}),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_edit_entry returned no record.");
    }
    const created = data as EditEntryRow;
    // The RPC returns the raw row; re-read it so the response carries the
    // resolved shot, scene, and clip columns.
    return (
      (await this.findEditEntry(productionId, created.id)) ?? {
        ...toEditEntryDto({ ...created, shots: null, takes: null }),
      }
    );
  }

  async updateEditEntry(
    productionId: string,
    entryId: string,
    values: EditEntryValues,
  ): Promise<EditEntryDto | null> {
    const args = {
      target_production_id: productionId,
      target_entry_id: entryId,
      new_shot_id: values.shotId,
      new_take_id: values.takeId,
      new_status: values.status,
      new_notes: values.notes,
      new_sort_order: values.sortOrder,
      new_reel: values.reel,
      new_transition: values.transition,
      new_source_in: values.sourceIn,
      new_source_out: values.sourceOut,
      new_record_in: values.recordIn,
      new_record_out: values.recordOut,
    } as unknown as Database["public"]["Functions"]["update_edit_entry"]["Args"];

    const { data, error } = await this.supabase.rpc("update_edit_entry", args);
    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const updated = data as EditEntryRow;
    return (
      (await this.findEditEntry(productionId, updated.id)) ?? {
        ...toEditEntryDto({ ...updated, shots: null, takes: null }),
      }
    );
  }

  async deleteEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_edit_entry", {
      target_production_id: productionId,
      target_entry_id: entryId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listCallSheets(
    productionId: string,
    options: CallSheetListOptions,
  ): Promise<RepositoryPage<CallSheetDto>> {
    let query = this.supabase
      .from("call_sheets")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.status) {
      query = query.eq("status", options.status);
    }
    if (options.shootingDate) {
      query = query.eq("shooting_date", options.shootingDate);
    }

    const sort = options.sort ?? "shootingDate";
    const sortColumn =
      sort === "shootingDate"
        ? "shooting_date"
        : sort === "dayLabel"
          ? "day_label"
          : sort === "status"
            ? "status"
            : sort === "createdAt"
              ? "created_at"
              : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = await this.hydrateCallSheets(data ?? []);
    return { rows, total: count ?? data?.length ?? 0 };
  }

  async findCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<CallSheetDto | null> {
    const { data, error } = await this.supabase
      .from("call_sheets")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", callSheetId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    const rows = await this.hydrateCallSheets(data ? [data] : []);
    return rows[0] ?? null;
  }

  async createCallSheet(
    productionId: string,
    values: CallSheetValues,
  ): Promise<CallSheetDto> {
    const { data, error } = await this.supabase.rpc("create_call_sheet", {
      target_production_id: productionId,
      call_sheet_day_label: values.dayLabel,
      call_sheet_shooting_date: values.shootingDate,
      call_sheet_crew_call: values.crewCall,
      call_sheet_status: values.status,
      ...(values.firstShot ? { call_sheet_first_shot: values.firstShot } : {}),
      ...(values.estimatedWrap
        ? { call_sheet_estimated_wrap: values.estimatedWrap }
        : {}),
      ...(values.basecampLocation
        ? { call_sheet_basecamp_location: values.basecampLocation }
        : {}),
      ...(values.weather ? { call_sheet_weather: values.weather } : {}),
      ...(values.sunset ? { call_sheet_sunset: values.sunset } : {}),
      ...(values.nearestHospital
        ? { call_sheet_nearest_hospital: values.nearestHospital }
        : {}),
      ...(values.firstAdNotes
        ? { call_sheet_first_ad_notes: values.firstAdNotes }
        : {}),
      call_sheet_scenes: toCallSheetScenesJson(values.scenes),
      call_sheet_crew: toCallSheetCrewJson(values.crew),
      call_sheet_cast: toCallSheetCastJson(values.cast),
    });

    assertDatabaseSuccess(error);
    if (!data) {
      throw new Error("create_call_sheet returned no record.");
    }
    const [callSheet] = await this.hydrateCallSheets([data]);
    if (!callSheet) {
      throw new Error("The created call sheet could not be loaded.");
    }
    return callSheet;
  }

  async updateCallSheet(
    productionId: string,
    callSheetId: string,
    values: CallSheetValues,
  ): Promise<CallSheetDto | null> {
    const args = {
      target_production_id: productionId,
      target_call_sheet_id: callSheetId,
      new_day_label: values.dayLabel,
      new_shooting_date: values.shootingDate,
      new_crew_call: values.crewCall,
      new_first_shot: values.firstShot ?? null,
      new_estimated_wrap: values.estimatedWrap ?? null,
      new_basecamp_location: values.basecampLocation ?? "",
      new_weather: values.weather ?? "",
      new_sunset: values.sunset ?? null,
      new_nearest_hospital: values.nearestHospital ?? "",
      new_first_ad_notes: values.firstAdNotes ?? "",
      new_status: values.status,
      new_scenes: toCallSheetScenesJson(values.scenes),
      new_crew: toCallSheetCrewJson(values.crew),
      new_cast: toCallSheetCastJson(values.cast),
    } as unknown as Database["public"]["Functions"]["update_call_sheet"]["Args"];

    const { data, error } = await this.supabase.rpc("update_call_sheet", args);
    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [callSheet] = await this.hydrateCallSheets([data]);
    return callSheet ?? null;
  }

  async duplicateCallSheet(
    productionId: string,
    sourceCallSheetId: string,
    values: { dayLabel?: string; shootingDate?: string },
  ): Promise<CallSheetDto | null> {
    const args = {
      target_production_id: productionId,
      source_call_sheet_id: sourceCallSheetId,
      ...(values.dayLabel === undefined
        ? {}
        : { new_day_label: values.dayLabel }),
      ...(values.shootingDate === undefined
        ? {}
        : { new_shooting_date: values.shootingDate }),
    } as unknown as Database["public"]["Functions"]["duplicate_call_sheet"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "duplicate_call_sheet",
      args,
    );
    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [callSheet] = await this.hydrateCallSheets([data]);
    return callSheet ?? null;
  }

  async deleteCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_call_sheet", {
      target_production_id: productionId,
      target_call_sheet_id: callSheetId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  private async hydrateTasks(rows: TaskRow[]): Promise<TaskDto[]> {
    if (rows.length === 0) {
      return [];
    }

    const taskIds = rows.map((row) => row.id);
    const [assigneeResult, stepResult] = await Promise.all([
      this.supabase
        .from("task_assignees")
        .select("*")
        .eq("production_id", rows[0]!.production_id)
        .in("task_id", taskIds),
      this.supabase
        .from("task_steps")
        .select("*")
        .eq("production_id", rows[0]!.production_id)
        .in("task_id", taskIds),
    ]);

    assertDatabaseSuccess(assigneeResult.error);
    assertDatabaseSuccess(stepResult.error);

    const assignees = (assigneeResult.data ?? []) as TaskAssigneeRow[];
    const steps = (stepResult.data ?? []) as TaskStepRow[];
    const crewMemberIds = [
      ...new Set(assignees.map((row) => row.crew_member_id)),
    ];
    const crewResult = await this.supabase
      .from("crew_members")
      .select("*")
      .eq("production_id", rows[0]!.production_id)
      .in("id", crewMemberIds);

    assertDatabaseSuccess(crewResult.error);
    const crewById = new Map(
      (crewResult.data ?? []).map((crew) => [crew.id, crew] as const),
    );

    return rows.map((row) => ({
      id: row.id,
      productionId: row.production_id,
      categoryId: row.category_id,
      title: row.title,
      description: row.description,
      status: row.status,
      dueDate: row.due_date,
      assignees: assignees
        .filter((assignee) => assignee.task_id === row.id)
        .map((assignee) => {
          const crew = crewById.get(assignee.crew_member_id);
          if (!crew) {
            throw new Error(
              "A task assignee references a missing crew member.",
            );
          }
          return {
            id: assignee.id,
            crewMemberId: crew.id,
            name: crew.name,
            title: crew.role_title,
            department: crew.department,
          };
        })
        .sort((left, right) => left.name.localeCompare(right.name)),
      steps: steps
        .filter((step) => step.task_id === row.id)
        .sort((left, right) => left.position - right.position)
        .map((step) => ({
          id: step.id,
          label: step.label,
          completed: step.is_completed,
          position: step.position,
          createdAt: step.created_at,
          updatedAt: step.updated_at,
        })),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  private async hydrateCallSheets(
    rows: CallSheetRow[],
  ): Promise<CallSheetDto[]> {
    if (rows.length === 0) {
      return [];
    }

    const productionId = rows[0]!.production_id;
    const callSheetIds = rows.map((row) => row.id);
    const [sceneResult, crewResult, castResult] = await Promise.all([
      this.supabase
        .from("call_sheet_scenes")
        .select("*")
        .eq("production_id", productionId)
        .in("call_sheet_id", callSheetIds),
      this.supabase
        .from("call_sheet_crew")
        .select("*")
        .eq("production_id", productionId)
        .in("call_sheet_id", callSheetIds),
      this.supabase
        .from("call_sheet_cast")
        .select("*")
        .eq("production_id", productionId)
        .in("call_sheet_id", callSheetIds),
    ]);

    assertDatabaseSuccess(sceneResult.error);
    assertDatabaseSuccess(crewResult.error);
    assertDatabaseSuccess(castResult.error);

    const scenes = (sceneResult.data ?? []) as CallSheetSceneRow[];
    const crew = (crewResult.data ?? []) as CallSheetCrewRow[];
    const cast = (castResult.data ?? []) as CallSheetCastRow[];
    const crewMemberIds = [...new Set(crew.map((row) => row.crew_member_id))];
    const castingActorIds = [
      ...new Set(cast.map((row) => row.casting_actor_id)),
    ];

    const [crewProfileResult, castProfileResult] = await Promise.all([
      crewMemberIds.length === 0
        ? Promise.resolve({ data: [], error: null })
        : this.supabase
            .from("crew_members")
            .select("*")
            .eq("production_id", productionId)
            .in("id", crewMemberIds),
      castingActorIds.length === 0
        ? Promise.resolve({ data: [], error: null })
        : this.supabase
            .from("casting_actors")
            .select("*")
            .eq("production_id", productionId)
            .in("id", castingActorIds),
    ]);

    assertDatabaseSuccess(crewProfileResult.error);
    assertDatabaseSuccess(castProfileResult.error);

    const crewProfiles = new Map(
      ((crewProfileResult.data ?? []) as CrewRow[]).map(
        (profile) => [profile.id, profile] as const,
      ),
    );
    const castProfiles = new Map(
      ((castProfileResult.data ?? []) as CastingActorRow[]).map(
        (profile) => [profile.id, profile] as const,
      ),
    );

    return rows.map((row) => ({
      id: row.id,
      productionId: row.production_id,
      status: row.status,
      dayLabel: row.day_label,
      shootingDate: row.shooting_date,
      crewCall: row.crew_call,
      firstShot: row.first_shot,
      estimatedWrap: row.estimated_wrap,
      basecampLocation: row.basecamp_location,
      weather: row.weather,
      sunset: row.sunset,
      nearestHospital: row.nearest_hospital,
      firstAdNotes: row.first_ad_notes,
      scenes: scenes
        .filter((scene) => scene.call_sheet_id === row.id)
        .sort((left, right) => left.position - right.position)
        .map(toCallSheetSceneDto),
      crew: crew
        .filter((entry) => entry.call_sheet_id === row.id)
        .sort((left, right) => left.call_time.localeCompare(right.call_time))
        .map((entry) => {
          const profile = crewProfiles.get(entry.crew_member_id);
          if (!profile) {
            throw new Error(
              "A call sheet crew entry references a missing crew member.",
            );
          }
          return toCallSheetCrewDto(entry, profile);
        }),
      cast: cast
        .filter((entry) => entry.call_sheet_id === row.id)
        .sort((left, right) => left.call_time.localeCompare(right.call_time))
        .map((entry) => {
          const profile = castProfiles.get(entry.casting_actor_id);
          if (!profile) {
            throw new Error(
              "A call sheet cast entry references a missing casting actor.",
            );
          }
          return toCallSheetCastDto(entry, profile);
        }),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  private async findCastingActorRow(
    productionId: string,
    castingActorId: string,
  ): Promise<CastingActorRow | null> {
    const { data, error } = await this.supabase
      .from("casting_actors")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", castingActorId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data;
  }

  private async toCastingActorDtos(
    rows: CastingActorRow[],
  ): Promise<CastingActorDto[]> {
    const photoRows = rows.filter(
      (row): row is CastingActorRow & { photo_path: string } =>
        row.photo_path !== null,
    );
    const signedUrlByPath = new Map<string, string>();

    if (photoRows.length > 0) {
      const { data, error } = await this.supabase.storage
        .from(CASTING_PHOTO_BUCKET)
        .createSignedUrls(
          photoRows.map((row) => row.photo_path),
          CASTING_PHOTO_URL_TTL_SECONDS,
        );

      if (error) {
        throw error;
      }
      for (const signed of data ?? []) {
        if (signed.path && signed.signedUrl) {
          signedUrlByPath.set(signed.path, signed.signedUrl);
        }
      }
    }

    return rows.map((row) => ({
      id: row.id,
      productionId: row.production_id,
      name: row.full_name,
      age: row.age,
      characterRole: row.character_role,
      languages: row.languages,
      email: row.contact_email,
      phone: row.contact_phone,
      instagramUrl: row.instagram_url,
      photo:
        row.photo_path &&
        row.photo_mime_type &&
        row.photo_size_bytes !== null &&
        row.photo_uploaded_at
          ? {
              mimeType: row.photo_mime_type as CastingPhotoMimeType,
              sizeBytes: row.photo_size_bytes,
              uploadedAt: row.photo_uploaded_at,
              signedUrl:
                signedUrlByPath.get(row.photo_path) ??
                `https://invalid.local/casting-photo/${row.id}`,
            }
          : null,
      auditionNotes: row.audition_notes,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  // Phase 5A — finance -------------------------------------------------------

  async findProductionBudget(
    productionId: string,
  ): Promise<ProductionBudgetRow | null> {
    const { data, error } = await this.supabase
      .from("production_budgets")
      .select("*")
      .eq("production_id", productionId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data;
  }

  async updateProductionBudget(
    productionId: string,
    vfxCap: number,
    vfxContingencyPercent: number,
  ): Promise<ProductionBudgetRow | null> {
    const { data, error } = await this.supabase.rpc(
      "update_production_budget",
      {
        target_production_id: productionId,
        new_vfx_cap: vfxCap,
        new_vfx_contingency_percent: vfxContingencyPercent,
      },
    );

    assertDatabaseSuccess(error);
    return data;
  }

  /**
   * The persisted shot estimates that feed the VFX projection. Only the
   * hybrid and full-VFX shots contribute to the projected expenditure.
   */
  async listVfxEstimates(productionId: string): Promise<
    Array<{
      shotId: string;
      shotNumber: string;
      productionMethod: ProductionMethod;
      estimatedVfxCost: number | null;
    }>
  > {
    const { data, error } = await this.supabase
      .from("shots")
      .select("id, shot_number, production_method, estimated_vfx_cost")
      .eq("production_id", productionId);

    assertDatabaseSuccess(error);
    return (data ?? []).map((row) => ({
      shotId: row.id,
      shotNumber: row.shot_number,
      productionMethod: row.production_method,
      estimatedVfxCost:
        row.estimated_vfx_cost === null ? null : Number(row.estimated_vfx_cost),
    }));
  }

  async setShotVfxEstimate(
    productionId: string,
    shotId: string,
    estimatedVfxCost: number | null,
  ): Promise<ShotDto | null> {
    const args = {
      target_production_id: productionId,
      target_shot_id: shotId,
      new_estimated_vfx_cost: estimatedVfxCost,
    } as unknown as Database["public"]["Functions"]["set_shot_vfx_estimate"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "set_shot_vfx_estimate",
      args,
    );

    assertDatabaseSuccess(error);
    return data ? toShotDto(data) : null;
  }

  async listDepartments(productionId: string): Promise<DepartmentDto[]> {
    const { data, error } = await this.supabase
      .from("department_budget_totals")
      .select("*")
      .eq("production_id", productionId)
      .order("name", { ascending: true });

    assertDatabaseSuccess(error);
    return (data ?? []).map((row) => toDepartmentDto(row));
  }

  async findDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<DepartmentDto | null> {
    const { data, error } = await this.supabase
      .from("department_budget_totals")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", departmentId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    return data ? toDepartmentDto(data) : null;
  }

  async createDepartment(
    productionId: string,
    values: { name: string; code: string; allocatedAmount: number },
  ): Promise<DepartmentDto | null> {
    const { data, error } = await this.supabase.rpc("create_department", {
      target_production_id: productionId,
      new_name: values.name,
      new_code: values.code,
      new_allocated_amount: values.allocatedAmount,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findDepartment(productionId, data.id);
  }

  async updateDepartment(
    productionId: string,
    departmentId: string,
    values: { name: string; code: string; allocatedAmount: number },
  ): Promise<DepartmentDto | null> {
    const { data, error } = await this.supabase.rpc("update_department", {
      target_production_id: productionId,
      target_department_id: departmentId,
      new_name: values.name,
      new_code: values.code,
      new_allocated_amount: values.allocatedAmount,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findDepartment(productionId, data.id);
  }

  async deleteDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<string | null> {
    const { data, error } = await this.supabase.rpc("delete_department", {
      target_production_id: productionId,
      target_department_id: departmentId,
    });

    assertDatabaseSuccess(error);
    return data;
  }

  async listExpenseClaims(
    productionId: string,
    options: ExpenseClaimListOptions,
  ): Promise<RepositoryPage<ExpenseClaimDto>> {
    let query = this.supabase
      .from("expense_claims")
      .select("*, departments(name)", { count: "exact" })
      .eq("production_id", productionId);

    if (options.departmentId) {
      query = query.eq("department_id", options.departmentId);
    }
    if (options.status) {
      query = query.eq("status", options.status);
    }
    if (options.mine) {
      query = query.eq("claimant_user_id", options.claimantUserId);
    }

    const sort = options.sort ?? "createdAt";
    const sortColumn =
      sort === "amount"
        ? "amount"
        : sort === "status"
          ? "status"
          : "created_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: sort !== "createdAt" })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = await this.toExpenseClaimDtos(data ?? []);
    return { rows, total: count ?? data?.length ?? 0 };
  }

  async findExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<ExpenseClaimDto | null> {
    const { data, error } = await this.supabase
      .from("expense_claims")
      .select("*, departments(name)")
      .eq("production_id", productionId)
      .eq("id", expenseId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [claim] = await this.toExpenseClaimDtos([data]);
    return claim ?? null;
  }

  async createExpenseClaim(
    productionId: string,
    values: {
      departmentId: string;
      category: string;
      description: string;
      amount: number;
      paymentMode: ExpenseClaimDto["paymentMode"];
    },
  ): Promise<ExpenseClaimDto | null> {
    const { data, error } = await this.supabase.rpc("create_expense_claim", {
      target_production_id: productionId,
      target_department_id: values.departmentId,
      new_category: values.category,
      new_description: values.description,
      new_amount: values.amount,
      new_payment_mode: values.paymentMode,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findExpenseClaim(productionId, data.id);
  }

  async updateExpenseClaim(
    productionId: string,
    expenseId: string,
    values: {
      departmentId: string;
      category: string;
      description: string;
      amount: number;
      paymentMode: ExpenseClaimDto["paymentMode"];
    },
  ): Promise<ExpenseClaimDto | null> {
    const { data, error } = await this.supabase.rpc("update_expense_claim", {
      target_production_id: productionId,
      target_expense_id: expenseId,
      new_department_id: values.departmentId,
      new_category: values.category,
      new_description: values.description,
      new_amount: values.amount,
      new_payment_mode: values.paymentMode,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findExpenseClaim(productionId, data.id);
  }

  async attachExpenseReceipt(
    productionId: string,
    expenseId: string,
    receipt: {
      path: string;
      filename: string | null;
      mimeType: ExpenseReceiptMimeType;
      sizeBytes: number;
    },
  ): Promise<ExpenseClaimDto | null> {
    const args = {
      target_production_id: productionId,
      target_expense_id: expenseId,
      new_receipt_path: receipt.path,
      new_receipt_filename: receipt.filename,
      new_receipt_mime_type: receipt.mimeType,
      new_receipt_size_bytes: receipt.sizeBytes,
    } as unknown as Database["public"]["Functions"]["attach_expense_receipt"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "attach_expense_receipt",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findExpenseClaim(productionId, data.id);
  }

  async reviewExpenseClaim(
    productionId: string,
    expenseId: string,
    action: "approve" | "reject",
    note: string | null,
  ): Promise<ExpenseClaimDto | null> {
    const { data, error } = await this.supabase.rpc(
      action === "approve" ? "approve_expense_claim" : "reject_expense_claim",
      {
        target_production_id: productionId,
        target_expense_id: expenseId,
        new_review_note: note ?? "",
      },
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findExpenseClaim(productionId, data.id);
  }

  async reimburseExpenseClaim(
    productionId: string,
    expenseId: string,
    reference: string,
  ): Promise<ExpenseClaimDto | null> {
    const { data, error } = await this.supabase.rpc("reimburse_expense_claim", {
      target_production_id: productionId,
      target_expense_id: expenseId,
      new_reimbursement_reference: reference,
    });

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findExpenseClaim(productionId, data.id);
  }

  /**
   * Deletes the claim and removes its receipt object from the private bucket.
   * The receipt path is read before the row is removed, because the delete RPC
   * does not return it.
   */
  async deleteExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<string | null> {
    const existing = await this.supabase
      .from("expense_claims")
      .select("receipt_path")
      .eq("production_id", productionId)
      .eq("id", expenseId)
      .maybeSingle();

    assertDatabaseSuccess(existing.error);

    const { data, error } = await this.supabase.rpc("delete_expense_claim", {
      target_production_id: productionId,
      target_expense_id: expenseId,
    });

    assertDatabaseSuccess(error);

    const receiptPath = existing.data?.receipt_path ?? null;
    if (receiptPath) {
      const { error: removeError } = await this.supabase.storage
        .from(EXPENSE_RECEIPT_BUCKET)
        .remove([receiptPath]);
      if (removeError) {
        console.error(
          "The deleted expense receipt could not be removed.",
          removeError,
        );
      }
    }

    return data;
  }

  /**
   * Uploads the receipt to the private bucket and records its metadata on the
   * claim. The previous object is removed once the new metadata is stored.
   */
  async uploadExpenseReceipt(
    productionId: string,
    expenseId: string,
    bytes: Uint8Array,
    filename: string | null,
    mimeType: ExpenseReceiptMimeType,
  ): Promise<ExpenseClaimDto | null> {
    const existing = await this.supabase
      .from("expense_claims")
      .select("receipt_path")
      .eq("production_id", productionId)
      .eq("id", expenseId)
      .maybeSingle();

    assertDatabaseSuccess(existing.error);
    if (!existing.data) {
      throw new Error("Expense claim was not found.");
    }

    const extension = receiptExtension(mimeType);
    const path = `${productionId}/${expenseId}/${crypto.randomUUID()}.${extension}`;
    const storage = this.supabase.storage.from(EXPENSE_RECEIPT_BUCKET);
    const { error: uploadError } = await storage.upload(path, bytes, {
      contentType: mimeType,
      upsert: false,
    });

    if (uploadError) {
      throw uploadError;
    }

    try {
      const claim = await this.attachExpenseReceipt(productionId, expenseId, {
        path,
        filename,
        mimeType,
        sizeBytes: bytes.byteLength,
      });

      if (!claim) {
        throw new Error("attach_expense_receipt returned no record.");
      }

      if (existing.data.receipt_path && existing.data.receipt_path !== path) {
        const { error: removeError } = await storage.remove([
          existing.data.receipt_path,
        ]);
        if (removeError) {
          console.error(
            "The replaced expense receipt could not be removed.",
            removeError,
          );
        }
      }

      return claim;
    } catch (error) {
      const { error: cleanupError } = await storage.remove([path]);
      if (cleanupError) {
        console.error(
          "The uploaded expense receipt could not be removed.",
          cleanupError,
        );
      }
      throw error;
    }
  }

  private async toExpenseClaimDtos(
    rows: ExpenseClaimWithRelations[],
  ): Promise<ExpenseClaimDto[]> {
    if (rows.length === 0) {
      return [];
    }

    const claimantIds = [...new Set(rows.map((row) => row.claimant_user_id))];
    const { data: profiles, error: profileError } = await this.supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", claimantIds);

    assertDatabaseSuccess(profileError);
    const nameById = new Map(
      (profiles ?? []).map((profile) => [profile.id, profile.display_name]),
    );

    const receiptRows = rows.filter(
      (row): row is ExpenseClaimWithRelations & { receipt_path: string } =>
        row.receipt_path !== null,
    );
    const signedUrlByPath = new Map<string, string>();

    if (receiptRows.length > 0) {
      const { data, error } = await this.supabase.storage
        .from(EXPENSE_RECEIPT_BUCKET)
        .createSignedUrls(
          receiptRows.map((row) => row.receipt_path),
          EXPENSE_RECEIPT_URL_TTL_SECONDS,
        );

      if (error) {
        throw error;
      }
      for (const signed of data ?? []) {
        if (signed.path && signed.signedUrl) {
          signedUrlByPath.set(signed.path, signed.signedUrl);
        }
      }
    }

    return rows.map((row) => ({
      id: row.id,
      productionId: row.production_id,
      claimantUserId: row.claimant_user_id,
      claimantName: nameById.get(row.claimant_user_id) ?? null,
      departmentId: row.department_id,
      departmentName: row.departments?.name ?? "",
      category: row.category,
      description: row.description,
      amount: Number(row.amount),
      paymentMode: row.payment_mode,
      status: row.status,
      receiptFilename: row.receipt_filename,
      receiptMimeType: row.receipt_mime_type,
      receiptSizeBytes: row.receipt_size_bytes,
      receiptUrl: row.receipt_path
        ? (signedUrlByPath.get(row.receipt_path) ?? null)
        : null,
      reviewNote: row.review_note,
      reviewedAt: row.reviewed_at,
      reimbursementReference: row.reimbursement_reference,
      reimbursedAt: row.reimbursed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  // Phase 5B — moodboard canvas ----------------------------------------------

  async listMoodboards(
    productionId: string,
    options: MoodboardListOptions,
  ): Promise<RepositoryPage<MoodboardDto>> {
    let query = this.supabase
      .from("moodboards")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.search) {
      query = query.ilike("title", `%${escapeLikePattern(options.search)}%`);
    }

    const sort = options.sort ?? "updatedAt";
    const sortColumn =
      sort === "title"
        ? "title"
        : sort === "createdAt"
          ? "created_at"
          : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: sort === "title" })
      .order("id", { ascending: true })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = data ?? [];
    const cardCounts = await this.countMoodboardCards(
      productionId,
      rows.map((row) => row.id),
    );

    return {
      rows: rows.map((row) => toMoodboardDto(row, cardCounts.get(row.id) ?? 0)),
      total: count ?? rows.length,
    };
  }

  async findMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardDto | null> {
    const { data, error } = await this.supabase
      .from("moodboards")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", moodboardId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const cardCounts = await this.countMoodboardCards(productionId, [data.id]);
    return toMoodboardDto(data, cardCounts.get(data.id) ?? 0);
  }

  async listMoodboardCards(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardCardDto[]> {
    const { data, error } = await this.supabase
      .from("moodboard_cards")
      .select("*")
      .eq("production_id", productionId)
      .eq("moodboard_id", moodboardId)
      .order("z_index", { ascending: true })
      .order("id", { ascending: true });

    assertDatabaseSuccess(error);
    return this.toMoodboardCardDtos(data ?? []);
  }

  async findMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
  ): Promise<MoodboardCardDto | null> {
    const { data, error } = await this.supabase
      .from("moodboard_cards")
      .select("*")
      .eq("production_id", productionId)
      .eq("moodboard_id", moodboardId)
      .eq("id", cardId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const [card] = await this.toMoodboardCardDtos([data]);
    return card ?? null;
  }

  async createMoodboard(
    productionId: string,
    values: { title: string; description: string | null },
  ): Promise<MoodboardDto | null> {
    const args = {
      target_production_id: productionId,
      new_title: values.title,
      new_description: values.description,
    } as unknown as Database["public"]["Functions"]["create_moodboard"]["Args"];

    const { data, error } = await this.supabase.rpc("create_moodboard", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findMoodboard(productionId, data.id);
  }

  async updateMoodboard(
    productionId: string,
    moodboardId: string,
    values: { title: string; description: string | null },
  ): Promise<MoodboardDto | null> {
    const args = {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
      new_title: values.title,
      new_description: values.description,
    } as unknown as Database["public"]["Functions"]["update_moodboard"]["Args"];

    const { data, error } = await this.supabase.rpc("update_moodboard", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findMoodboard(productionId, data.id);
  }

  /**
   * Deletes a board and removes the image objects of its cards. The cards
   * cascade from the board, so their paths are read before the row
   * disappears.
   */
  async deleteMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<string | null> {
    const existing = await this.supabase
      .from("moodboard_cards")
      .select("image_path")
      .eq("production_id", productionId)
      .eq("moodboard_id", moodboardId)
      .not("image_path", "is", null);

    assertDatabaseSuccess(existing.error);

    const { data, error } = await this.supabase.rpc("delete_moodboard", {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
    });

    assertDatabaseSuccess(error);

    const imagePaths = (existing.data ?? [])
      .map((card) => card.image_path)
      .filter((path): path is string => typeof path === "string");
    if (imagePaths.length > 0) {
      const { error: removeError } = await this.supabase.storage
        .from(MOODBOARD_IMAGE_BUCKET)
        .remove(imagePaths);
      if (removeError) {
        console.error(
          "The deleted moodboard images could not be removed.",
          removeError,
        );
      }
    }

    return data;
  }

  async createMoodboardCard(
    productionId: string,
    moodboardId: string,
    values: {
      cardType: MoodboardCardDto["cardType"];
      positionX: number;
      positionY: number;
      width: number;
      height: number;
      zIndex: number;
      content: string | null;
      colourValue: string | null;
    },
  ): Promise<MoodboardCardDto | null> {
    const args = {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
      new_card_type: values.cardType,
      new_position_x: values.positionX,
      new_position_y: values.positionY,
      new_width: values.width,
      new_height: values.height,
      new_z_index: values.zIndex,
      new_content: values.content,
      new_colour_value: values.colourValue,
    } as unknown as Database["public"]["Functions"]["create_moodboard_card"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "create_moodboard_card",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findMoodboardCard(productionId, moodboardId, data.id);
  }

  async updateMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
    values: {
      positionX: number | null;
      positionY: number | null;
      width: number | null;
      height: number | null;
      zIndex: number | null;
      content: string | null;
      colourValue: string | null;
      expectedVersion: number | null;
    },
  ): Promise<MoodboardCardDto | null> {
    const args = {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
      target_card_id: cardId,
      new_position_x: values.positionX,
      new_position_y: values.positionY,
      new_width: values.width,
      new_height: values.height,
      new_z_index: values.zIndex,
      new_content: values.content,
      new_colour_value: values.colourValue,
      expected_version: values.expectedVersion,
    } as unknown as Database["public"]["Functions"]["update_moodboard_card"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "update_moodboard_card",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findMoodboardCard(productionId, moodboardId, data.id);
  }

  async moveMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
    values: {
      positionX: number;
      positionY: number;
      zIndex: number | null;
      expectedVersion: number | null;
    },
  ): Promise<MoodboardCardDto | null> {
    const args = {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
      target_card_id: cardId,
      new_position_x: values.positionX,
      new_position_y: values.positionY,
      new_z_index: values.zIndex,
      expected_version: values.expectedVersion,
    } as unknown as Database["public"]["Functions"]["move_moodboard_card"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "move_moodboard_card",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findMoodboardCard(productionId, moodboardId, data.id);
  }

  /**
   * Deletes a card and removes its image object. The path is read before the
   * row disappears, because the delete RPC does not return it.
   */
  async deleteMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
  ): Promise<string | null> {
    const existing = await this.supabase
      .from("moodboard_cards")
      .select("image_path")
      .eq("production_id", productionId)
      .eq("moodboard_id", moodboardId)
      .eq("id", cardId)
      .maybeSingle();

    assertDatabaseSuccess(existing.error);

    const { data, error } = await this.supabase.rpc("delete_moodboard_card", {
      target_production_id: productionId,
      target_moodboard_id: moodboardId,
      target_card_id: cardId,
    });

    assertDatabaseSuccess(error);

    const imagePath = existing.data?.image_path ?? null;
    if (imagePath) {
      const { error: removeError } = await this.supabase.storage
        .from(MOODBOARD_IMAGE_BUCKET)
        .remove([imagePath]);
      if (removeError) {
        console.error(
          "The deleted moodboard image could not be removed.",
          removeError,
        );
      }
    }

    return data;
  }

  /**
   * Uploads the image of an image card to the private bucket and records its
   * metadata on the card. The previous object is removed once the new metadata
   * is stored, and the new object is removed when the metadata cannot be
   * written.
   */
  async uploadMoodboardCardImage(
    productionId: string,
    moodboardId: string,
    cardId: string,
    bytes: Uint8Array,
    filename: string | null,
    mimeType: MoodboardImageMimeType,
  ): Promise<MoodboardCardDto | null> {
    const existing = await this.supabase
      .from("moodboard_cards")
      .select("image_path")
      .eq("production_id", productionId)
      .eq("moodboard_id", moodboardId)
      .eq("id", cardId)
      .maybeSingle();

    assertDatabaseSuccess(existing.error);
    if (!existing.data) {
      throw new Error("Moodboard card was not found.");
    }

    const extension = moodboardImageExtension(mimeType);
    const path = `${productionId}/${moodboardId}/${cardId}/${crypto.randomUUID()}.${extension}`;
    const storage = this.supabase.storage.from(MOODBOARD_IMAGE_BUCKET);
    const { error: uploadError } = await storage.upload(path, bytes, {
      contentType: mimeType,
      upsert: false,
    });

    if (uploadError) {
      throw uploadError;
    }

    try {
      const args = {
        target_production_id: productionId,
        target_moodboard_id: moodboardId,
        target_card_id: cardId,
        new_image_path: path,
        new_image_filename: filename,
        new_image_mime_type: mimeType,
        new_image_size_bytes: bytes.byteLength,
      } as unknown as Database["public"]["Functions"]["attach_moodboard_card_image"]["Args"];

      const { data, error } = await this.supabase.rpc(
        "attach_moodboard_card_image",
        args,
      );

      assertDatabaseSuccess(error);
      if (!data) {
        throw new Error("attach_moodboard_card_image returned no record.");
      }

      if (existing.data.image_path && existing.data.image_path !== path) {
        const { error: removeError } = await storage.remove([
          existing.data.image_path,
        ]);
        if (removeError) {
          console.error(
            "The replaced moodboard image could not be removed.",
            removeError,
          );
        }
      }

      return this.findMoodboardCard(productionId, moodboardId, cardId);
    } catch (error) {
      const { error: cleanupError } = await storage.remove([path]);
      if (cleanupError) {
        console.error(
          "The uploaded moodboard image could not be removed.",
          cleanupError,
        );
      }
      throw error;
    }
  }

  /**
   * Counts the cards of the given boards in one round trip, so the board list
   * does not issue one count query per board.
   */
  private async countMoodboardCards(
    productionId: string,
    moodboardIds: string[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (moodboardIds.length === 0) {
      return counts;
    }

    const { data, error } = await this.supabase
      .from("moodboard_cards")
      .select("moodboard_id")
      .eq("production_id", productionId)
      .in("moodboard_id", moodboardIds);

    assertDatabaseSuccess(error);
    for (const row of data ?? []) {
      counts.set(row.moodboard_id, (counts.get(row.moodboard_id) ?? 0) + 1);
    }
    return counts;
  }

  /**
   * Converts the card rows and attaches a short-lived signed URL to the cards
   * that carry an image.
   */
  private async toMoodboardCardDtos(
    rows: MoodboardCardRow[],
  ): Promise<MoodboardCardDto[]> {
    if (rows.length === 0) {
      return [];
    }

    const imageRows = rows.filter(
      (row): row is MoodboardCardRow & { image_path: string } =>
        row.image_path !== null,
    );
    const signedUrlByPath = new Map<string, string>();

    if (imageRows.length > 0) {
      const { data, error } = await this.supabase.storage
        .from(MOODBOARD_IMAGE_BUCKET)
        .createSignedUrls(
          imageRows.map((row) => row.image_path),
          MOODBOARD_IMAGE_URL_TTL_SECONDS,
        );

      if (error) {
        throw error;
      }
      for (const signed of data ?? []) {
        if (signed.path && signed.signedUrl) {
          signedUrlByPath.set(signed.path, signed.signedUrl);
        }
      }
    }

    return rows.map((row) =>
      toMoodboardCardDto(
        row,
        row.image_path ? (signedUrlByPath.get(row.image_path) ?? null) : null,
      ),
    );
  }

  // Phase 6A — communication ----------------------------------------------------

  async listChannels(
    productionId: string,
    options: ChannelListOptions,
  ): Promise<RepositoryPage<ChannelDto>> {
    let query = this.supabase
      .from("channels")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.search) {
      query = query.ilike("name", `%${escapeLikePattern(options.search)}%`);
    }

    const sort = options.sort ?? "updatedAt";
    const sortColumn =
      sort === "name"
        ? "name"
        : sort === "createdAt"
          ? "created_at"
          : "updated_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: sort === "name" })
      .order("id", { ascending: true })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = data ?? [];
    const messageCounts = await this.countChannelMessages(
      productionId,
      rows.map((row) => row.id),
    );

    return {
      rows: rows.map((row) =>
        toChannelDto(row, messageCounts.get(row.id) ?? 0),
      ),
      total: count ?? rows.length,
    };
  }

  async findChannel(
    productionId: string,
    channelId: string,
  ): Promise<ChannelDto | null> {
    const { data, error } = await this.supabase
      .from("channels")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", channelId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    const messageCounts = await this.countChannelMessages(productionId, [
      data.id,
    ]);
    return toChannelDto(data, messageCounts.get(data.id) ?? 0);
  }

  async createChannel(
    productionId: string,
    values: {
      name: string;
      description: string | null;
      channelType: Database["public"]["Enums"]["channel_type"];
    },
  ): Promise<ChannelDto | null> {
    const args = {
      target_production_id: productionId,
      new_name: values.name,
      new_description: values.description,
      new_channel_type: values.channelType,
    } as unknown as Database["public"]["Functions"]["create_channel"]["Args"];

    const { data, error } = await this.supabase.rpc("create_channel", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findChannel(productionId, data.id);
  }

  async updateChannel(
    productionId: string,
    channelId: string,
    values: {
      name: string;
      description: string | null;
      channelType: Database["public"]["Enums"]["channel_type"];
    },
  ): Promise<ChannelDto | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
      new_name: values.name,
      new_description: values.description,
      new_channel_type: values.channelType,
    } as unknown as Database["public"]["Functions"]["update_channel"]["Args"];

    const { data, error } = await this.supabase.rpc("update_channel", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return this.findChannel(productionId, data.id);
  }

  async deleteChannel(
    productionId: string,
    channelId: string,
  ): Promise<string | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
    } as unknown as Database["public"]["Functions"]["delete_channel"]["Args"];

    const { data, error } = await this.supabase.rpc("delete_channel", args);

    assertDatabaseSuccess(error);
    return data ?? null;
  }

  async listMessages(
    productionId: string,
    channelId: string,
    options: MessageListOptions,
  ): Promise<RepositoryPage<MessageDto>> {
    const query = this.supabase
      .from("messages")
      .select("*", { count: "exact" })
      .eq("production_id", productionId)
      .eq("channel_id", channelId)
      .is("parent_message_id", null);

    const sort = options.sort ?? "createdAt";
    const sortColumn = sort === "updatedAt" ? "updated_at" : "created_at";
    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order(sortColumn, { ascending: !isDescendingSort(sort) })
      .order("id", { ascending: true })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = data ?? [];
    return {
      rows: rows.map((row) => toMessageDto(row)),
      total: count ?? rows.length,
    };
  }

  async listMessageReplies(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto[]> {
    const { data, error } = await this.supabase
      .from("messages")
      .select("*")
      .eq("production_id", productionId)
      .eq("channel_id", channelId)
      .eq("parent_message_id", messageId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    assertDatabaseSuccess(error);
    return (data ?? []).map((row) => toMessageDto(row));
  }

  async findMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto | null> {
    const { data, error } = await this.supabase
      .from("messages")
      .select("*")
      .eq("production_id", productionId)
      .eq("channel_id", channelId)
      .eq("id", messageId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toMessageDto(data);
  }

  async createMessage(
    productionId: string,
    channelId: string,
    body: string,
  ): Promise<MessageDto | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
      new_body: body,
    } as unknown as Database["public"]["Functions"]["create_message"]["Args"];

    const { data, error } = await this.supabase.rpc("create_message", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toMessageDto(data);
  }

  async replyToMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    body: string,
  ): Promise<MessageDto | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
      target_message_id: messageId,
      new_body: body,
    } as unknown as Database["public"]["Functions"]["reply_to_message"]["Args"];

    const { data, error } = await this.supabase.rpc("reply_to_message", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toMessageDto(data);
  }

  async updateMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    body: string,
  ): Promise<MessageDto | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
      target_message_id: messageId,
      new_body: body,
    } as unknown as Database["public"]["Functions"]["update_message"]["Args"];

    const { data, error } = await this.supabase.rpc("update_message", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toMessageDto(data);
  }

  async deleteMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<string | null> {
    const args = {
      target_production_id: productionId,
      target_channel_id: channelId,
      target_message_id: messageId,
    } as unknown as Database["public"]["Functions"]["delete_message"]["Args"];

    const { data, error } = await this.supabase.rpc("delete_message", args);

    assertDatabaseSuccess(error);
    return data ?? null;
  }

  /**
   * Counts the messages of the given channels in one round trip, so the channel
   * list does not issue one count query per channel.
   */
  private async countChannelMessages(
    productionId: string,
    channelIds: string[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (channelIds.length === 0) {
      return counts;
    }

    const { data, error } = await this.supabase
      .from("messages")
      .select("channel_id")
      .eq("production_id", productionId)
      .in("channel_id", channelIds);

    assertDatabaseSuccess(error);
    for (const row of data ?? []) {
      counts.set(row.channel_id, (counts.get(row.channel_id) ?? 0) + 1);
    }
    return counts;
  }

  // Phase 6B — notifications ---------------------------------------------------

  async listNotifications(
    productionId: string,
    options: NotificationListOptions,
  ): Promise<RepositoryPage<NotificationDto>> {
    let query = this.supabase
      .from("notifications")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.kind) {
      query = query.eq("kind", options.kind);
    }
    if (options.unreadOnly) {
      query = query.is("read_at", null);
    }

    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = data ?? [];
    return {
      rows: rows.map((row) => toNotificationDto(row)),
      total: count ?? rows.length,
    };
  }

  async countUnreadNotifications(productionId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("production_id", productionId)
      .is("read_at", null);

    assertDatabaseSuccess(error);
    return count ?? 0;
  }

  async findNotification(
    productionId: string,
    notificationId: string,
  ): Promise<NotificationDto | null> {
    const { data, error } = await this.supabase
      .from("notifications")
      .select("*")
      .eq("production_id", productionId)
      .eq("id", notificationId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toNotificationDto(data);
  }

  async markNotificationRead(
    productionId: string,
    notificationId: string,
  ): Promise<string | null> {
    const args = {
      target_production_id: productionId,
      target_notification_id: notificationId,
    } as unknown as Database["public"]["Functions"]["mark_notification_read"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "mark_notification_read",
      args,
    );

    assertDatabaseSuccess(error);
    return data ?? null;
  }

  async markAllNotificationsRead(productionId: string): Promise<number> {
    const args = {
      target_production_id: productionId,
    } as unknown as Database["public"]["Functions"]["mark_all_notifications_read"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "mark_all_notifications_read",
      args,
    );

    assertDatabaseSuccess(error);
    return data ?? 0;
  }

  async findNotificationPreferences(
    productionId: string,
    userId: string,
  ): Promise<NotificationPreferenceDto | null> {
    const { data, error } = await this.supabase
      .from("notification_preferences")
      .select("*")
      .eq("production_id", productionId)
      .eq("user_id", userId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toNotificationPreferenceDto(data);
  }

  async upsertNotificationPreferences(
    productionId: string,
    values: {
      messageNotifications: boolean;
      unitAlertNotifications: boolean;
      pushNotifications: boolean;
      inAppNotifications: boolean;
    },
  ): Promise<NotificationPreferenceDto | null> {
    const args = {
      target_production_id: productionId,
      new_message_notifications: values.messageNotifications,
      new_unit_alert_notifications: values.unitAlertNotifications,
      new_push_notifications: values.pushNotifications,
      new_in_app_notifications: values.inAppNotifications,
    } as unknown as Database["public"]["Functions"]["upsert_notification_preferences"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "upsert_notification_preferences",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toNotificationPreferenceDto(data);
  }

  async listUnitAlerts(
    productionId: string,
    options: UnitAlertListOptions,
  ): Promise<RepositoryPage<UnitAlertDto>> {
    let query = this.supabase
      .from("unit_alerts")
      .select("*", { count: "exact" })
      .eq("production_id", productionId);

    if (options.severity) {
      query = query.eq("severity", options.severity);
    }

    const { start, end } = pageRange(options.page, options.pageSize);
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(start, end);

    assertDatabaseSuccess(error);
    const rows = data ?? [];
    return {
      rows: rows.map((row) => toUnitAlertDto(row)),
      total: count ?? rows.length,
    };
  }

  async createUnitAlert(
    productionId: string,
    values: {
      title: string;
      body: string;
      severity: Database["public"]["Enums"]["alert_severity"];
    },
  ): Promise<UnitAlertDto | null> {
    const args = {
      target_production_id: productionId,
      alert_title: values.title,
      alert_body: values.body,
      alert_severity: values.severity,
    } as unknown as Database["public"]["Functions"]["create_unit_alert"]["Args"];

    const { data, error } = await this.supabase.rpc("create_unit_alert", args);

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toUnitAlertDto(data);
  }

  async listPushTokens(): Promise<PushTokenDto[]> {
    const { data, error } = await this.supabase
      .from("push_tokens")
      .select("*")
      .order("last_seen_at", { ascending: false })
      .order("id", { ascending: true });

    assertDatabaseSuccess(error);
    return (data ?? []).map((row) => toPushTokenDto(row));
  }

  async registerPushToken(values: {
    token: string;
    platform: Database["public"]["Enums"]["push_platform"];
    deviceName: string | null;
  }): Promise<PushTokenDto | null> {
    const args = {
      new_token: values.token,
      new_platform: values.platform,
      new_device_name: values.deviceName,
    } as unknown as Database["public"]["Functions"]["register_push_token"]["Args"];

    const { data, error } = await this.supabase.rpc(
      "register_push_token",
      args,
    );

    assertDatabaseSuccess(error);
    if (!data) {
      return null;
    }
    return toPushTokenDto(data);
  }

  async deletePushToken(pushTokenId: string): Promise<string | null> {
    const args = {
      target_push_token_id: pushTokenId,
    } as unknown as Database["public"]["Functions"]["delete_push_token"]["Args"];

    const { data, error } = await this.supabase.rpc("delete_push_token", args);

    assertDatabaseSuccess(error);
    return data ?? null;
  }
}
