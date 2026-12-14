import "server-only";

import type {
  BudgetOverviewDto,
  CallSheetDto,
  CastingActorDto,
  ChannelDto,
  CrewMemberDto,
  DepartmentDto,
  EditEntryDto,
  ExpenseClaimDto,
  ExpenseReceiptMimeType,
  MessageDto,
  MoodboardCardDto,
  MoodboardDetailDto,
  MoodboardDto,
  MoodboardImageMimeType,
  NotificationDto,
  NotificationPreferenceDto,
  PaginatedResponse,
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
import type { EditEntryValues } from "@sampada/types";
import type {
  BudgetUpdateInput,
  CallSheetCreateInput,
  CallSheetDuplicateInput,
  CallSheetUpdateInput,
  CastingActorCreateInput,
  CastingActorListQueryInput,
  CastingActorUpdateInput,
  ChannelCreateInput,
  ChannelListQueryInput,
  ChannelUpdateInput,
  CrewAvailabilityUpdateInput,
  CrewMemberCreateInput,
  CrewMemberListQueryInput,
  CrewMemberUpdateInput,
  CallSheetListQueryInput,
  DepartmentCreateInput,
  DepartmentUpdateInput,
  EditEntryCreateInput,
  EditEntryListQueryInput,
  EditEntryUpdateInput,
  ExpenseClaimCreateInput,
  ExpenseClaimListQueryInput,
  ExpenseClaimReviewInput,
  ExpenseClaimReimbursementInput,
  ExpenseClaimUpdateInput,
  MessageCreateInput,
  MessageListQueryInput,
  MessageUpdateInput,
  MoodboardCardCreateInput,
  MoodboardCardMoveInput,
  MoodboardCardUpdateInput,
  MoodboardCreateInput,
  MoodboardListQueryInput,
  MoodboardUpdateInput,
  NotificationListQueryInput,
  NotificationPreferenceUpdateInput,
  PushTokenCreateInput,
  SceneCreateInput,
  SceneListQueryInput,
  SceneUpdateInput,
  ShotApprovalInput,
  ShotCreateInput,
  ShotListQueryInput,
  ShotUpdateInput,
  ShotVfxEstimateInput,
  TaskCategoryCreateInput,
  TaskCategoryListQueryInput,
  TaskCategoryUpdateInput,
  TaskCreateInput,
  TaskListQueryInput,
  TaskUpdateInput,
  TakeCreateInput,
  TakeListQueryInput,
  TakeUpdateInput,
  UnitAlertCreateInput,
  UnitAlertListQueryInput,
} from "@sampada/validators";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MOODBOARD_DEFAULT_CARD_HEIGHT,
  MOODBOARD_DEFAULT_CARD_WIDTH,
} from "@sampada/types";
import type { Database } from "@/lib/supabase/database.types";
import {
  assertDatabaseSuccess,
  mapDatabaseError,
} from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";
import {
  requireProductionCapability,
  requireProductionCapabilityAny,
} from "@/modules/productions/server/authorization";
import {
  ProductionManagementRepository,
  type CallSheetListOptions,
  type CastingActorListOptions,
  type ChannelListOptions,
  type CrewMemberListOptions,
  type EditEntryListOptions,
  type ExpenseClaimListOptions,
  type MessageListOptions,
  type MoodboardListOptions,
  type NotificationListOptions,
  type SceneListOptions,
  type ShotListOptions,
  type TakeListOptions,
  type TaskCategoryListOptions,
  type TaskListOptions,
  type UnitAlertListOptions,
} from "./repository";
import { buildEditEntryCsv, buildEditEntryEdl } from "./edit-summary";
import { buildVfxBudgetSummary } from "./budget-summary";

function pageInfo(page: number, pageSize: number, total: number) {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

function notFound(message: string): ApiError {
  return new ApiError({ code: "NOT_FOUND", message, status: 404 });
}

export interface ProductionManagementRepositoryContract {
  listCrewMembers(
    productionId: string,
    options: CrewMemberListOptions,
  ): Promise<{ rows: CrewMemberDto[]; total: number }>;
  findCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<CrewMemberDto | null>;
  findCrewMemberByProductionMemberId(
    productionId: string,
    productionMemberId: string,
  ): Promise<CrewMemberDto | null>;
  createCrewMember(
    productionId: string,
    values: {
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
    },
  ): Promise<CrewMemberDto>;
  updateCrewMember(
    productionId: string,
    crewMemberId: string,
    values: {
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
    },
  ): Promise<CrewMemberDto | null>;
  updateCrewAvailability(
    productionId: string,
    crewMemberId: string,
    availability: Database["public"]["Enums"]["crew_availability"],
  ): Promise<CrewMemberDto | null>;
  deleteCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<string | null>;
  listTaskCategories(
    productionId: string,
    options: TaskCategoryListOptions,
  ): Promise<{ rows: TaskCategoryDto[]; total: number }>;
  findTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<TaskCategoryDto | null>;
  createTaskCategory(
    productionId: string,
    values: { name: string; sortOrder?: number },
  ): Promise<TaskCategoryDto>;
  updateTaskCategory(
    productionId: string,
    taskCategoryId: string,
    values: { name: string; sortOrder: number },
  ): Promise<TaskCategoryDto | null>;
  deleteTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<string | null>;
  listTasks(
    productionId: string,
    options: TaskListOptions,
  ): Promise<{ rows: TaskDto[]; total: number }>;
  findTask(productionId: string, taskId: string): Promise<TaskDto | null>;
  createTask(
    productionId: string,
    values: {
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
    },
  ): Promise<TaskDto>;
  updateTask(
    productionId: string,
    taskId: string,
    values: {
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
    },
  ): Promise<TaskDto | null>;
  deleteTask(productionId: string, taskId: string): Promise<string | null>;
  listCastingActors(
    productionId: string,
    options: CastingActorListOptions,
  ): Promise<{ rows: CastingActorDto[]; total: number }>;
  findCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<CastingActorDto | null>;
  createCastingActor(
    productionId: string,
    values: {
      name: string;
      age: number | null;
      characterRole: string | null;
      languages: string[];
      email: string | null;
      phone: string | null;
      instagramUrl: string | null;
      auditionNotes: string | null;
      status: Database["public"]["Enums"]["casting_status"];
    },
  ): Promise<CastingActorDto>;
  updateCastingActor(
    productionId: string,
    castingActorId: string,
    values: {
      name: string;
      age: number | null;
      characterRole: string | null;
      languages: string[];
      email: string | null;
      phone: string | null;
      instagramUrl: string | null;
      auditionNotes: string | null;
      status: Database["public"]["Enums"]["casting_status"];
    },
  ): Promise<CastingActorDto | null>;
  uploadCastingPhoto(
    productionId: string,
    castingActorId: string,
    bytes: Uint8Array,
    mimeType: "image/jpeg" | "image/png" | "image/webp",
  ): Promise<CastingActorDto>;
  deleteCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<string | null>;
  listScenes(
    productionId: string,
    options: SceneListOptions,
  ): Promise<{ rows: SceneDto[]; total: number }>;
  findScene(productionId: string, sceneId: string): Promise<SceneDto | null>;
  createScene(
    productionId: string,
    values: {
      sceneNumber: string;
      slugline: string;
      location: string | null;
      scriptNotes: string | null;
      sortOrder: number;
    },
  ): Promise<SceneDto>;
  updateScene(
    productionId: string,
    sceneId: string,
    values: {
      sceneNumber: string;
      slugline: string;
      location: string | null;
      scriptNotes: string | null;
      sortOrder: number;
    },
  ): Promise<SceneDto | null>;
  deleteScene(productionId: string, sceneId: string): Promise<string | null>;
  listCallSheets(
    productionId: string,
    options: CallSheetListOptions,
  ): Promise<{ rows: CallSheetDto[]; total: number }>;
  findCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<CallSheetDto | null>;
  createCallSheet(
    productionId: string,
    values: {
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
    },
  ): Promise<CallSheetDto>;
  updateCallSheet(
    productionId: string,
    callSheetId: string,
    values: {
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
    },
  ): Promise<CallSheetDto | null>;
  duplicateCallSheet(
    productionId: string,
    sourceCallSheetId: string,
    values: { dayLabel?: string; shootingDate?: string },
  ): Promise<CallSheetDto | null>;
  deleteCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<string | null>;
  listShots(
    productionId: string,
    options: ShotListOptions,
  ): Promise<{ rows: ShotDto[]; total: number }>;
  findShot(productionId: string, shotId: string): Promise<ShotDto | null>;
  createShot(productionId: string, values: ShotValues): Promise<ShotDto>;
  updateShot(
    productionId: string,
    shotId: string,
    values: ShotValues,
  ): Promise<ShotDto | null>;
  deleteShot(productionId: string, shotId: string): Promise<string | null>;
  listTakes(
    productionId: string,
    options: TakeListOptions,
  ): Promise<{ rows: TakeDto[]; total: number }>;
  findTake(productionId: string, takeId: string): Promise<TakeDto | null>;
  createTake(productionId: string, values: TakeValues): Promise<TakeDto>;
  updateTake(
    productionId: string,
    takeId: string,
    values: TakeValues,
  ): Promise<TakeDto | null>;
  deleteTake(productionId: string, takeId: string): Promise<string | null>;
  approveShot(
    productionId: string,
    values: ShotApprovalValues,
  ): Promise<ShotDto>;
  listEditEntries(
    productionId: string,
    options: EditEntryListOptions,
  ): Promise<{ rows: EditEntryDto[]; total: number }>;
  findEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<EditEntryDto | null>;
  listAllEditEntries(productionId: string): Promise<EditEntryDto[]>;
  createEditEntry(
    productionId: string,
    values: EditEntryValues,
  ): Promise<EditEntryDto>;
  updateEditEntry(
    productionId: string,
    entryId: string,
    values: EditEntryValues,
  ): Promise<EditEntryDto | null>;
  deleteEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<string | null>;
  findProductionBudget(productionId: string): Promise<{
    vfx_cap: number;
    vfx_contingency_percent: number;
  } | null>;
  updateProductionBudget(
    productionId: string,
    vfxCap: number,
    vfxContingencyPercent: number,
  ): Promise<{
    vfx_cap: number;
    vfx_contingency_percent: number;
  } | null>;
  listVfxEstimates(productionId: string): Promise<
    Array<{
      shotId: string;
      shotNumber: string;
      productionMethod: Database["public"]["Enums"]["production_method"];
      estimatedVfxCost: number | null;
    }>
  >;
  setShotVfxEstimate(
    productionId: string,
    shotId: string,
    estimatedVfxCost: number | null,
  ): Promise<ShotDto | null>;
  listDepartments(productionId: string): Promise<DepartmentDto[]>;
  findDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<DepartmentDto | null>;
  createDepartment(
    productionId: string,
    values: { name: string; code: string; allocatedAmount: number },
  ): Promise<DepartmentDto | null>;
  updateDepartment(
    productionId: string,
    departmentId: string,
    values: { name: string; code: string; allocatedAmount: number },
  ): Promise<DepartmentDto | null>;
  deleteDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<string | null>;
  listExpenseClaims(
    productionId: string,
    options: ExpenseClaimListOptions,
  ): Promise<{ rows: ExpenseClaimDto[]; total: number }>;
  findExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<ExpenseClaimDto | null>;
  createExpenseClaim(
    productionId: string,
    values: {
      departmentId: string;
      category: string;
      description: string;
      amount: number;
      paymentMode: ExpenseClaimDto["paymentMode"];
    },
  ): Promise<ExpenseClaimDto | null>;
  updateExpenseClaim(
    productionId: string,
    expenseId: string,
    values: {
      departmentId: string;
      category: string;
      description: string;
      amount: number;
      paymentMode: ExpenseClaimDto["paymentMode"];
    },
  ): Promise<ExpenseClaimDto | null>;
  attachExpenseReceipt(
    productionId: string,
    expenseId: string,
    receipt: {
      path: string;
      filename: string | null;
      mimeType: ExpenseReceiptMimeType;
      sizeBytes: number;
    },
  ): Promise<ExpenseClaimDto | null>;
  reviewExpenseClaim(
    productionId: string,
    expenseId: string,
    action: "approve" | "reject",
    note: string | null,
  ): Promise<ExpenseClaimDto | null>;
  reimburseExpenseClaim(
    productionId: string,
    expenseId: string,
    reference: string,
  ): Promise<ExpenseClaimDto | null>;
  deleteExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<string | null>;
  uploadExpenseReceipt(
    productionId: string,
    expenseId: string,
    bytes: Uint8Array,
    filename: string | null,
    mimeType: ExpenseReceiptMimeType,
  ): Promise<ExpenseClaimDto | null>;
  listMoodboards(
    productionId: string,
    options: MoodboardListOptions,
  ): Promise<{ rows: MoodboardDto[]; total: number }>;
  findMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardDto | null>;
  listMoodboardCards(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardCardDto[]>;
  findMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
  ): Promise<MoodboardCardDto | null>;
  createMoodboard(
    productionId: string,
    values: { title: string; description: string | null },
  ): Promise<MoodboardDto | null>;
  updateMoodboard(
    productionId: string,
    moodboardId: string,
    values: { title: string; description: string | null },
  ): Promise<MoodboardDto | null>;
  deleteMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<string | null>;
  createMoodboardCard(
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
  ): Promise<MoodboardCardDto | null>;
  updateMoodboardCard(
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
  ): Promise<MoodboardCardDto | null>;
  moveMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
    values: {
      positionX: number;
      positionY: number;
      zIndex: number | null;
      expectedVersion: number | null;
    },
  ): Promise<MoodboardCardDto | null>;
  deleteMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
  ): Promise<string | null>;
  uploadMoodboardCardImage(
    productionId: string,
    moodboardId: string,
    cardId: string,
    bytes: Uint8Array,
    filename: string | null,
    mimeType: MoodboardImageMimeType,
  ): Promise<MoodboardCardDto | null>;
  listChannels(
    productionId: string,
    options: ChannelListOptions,
  ): Promise<{ rows: ChannelDto[]; total: number }>;
  findChannel(
    productionId: string,
    channelId: string,
  ): Promise<ChannelDto | null>;
  createChannel(
    productionId: string,
    values: {
      name: string;
      description: string | null;
      channelType: Database["public"]["Enums"]["channel_type"];
    },
  ): Promise<ChannelDto | null>;
  updateChannel(
    productionId: string,
    channelId: string,
    values: {
      name: string;
      description: string | null;
      channelType: Database["public"]["Enums"]["channel_type"];
    },
  ): Promise<ChannelDto | null>;
  deleteChannel(
    productionId: string,
    channelId: string,
  ): Promise<string | null>;
  listMessages(
    productionId: string,
    channelId: string,
    options: MessageListOptions,
  ): Promise<{ rows: MessageDto[]; total: number }>;
  listMessageReplies(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto[]>;
  findMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto | null>;
  createMessage(
    productionId: string,
    channelId: string,
    body: string,
  ): Promise<MessageDto | null>;
  replyToMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    body: string,
  ): Promise<MessageDto | null>;
  updateMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    body: string,
  ): Promise<MessageDto | null>;
  deleteMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<string | null>;
  listNotifications(
    productionId: string,
    options: NotificationListOptions,
  ): Promise<{ rows: NotificationDto[]; total: number }>;
  countUnreadNotifications(productionId: string): Promise<number>;
  findNotification(
    productionId: string,
    notificationId: string,
  ): Promise<NotificationDto | null>;
  markNotificationRead(
    productionId: string,
    notificationId: string,
  ): Promise<string | null>;
  markAllNotificationsRead(productionId: string): Promise<number>;
  findNotificationPreferences(
    productionId: string,
    userId: string,
  ): Promise<NotificationPreferenceDto | null>;
  upsertNotificationPreferences(
    productionId: string,
    values: {
      messageNotifications: boolean;
      unitAlertNotifications: boolean;
      pushNotifications: boolean;
      inAppNotifications: boolean;
    },
  ): Promise<NotificationPreferenceDto | null>;
  listUnitAlerts(
    productionId: string,
    options: UnitAlertListOptions,
  ): Promise<{ rows: UnitAlertDto[]; total: number }>;
  createUnitAlert(
    productionId: string,
    values: {
      title: string;
      body: string;
      severity: Database["public"]["Enums"]["alert_severity"];
    },
  ): Promise<UnitAlertDto | null>;
  listPushTokens(): Promise<PushTokenDto[]>;
  registerPushToken(values: {
    token: string;
    platform: Database["public"]["Enums"]["push_platform"];
    deviceName: string | null;
  }): Promise<PushTokenDto | null>;
  deletePushToken(pushTokenId: string): Promise<string | null>;
}

export class ProductionManagementService {
  private readonly repository: ProductionManagementRepositoryContract;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly userId: string,
    repository?: ProductionManagementRepositoryContract,
  ) {
    this.repository =
      repository ?? new ProductionManagementRepository(supabase);
  }

  async listCrewMembers(
    productionId: string,
    input: CrewMemberListQueryInput,
  ): Promise<PaginatedResponse<CrewMemberDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.read",
    );
    return this.withDatabaseError(
      "Crew members could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listCrewMembers(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.department ? { department: input.department } : {}),
            ...(input.availability ? { availability: input.availability } : {}),
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getMyCrewMember(productionId: string): Promise<CrewMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.self.read",
    );
    return this.withDatabaseError(
      "Crew profile could not be loaded.",
      async () => {
        const { data: membership, error } = await this.supabase
          .from("production_members")
          .select("id")
          .eq("production_id", productionId)
          .eq("user_id", this.userId)
          .maybeSingle();

        assertDatabaseSuccess(error);
        if (!membership) {
          throw notFound("Crew profile was not found.");
        }

        const crewMember =
          await this.repository.findCrewMemberByProductionMemberId(
            productionId,
            membership.id,
          );
        if (!crewMember) {
          throw notFound("Crew profile was not found.");
        }
        return crewMember;
      },
    );
  }

  async getCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<CrewMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.read",
    );
    return this.withDatabaseError(
      "Crew member could not be loaded.",
      async () => {
        const crewMember = await this.repository.findCrewMember(
          productionId,
          crewMemberId,
        );
        if (!crewMember) {
          throw notFound("Crew member was not found.");
        }
        return crewMember;
      },
    );
  }

  async createCrewMember(
    productionId: string,
    input: CrewMemberCreateInput,
  ): Promise<CrewMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.manage",
    );
    return this.withDatabaseError(
      "Crew member could not be created.",
      async () =>
        this.repository.createCrewMember(productionId, {
          productionMemberId: input.productionMemberId ?? null,
          name: input.name,
          title: input.title,
          department: input.department,
          email: input.email ?? null,
          phone: input.phone ?? null,
          dayRate: input.dayRate ?? null,
          projectRate: input.projectRate ?? null,
          availability: input.availability,
          notes: input.notes ?? null,
        }),
      "A crew member with conflicting unique values already exists.",
    );
  }

  async updateCrewMember(
    productionId: string,
    crewMemberId: string,
    input: CrewMemberUpdateInput,
  ): Promise<CrewMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.manage",
    );
    return this.withDatabaseError(
      "Crew member could not be updated.",
      async () => {
        const current = await this.repository.findCrewMember(
          productionId,
          crewMemberId,
        );
        if (!current) {
          throw notFound("Crew member was not found.");
        }
        const updated = await this.repository.updateCrewMember(
          productionId,
          crewMemberId,
          {
            productionMemberId:
              input.productionMemberId === undefined
                ? current.productionMemberId
                : input.productionMemberId,
            name: input.name ?? current.name,
            title: input.title ?? current.title,
            department: input.department ?? current.department,
            email: input.email === undefined ? current.email : input.email,
            phone: input.phone === undefined ? current.phone : input.phone,
            dayRate:
              input.dayRate === undefined ? current.dayRate : input.dayRate,
            projectRate:
              input.projectRate === undefined
                ? current.projectRate
                : input.projectRate,
            availability: input.availability ?? current.availability,
            notes: input.notes === undefined ? current.notes : input.notes,
          },
        );
        if (!updated) {
          throw notFound("Crew member was not found.");
        }
        return updated;
      },
      "A crew member with conflicting unique values already exists.",
    );
  }

  async updateCrewAvailability(
    productionId: string,
    crewMemberId: string,
    input: CrewAvailabilityUpdateInput,
  ): Promise<CrewMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.availability.manage",
    );
    return this.withDatabaseError(
      "Crew availability could not be updated.",
      async () => {
        const updated = await this.repository.updateCrewAvailability(
          productionId,
          crewMemberId,
          input.availability,
        );
        if (!updated) {
          throw notFound("Crew member was not found.");
        }
        return updated;
      },
    );
  }

  async removeCrewMember(
    productionId: string,
    crewMemberId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "crew.manage",
    );
    return this.withDatabaseError(
      "Crew member could not be deleted.",
      async () => {
        const id = await this.repository.deleteCrewMember(
          productionId,
          crewMemberId,
        );
        if (!id) {
          throw notFound("Crew member was not found.");
        }
        return { id };
      },
    );
  }

  async listTaskCategories(
    productionId: string,
    input: TaskCategoryListQueryInput,
  ): Promise<PaginatedResponse<TaskCategoryDto>> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["tasks.read", "tasks.assigned.read"],
    );
    return this.withDatabaseError(
      "Task categories could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listTaskCategories(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<TaskCategoryDto> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["tasks.read", "tasks.assigned.read"],
    );
    return this.withDatabaseError(
      "Task category could not be loaded.",
      async () => {
        const category = await this.repository.findTaskCategory(
          productionId,
          taskCategoryId,
        );
        if (!category) {
          throw notFound("Task category was not found.");
        }
        return category;
      },
    );
  }

  async createTaskCategory(
    productionId: string,
    input: TaskCategoryCreateInput,
  ): Promise<TaskCategoryDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError(
      "Task category could not be created.",
      async () =>
        this.repository.createTaskCategory(productionId, {
          name: input.name,
          ...(input.sortOrder === undefined
            ? {}
            : { sortOrder: input.sortOrder }),
        }),
      "A task category with this name already exists.",
    );
  }

  async updateTaskCategory(
    productionId: string,
    taskCategoryId: string,
    input: TaskCategoryUpdateInput,
  ): Promise<TaskCategoryDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError(
      "Task category could not be updated.",
      async () => {
        const current = await this.repository.findTaskCategory(
          productionId,
          taskCategoryId,
        );
        if (!current) {
          throw notFound("Task category was not found.");
        }
        const updated = await this.repository.updateTaskCategory(
          productionId,
          taskCategoryId,
          {
            name: input.name ?? current.name,
            sortOrder: input.sortOrder ?? current.sortOrder,
          },
        );
        if (!updated) {
          throw notFound("Task category was not found.");
        }
        return updated;
      },
      "A task category with this name already exists.",
    );
  }

  async removeTaskCategory(
    productionId: string,
    taskCategoryId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError(
      "Task category could not be deleted.",
      async () => {
        const id = await this.repository.deleteTaskCategory(
          productionId,
          taskCategoryId,
        );
        if (!id) {
          throw notFound("Task category was not found.");
        }
        return { id };
      },
    );
  }

  async listTasks(
    productionId: string,
    input: TaskListQueryInput,
  ): Promise<PaginatedResponse<TaskDto>> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["tasks.read", "tasks.assigned.read"],
    );
    return this.withDatabaseError("Tasks could not be loaded.", async () => {
      const { rows, total } = await this.repository.listTasks(productionId, {
        page: input.page,
        pageSize: input.pageSize,
        ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.assigneeCrewMemberId
          ? { assigneeCrewMemberId: input.assigneeCrewMemberId }
          : {}),
        ...(input.dueFrom ? { dueFrom: input.dueFrom } : {}),
        ...(input.dueTo ? { dueTo: input.dueTo } : {}),
        ...(input.search ? { search: input.search } : {}),
        ...(input.sort ? { sort: input.sort } : {}),
      });
      return {
        items: rows,
        pageInfo: pageInfo(input.page, input.pageSize, total),
      };
    });
  }

  async getTask(productionId: string, taskId: string): Promise<TaskDto> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["tasks.read", "tasks.assigned.read"],
    );
    return this.withDatabaseError("Task could not be loaded.", async () => {
      const task = await this.repository.findTask(productionId, taskId);
      if (!task) {
        throw notFound("Task was not found.");
      }
      return task;
    });
  }

  async createTask(
    productionId: string,
    input: TaskCreateInput,
  ): Promise<TaskDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError("Task could not be created.", async () =>
      this.repository.createTask(productionId, {
        categoryId: input.categoryId,
        title: input.title,
        description: input.description ?? null,
        status: input.status,
        dueDate: input.dueDate ?? null,
        assigneeCrewMemberIds: input.assigneeCrewMemberIds ?? [],
        steps: input.steps ?? [],
      }),
    );
  }

  async updateTask(
    productionId: string,
    taskId: string,
    input: TaskUpdateInput,
  ): Promise<TaskDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError("Task could not be updated.", async () => {
      const current = await this.repository.findTask(productionId, taskId);
      if (!current) {
        throw notFound("Task was not found.");
      }
      const updated = await this.repository.updateTask(productionId, taskId, {
        categoryId: input.categoryId ?? current.categoryId,
        title: input.title ?? current.title,
        description:
          input.description === undefined
            ? current.description
            : input.description,
        status: input.status ?? current.status,
        dueDate: input.dueDate === undefined ? current.dueDate : input.dueDate,
        assigneeCrewMemberIds:
          input.assigneeCrewMemberIds === undefined
            ? current.assignees.map((assignee) => assignee.crewMemberId)
            : input.assigneeCrewMemberIds,
        steps:
          input.steps === undefined
            ? current.steps.map((step) => ({
                label: step.label,
                completed: step.completed,
                position: step.position,
              }))
            : input.steps,
      });
      if (!updated) {
        throw notFound("Task was not found.");
      }
      return updated;
    });
  }

  async removeTask(
    productionId: string,
    taskId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "tasks.manage",
    );
    return this.withDatabaseError("Task could not be deleted.", async () => {
      const id = await this.repository.deleteTask(productionId, taskId);
      if (!id) {
        throw notFound("Task was not found.");
      }
      return { id };
    });
  }

  async listCastingActors(
    productionId: string,
    input: CastingActorListQueryInput,
  ): Promise<PaginatedResponse<CastingActorDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.read",
    );
    return this.withDatabaseError(
      "Casting profiles could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listCastingActors(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.status ? { status: input.status } : {}),
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<CastingActorDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.read",
    );
    return this.withDatabaseError(
      "Casting profile could not be loaded.",
      async () => {
        const actor = await this.repository.findCastingActor(
          productionId,
          castingActorId,
        );
        if (!actor) {
          throw notFound("Casting profile was not found.");
        }
        return actor;
      },
    );
  }

  async createCastingActor(
    productionId: string,
    input: CastingActorCreateInput,
  ): Promise<CastingActorDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.manage",
    );
    return this.withDatabaseError(
      "Casting profile could not be created.",
      async () =>
        this.repository.createCastingActor(productionId, {
          name: input.name,
          age: input.age ?? null,
          characterRole: input.characterRole ?? null,
          languages: input.languages ?? [],
          email: input.email ?? null,
          phone: input.phone ?? null,
          instagramUrl: input.instagramUrl ?? null,
          auditionNotes: input.auditionNotes ?? null,
          status: input.status,
        }),
    );
  }

  async updateCastingActor(
    productionId: string,
    castingActorId: string,
    input: CastingActorUpdateInput,
  ): Promise<CastingActorDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.manage",
    );
    return this.withDatabaseError(
      "Casting profile could not be updated.",
      async () => {
        const current = await this.repository.findCastingActor(
          productionId,
          castingActorId,
        );
        if (!current) {
          throw notFound("Casting profile was not found.");
        }
        const updated = await this.repository.updateCastingActor(
          productionId,
          castingActorId,
          {
            name: input.name ?? current.name,
            age: input.age === undefined ? current.age : input.age,
            characterRole:
              input.characterRole === undefined
                ? current.characterRole
                : input.characterRole,
            languages: input.languages ?? current.languages,
            email: input.email === undefined ? current.email : input.email,
            phone: input.phone === undefined ? current.phone : input.phone,
            instagramUrl:
              input.instagramUrl === undefined
                ? current.instagramUrl
                : input.instagramUrl,
            auditionNotes:
              input.auditionNotes === undefined
                ? current.auditionNotes
                : input.auditionNotes,
            status: input.status ?? current.status,
          },
        );
        if (!updated) {
          throw notFound("Casting profile was not found.");
        }
        return updated;
      },
    );
  }

  async uploadCastingPhoto(
    productionId: string,
    castingActorId: string,
    file: File,
  ): Promise<CastingActorDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.manage",
    );
    return this.withDatabaseError(
      "Casting photo could not be saved.",
      async () => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        return this.repository.uploadCastingPhoto(
          productionId,
          castingActorId,
          bytes,
          file.type as "image/jpeg" | "image/png" | "image/webp",
        );
      },
    );
  }

  async removeCastingActor(
    productionId: string,
    castingActorId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "casting.manage",
    );
    return this.withDatabaseError(
      "Casting profile could not be deleted.",
      async () => {
        const id = await this.repository.deleteCastingActor(
          productionId,
          castingActorId,
        );
        if (!id) {
          throw notFound("Casting profile was not found.");
        }
        return { id };
      },
    );
  }

  async listScenes(
    productionId: string,
    input: SceneListQueryInput,
  ): Promise<PaginatedResponse<SceneDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "scenes.read",
    );
    return this.withDatabaseError("Scenes could not be loaded.", async () => {
      const { rows, total } = await this.repository.listScenes(productionId, {
        page: input.page,
        pageSize: input.pageSize,
        ...(input.search ? { search: input.search } : {}),
        ...(input.sort ? { sort: input.sort } : {}),
      });
      return {
        items: rows,
        pageInfo: pageInfo(input.page, input.pageSize, total),
      };
    });
  }

  async getScene(productionId: string, sceneId: string): Promise<SceneDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "scenes.read",
    );
    return this.withDatabaseError("Scene could not be loaded.", async () => {
      const scene = await this.repository.findScene(productionId, sceneId);
      if (!scene) {
        throw notFound("Scene was not found.");
      }
      return scene;
    });
  }

  async createScene(
    productionId: string,
    input: SceneCreateInput,
  ): Promise<SceneDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "scenes.manage",
    );
    return this.withDatabaseError(
      "Scene could not be created.",
      async () =>
        this.repository.createScene(productionId, {
          sceneNumber: input.sceneNumber,
          slugline: input.slugline,
          location: input.location ?? null,
          scriptNotes: input.scriptNotes ?? null,
          sortOrder: input.sortOrder ?? 0,
        }),
      "A scene with this scene number already exists.",
    );
  }

  async updateScene(
    productionId: string,
    sceneId: string,
    input: SceneUpdateInput,
  ): Promise<SceneDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "scenes.manage",
    );
    return this.withDatabaseError(
      "Scene could not be updated.",
      async () => {
        const current = await this.repository.findScene(productionId, sceneId);
        if (!current) {
          throw notFound("Scene was not found.");
        }
        const updated = await this.repository.updateScene(
          productionId,
          sceneId,
          {
            sceneNumber: input.sceneNumber ?? current.sceneNumber,
            slugline: input.slugline ?? current.slugline,
            location:
              input.location === undefined ? current.location : input.location,
            scriptNotes:
              input.scriptNotes === undefined
                ? current.scriptNotes
                : input.scriptNotes,
            sortOrder: input.sortOrder ?? current.sortOrder,
          },
        );
        if (!updated) {
          throw notFound("Scene was not found.");
        }
        return updated;
      },
      "A scene with this scene number already exists.",
    );
  }

  async removeScene(
    productionId: string,
    sceneId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "scenes.manage",
    );
    return this.withDatabaseError("Scene could not be deleted.", async () => {
      const id = await this.repository.deleteScene(productionId, sceneId);
      if (!id) {
        throw notFound("Scene was not found.");
      }
      return { id };
    });
  }

  async listCallSheets(
    productionId: string,
    input: CallSheetListQueryInput,
  ): Promise<PaginatedResponse<CallSheetDto>> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["schedules.read", "schedules.assigned.read"],
    );
    return this.withDatabaseError(
      "Call sheets could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listCallSheets(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.status ? { status: input.status } : {}),
            ...(input.shootingDate ? { shootingDate: input.shootingDate } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<CallSheetDto> {
    await requireProductionCapabilityAny(
      this.supabase,
      this.userId,
      productionId,
      ["schedules.read", "schedules.assigned.read"],
    );
    return this.withDatabaseError(
      "Call sheet could not be loaded.",
      async () => {
        const callSheet = await this.repository.findCallSheet(
          productionId,
          callSheetId,
        );
        if (!callSheet) {
          throw notFound("Call sheet was not found.");
        }
        return callSheet;
      },
    );
  }

  async createCallSheet(
    productionId: string,
    input: CallSheetCreateInput,
  ): Promise<CallSheetDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "schedules.manage",
    );
    return this.withDatabaseError(
      "Call sheet could not be created.",
      async () =>
        this.repository.createCallSheet(productionId, {
          status: input.status,
          dayLabel: input.dayLabel,
          shootingDate: input.shootingDate,
          crewCall: input.crewCall,
          firstShot: input.firstShot ?? null,
          estimatedWrap: input.estimatedWrap ?? null,
          basecampLocation: input.basecampLocation ?? null,
          weather: input.weather ?? null,
          sunset: input.sunset ?? null,
          nearestHospital: input.nearestHospital ?? null,
          firstAdNotes: input.firstAdNotes ?? null,
          scenes: (input.scenes ?? []).map((scene) => ({
            sceneId: scene.sceneId,
            description: scene.description ?? null,
            scheduledTime: scene.scheduledTime ?? null,
            castRequirements: scene.castRequirements ?? [],
            crewRequirements: scene.crewRequirements ?? [],
            completionStatus: scene.completionStatus ?? "NOT_STARTED",
            position: scene.position,
          })),
          crew: (input.crew ?? []).map((entry) => ({
            crewMemberId: entry.crewMemberId,
            callTime: entry.callTime,
            hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime ?? null,
            onSetTime: entry.onSetTime ?? null,
            confirmationStatus: entry.confirmationStatus ?? "PENDING",
          })),
          cast: (input.cast ?? []).map((entry) => ({
            castingActorId: entry.castingActorId,
            callTime: entry.callTime,
            hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime ?? null,
            onSetTime: entry.onSetTime ?? null,
            confirmationStatus: entry.confirmationStatus ?? "PENDING",
          })),
        }),
      "A call sheet with this day label already exists.",
    );
  }

  async updateCallSheet(
    productionId: string,
    callSheetId: string,
    input: CallSheetUpdateInput,
  ): Promise<CallSheetDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "schedules.manage",
    );
    return this.withDatabaseError(
      "Call sheet could not be updated.",
      async () => {
        const current = await this.repository.findCallSheet(
          productionId,
          callSheetId,
        );
        if (!current) {
          throw notFound("Call sheet was not found.");
        }
        const updated = await this.repository.updateCallSheet(
          productionId,
          callSheetId,
          {
            status: input.status ?? current.status,
            dayLabel: input.dayLabel ?? current.dayLabel,
            shootingDate: input.shootingDate ?? current.shootingDate,
            crewCall: input.crewCall ?? current.crewCall,
            firstShot:
              input.firstShot === undefined
                ? current.firstShot
                : input.firstShot,
            estimatedWrap:
              input.estimatedWrap === undefined
                ? current.estimatedWrap
                : input.estimatedWrap,
            basecampLocation:
              input.basecampLocation === undefined
                ? current.basecampLocation
                : input.basecampLocation,
            weather:
              input.weather === undefined ? current.weather : input.weather,
            sunset: input.sunset === undefined ? current.sunset : input.sunset,
            nearestHospital:
              input.nearestHospital === undefined
                ? current.nearestHospital
                : input.nearestHospital,
            firstAdNotes:
              input.firstAdNotes === undefined
                ? current.firstAdNotes
                : input.firstAdNotes,
            scenes:
              input.scenes === undefined
                ? current.scenes.map((scene) => ({
                    sceneId: scene.sceneId,
                    description: scene.description,
                    scheduledTime: scene.scheduledTime,
                    castRequirements: scene.castRequirements,
                    crewRequirements: scene.crewRequirements,
                    completionStatus: scene.completionStatus,
                    position: scene.position,
                  }))
                : input.scenes.map((scene) => ({
                    sceneId: scene.sceneId,
                    description: scene.description ?? null,
                    scheduledTime: scene.scheduledTime ?? null,
                    castRequirements: scene.castRequirements,
                    crewRequirements: scene.crewRequirements,
                    completionStatus: scene.completionStatus,
                    position: scene.position,
                  })),
            crew:
              input.crew === undefined
                ? current.crew.map((entry) => ({
                    crewMemberId: entry.crewMemberId,
                    callTime: entry.callTime,
                    hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime,
                    onSetTime: entry.onSetTime,
                    confirmationStatus: entry.confirmationStatus,
                  }))
                : input.crew.map((entry) => ({
                    crewMemberId: entry.crewMemberId,
                    callTime: entry.callTime,
                    hairMakeupWardrobeTime:
                      entry.hairMakeupWardrobeTime ?? null,
                    onSetTime: entry.onSetTime ?? null,
                    confirmationStatus: entry.confirmationStatus,
                  })),
            cast:
              input.cast === undefined
                ? current.cast.map((entry) => ({
                    castingActorId: entry.castingActorId,
                    callTime: entry.callTime,
                    hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime,
                    onSetTime: entry.onSetTime,
                    confirmationStatus: entry.confirmationStatus,
                  }))
                : input.cast.map((entry) => ({
                    castingActorId: entry.castingActorId,
                    callTime: entry.callTime,
                    hairMakeupWardrobeTime:
                      entry.hairMakeupWardrobeTime ?? null,
                    onSetTime: entry.onSetTime ?? null,
                    confirmationStatus: entry.confirmationStatus,
                  })),
          },
        );
        if (!updated) {
          throw notFound("Call sheet was not found.");
        }
        return updated;
      },
      "A call sheet with this day label already exists.",
    );
  }

  async duplicateCallSheet(
    productionId: string,
    callSheetId: string,
    input: CallSheetDuplicateInput,
  ): Promise<CallSheetDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "schedules.manage",
    );
    return this.withDatabaseError(
      "Call sheet could not be duplicated.",
      async () => {
        const duplicate = await this.repository.duplicateCallSheet(
          productionId,
          callSheetId,
          {
            ...(input.dayLabel === undefined
              ? {}
              : { dayLabel: input.dayLabel }),
            ...(input.shootingDate === undefined
              ? {}
              : { shootingDate: input.shootingDate }),
          },
        );
        if (!duplicate) {
          throw notFound("Call sheet was not found.");
        }
        return duplicate;
      },
      "A call sheet with the duplicate day label already exists.",
    );
  }

  async removeCallSheet(
    productionId: string,
    callSheetId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "schedules.manage",
    );
    return this.withDatabaseError(
      "Call sheet could not be deleted.",
      async () => {
        const id = await this.repository.deleteCallSheet(
          productionId,
          callSheetId,
        );
        if (!id) {
          throw notFound("Call sheet was not found.");
        }
        return { id };
      },
    );
  }

  async listShots(
    productionId: string,
    input: ShotListQueryInput,
  ): Promise<PaginatedResponse<ShotDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.read",
    );
    return this.withDatabaseError("Shots could not be loaded.", async () => {
      const { rows, total } = await this.repository.listShots(productionId, {
        page: input.page,
        pageSize: input.pageSize,
        ...(input.sceneId ? { sceneId: input.sceneId } : {}),
        ...(input.shootingStatus
          ? { shootingStatus: input.shootingStatus }
          : {}),
        ...(input.search ? { search: input.search } : {}),
        ...(input.sort ? { sort: input.sort } : {}),
      });
      return {
        items: rows,
        pageInfo: pageInfo(input.page, input.pageSize, total),
      };
    });
  }

  async getShot(productionId: string, shotId: string): Promise<ShotDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.read",
    );
    return this.withDatabaseError("Shot could not be loaded.", async () => {
      const shot = await this.repository.findShot(productionId, shotId);
      if (!shot) {
        throw notFound("Shot was not found.");
      }
      return shot;
    });
  }

  async createShot(
    productionId: string,
    input: ShotCreateInput,
  ): Promise<ShotDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError(
      "Shot could not be created.",
      async () =>
        this.repository.createShot(productionId, {
          sceneId: input.sceneId,
          shotNumber: input.shotNumber,
          description: input.description,
          framing: input.framing ?? null,
          lensRig: input.lensRig ?? null,
          productionMethod: input.productionMethod ?? "PRACTICAL",
          cameraRollCard: input.cameraRollCard ?? null,
          continuityNotes: input.continuityNotes ?? null,
        }),
      "A shot with this shot number already exists.",
    );
  }

  async updateShot(
    productionId: string,
    shotId: string,
    input: ShotUpdateInput,
  ): Promise<ShotDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError(
      "Shot could not be updated.",
      async () => {
        const current = await this.repository.findShot(productionId, shotId);
        if (!current) {
          throw notFound("Shot was not found.");
        }
        const updated = await this.repository.updateShot(productionId, shotId, {
          sceneId: input.sceneId ?? current.sceneId,
          shotNumber: input.shotNumber ?? current.shotNumber,
          description: input.description ?? current.description,
          framing:
            input.framing === undefined ? current.framing : input.framing,
          lensRig:
            input.lensRig === undefined ? current.lensRig : input.lensRig,
          productionMethod: input.productionMethod ?? current.productionMethod,
          cameraRollCard:
            input.cameraRollCard === undefined
              ? current.cameraRollCard
              : input.cameraRollCard,
          continuityNotes:
            input.continuityNotes === undefined
              ? current.continuityNotes
              : input.continuityNotes,
          shootingStatus: input.shootingStatus ?? current.shootingStatus,
          approvedBy:
            input.approvedBy === undefined
              ? current.approvedBy
              : input.approvedBy,
          approvedAt:
            input.approvedAt === undefined
              ? current.approvedAt
              : input.approvedAt,
        });
        if (!updated) {
          throw notFound("Shot was not found.");
        }
        return updated;
      },
      "A shot with this shot number already exists.",
    );
  }

  async removeShot(
    productionId: string,
    shotId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError("Shot could not be deleted.", async () => {
      const id = await this.repository.deleteShot(productionId, shotId);
      if (!id) {
        throw notFound("Shot was not found.");
      }
      return { id };
    });
  }

  async listTakes(
    productionId: string,
    input: TakeListQueryInput,
  ): Promise<PaginatedResponse<TakeDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.read",
    );
    return this.withDatabaseError("Takes could not be loaded.", async () => {
      const { rows, total } = await this.repository.listTakes(productionId, {
        page: input.page,
        pageSize: input.pageSize,
        ...(input.shotId ? { shotId: input.shotId } : {}),
        ...(input.isFinal === undefined ? {} : { isFinal: input.isFinal }),
        ...(input.sort ? { sort: input.sort } : {}),
      });
      return {
        items: rows,
        pageInfo: pageInfo(input.page, input.pageSize, total),
      };
    });
  }

  async getTake(productionId: string, takeId: string): Promise<TakeDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.read",
    );
    return this.withDatabaseError("Take could not be loaded.", async () => {
      const take = await this.repository.findTake(productionId, takeId);
      if (!take) {
        throw notFound("Take was not found.");
      }
      return take;
    });
  }

  async createTake(
    productionId: string,
    input: TakeCreateInput,
  ): Promise<TakeDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError(
      "Take could not be created.",
      async () =>
        this.repository.createTake(productionId, {
          shotId: input.shotId,
          takeNumber: input.takeNumber,
          clipFilename: input.clipFilename,
          cameraIdentifier: input.cameraIdentifier ?? null,
          recordingMetadata: input.recordingMetadata ?? null,
          takeNotes: input.takeNotes ?? null,
          ...(input.isFinal === undefined ? {} : { isFinal: input.isFinal }),
        }),
      "A take with this take number already exists for the shot.",
    );
  }

  async updateTake(
    productionId: string,
    takeId: string,
    input: TakeUpdateInput,
  ): Promise<TakeDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError(
      "Take could not be updated.",
      async () => {
        const current = await this.repository.findTake(productionId, takeId);
        if (!current) {
          throw notFound("Take was not found.");
        }
        const updated = await this.repository.updateTake(productionId, takeId, {
          shotId: input.shotId ?? current.shotId,
          takeNumber: input.takeNumber ?? current.takeNumber,
          clipFilename: input.clipFilename ?? current.clipFilename,
          cameraIdentifier:
            input.cameraIdentifier === undefined
              ? current.cameraIdentifier
              : input.cameraIdentifier,
          recordingMetadata:
            input.recordingMetadata === undefined
              ? current.recordingMetadata
              : input.recordingMetadata,
          takeNotes:
            input.takeNotes === undefined ? current.takeNotes : input.takeNotes,
          isFinal: input.isFinal ?? current.isFinal,
        });
        if (!updated) {
          throw notFound("Take was not found.");
        }
        return updated;
      },
      "A take with this take number already exists for the shot.",
    );
  }

  async removeTake(
    productionId: string,
    takeId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shooting.manage",
    );
    return this.withDatabaseError("Take could not be deleted.", async () => {
      const id = await this.repository.deleteTake(productionId, takeId);
      if (!id) {
        throw notFound("Take was not found.");
      }
      return { id };
    });
  }

  async approveShot(
    productionId: string,
    shotId: string,
    input: ShotApprovalInput,
  ): Promise<ShotDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "shots.approve",
    );
    return this.withDatabaseError(
      "Shot could not be approved.",
      async () =>
        this.repository.approveShot(productionId, {
          shotId,
          takeId: input.takeId,
        }),
      "The selected take does not belong to this shot.",
    );
  }

  async listEditEntries(
    productionId: string,
    input: EditEntryListQueryInput,
  ): Promise<PaginatedResponse<EditEntryDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.read",
    );
    return this.withDatabaseError(
      "The cut list could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listEditEntries(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.shotId ? { shotId: input.shotId } : {}),
            ...(input.status ? { status: input.status } : {}),
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<EditEntryDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.read",
    );
    return this.withDatabaseError(
      "The cut list entry could not be loaded.",
      async () => {
        const entry = await this.repository.findEditEntry(
          productionId,
          entryId,
        );
        if (!entry) {
          throw notFound("Cut list entry was not found.");
        }
        return entry;
      },
    );
  }

  async createEditEntry(
    productionId: string,
    input: EditEntryCreateInput,
  ): Promise<EditEntryDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.manage",
    );
    return this.withDatabaseError(
      "The cut list entry could not be created.",
      async () =>
        this.repository.createEditEntry(productionId, {
          shotId: input.shotId,
          takeId: input.takeId ?? null,
          status: input.status ?? "PENDING",
          notes: input.notes ?? null,
          sortOrder: input.sortOrder ?? 0,
          reel: input.reel ?? null,
          transition: input.transition ?? null,
          sourceIn: input.sourceIn ?? null,
          sourceOut: input.sourceOut ?? null,
          recordIn: input.recordIn ?? null,
          recordOut: input.recordOut ?? null,
        }),
      "This shot already has a cut list entry.",
      "The selected take does not belong to this shot.",
    );
  }

  async updateEditEntry(
    productionId: string,
    entryId: string,
    input: EditEntryUpdateInput,
  ): Promise<EditEntryDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.manage",
    );
    return this.withDatabaseError(
      "The cut list entry could not be updated.",
      async () => {
        const current = await this.repository.findEditEntry(
          productionId,
          entryId,
        );
        if (!current) {
          throw notFound("Cut list entry was not found.");
        }
        const updated = await this.repository.updateEditEntry(
          productionId,
          entryId,
          {
            shotId: input.shotId ?? current.shotId,
            takeId: input.takeId === undefined ? current.takeId : input.takeId,
            status: input.status ?? current.status,
            notes: input.notes === undefined ? current.notes : input.notes,
            sortOrder: input.sortOrder ?? current.sortOrder,
            reel: input.reel === undefined ? current.reel : input.reel,
            transition:
              input.transition === undefined
                ? current.transition
                : input.transition,
            sourceIn:
              input.sourceIn === undefined ? current.sourceIn : input.sourceIn,
            sourceOut:
              input.sourceOut === undefined
                ? current.sourceOut
                : input.sourceOut,
            recordIn:
              input.recordIn === undefined ? current.recordIn : input.recordIn,
            recordOut:
              input.recordOut === undefined
                ? current.recordOut
                : input.recordOut,
          },
        );
        if (!updated) {
          throw notFound("Cut list entry was not found.");
        }
        return updated;
      },
      "This shot already has a cut list entry.",
      "The selected take does not belong to this shot.",
    );
  }

  async removeEditEntry(
    productionId: string,
    entryId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.manage",
    );
    return this.withDatabaseError(
      "The cut list entry could not be deleted.",
      async () => {
        const id = await this.repository.deleteEditEntry(productionId, entryId);
        if (!id) {
          throw notFound("Cut list entry was not found.");
        }
        return { id };
      },
    );
  }

  /**
   * Builds a cut list summary. The full list is exported in cut order, not
   * in pages, so the summary always matches the editor's timeline.
   */
  async buildEditSummary(
    productionId: string,
    format: "csv" | "edl",
  ): Promise<{ filename: string; contentType: string; body: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "edit.read",
    );
    return this.withDatabaseError(
      "The cut list summary could not be generated.",
      async () => {
        const entries = await this.repository.listAllEditEntries(productionId);
        if (format === "csv") {
          return {
            filename: "sampada-cut-list.csv",
            contentType: "text/csv; charset=utf-8",
            body: buildEditEntryCsv(entries),
          };
        }
        return {
          filename: "sampada-cut-list.edl",
          contentType: "text/plain; charset=utf-8",
          body: buildEditEntryEdl(entries),
        };
      },
    );
  }

  // Phase 5A — finance -------------------------------------------------------

  /**
   * The budget overview: the VFX sandbox projection and the departmental
   * budgets. Both are calculated from persisted rows, never from client
   * input.
   */
  async getBudgetOverview(productionId: string): Promise<BudgetOverviewDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.read",
    );
    return this.withDatabaseError(
      "The budget could not be loaded.",
      async () => {
        const [budget, estimates, departments] = await Promise.all([
          this.repository.findProductionBudget(productionId),
          this.repository.listVfxEstimates(productionId),
          this.repository.listDepartments(productionId),
        ]);

        const vfx = buildVfxBudgetSummary(
          {
            vfxCap: Number(budget?.vfx_cap ?? 0),
            vfxContingencyPercent: Number(budget?.vfx_contingency_percent ?? 0),
          },
          estimates.map((estimate) => ({
            productionMethod: estimate.productionMethod,
            estimatedVfxCost: estimate.estimatedVfxCost,
          })),
        );

        return { productionId, vfx, departments };
      },
    );
  }

  async updateBudget(
    productionId: string,
    input: BudgetUpdateInput,
  ): Promise<BudgetOverviewDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.manage",
    );
    const current = await this.getBudgetOverview(productionId);
    return this.withDatabaseError(
      "The budget could not be updated.",
      async () => {
        const updated = await this.repository.updateProductionBudget(
          productionId,
          input.vfxCap ?? current.vfx.cap,
          input.vfxContingencyPercent ?? current.vfx.contingencyPercent,
        );
        if (!updated) {
          throw notFound("The production budget was not found.");
        }
        return this.getBudgetOverview(productionId);
      },
    );
  }

  /**
   * Stores the VFX estimate of a shot. Estimates are financial data, so this
   * uses the budget capability rather than the shooting capability.
   */
  async setShotVfxEstimate(
    productionId: string,
    shotId: string,
    input: ShotVfxEstimateInput,
  ): Promise<ShotDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.manage",
    );
    return this.withDatabaseError(
      "The VFX estimate could not be saved.",
      async () => {
        const shot = await this.repository.setShotVfxEstimate(
          productionId,
          shotId,
          input.estimatedVfxCost ?? null,
        );
        if (!shot) {
          throw notFound("The shot was not found.");
        }
        return shot;
      },
    );
  }

  async listDepartments(productionId: string): Promise<DepartmentDto[]> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.read",
    );
    return this.withDatabaseError(
      "The departments could not be loaded.",
      async () => this.repository.listDepartments(productionId),
    );
  }

  async getDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<DepartmentDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.read",
    );
    return this.withDatabaseError(
      "The department could not be loaded.",
      async () => {
        const department = await this.repository.findDepartment(
          productionId,
          departmentId,
        );
        if (!department) {
          throw notFound("The department was not found.");
        }
        return department;
      },
    );
  }

  async createDepartment(
    productionId: string,
    input: DepartmentCreateInput,
  ): Promise<DepartmentDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.manage",
    );
    return this.withDatabaseError(
      "The department could not be created.",
      async () => {
        const department = await this.repository.createDepartment(
          productionId,
          {
            name: input.name,
            code: input.code,
            allocatedAmount: input.allocatedAmount ?? 0,
          },
        );
        if (!department) {
          throw notFound("The department was not found.");
        }
        return department;
      },
      "This production already has a department with that code.",
    );
  }

  async updateDepartment(
    productionId: string,
    departmentId: string,
    input: DepartmentUpdateInput,
  ): Promise<DepartmentDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.manage",
    );
    const current = await this.repository.findDepartment(
      productionId,
      departmentId,
    );
    if (!current) {
      throw notFound("The department was not found.");
    }
    return this.withDatabaseError(
      "The department could not be updated.",
      async () => {
        const department = await this.repository.updateDepartment(
          productionId,
          departmentId,
          {
            name: input.name ?? current.name,
            code: input.code ?? current.code,
            allocatedAmount: input.allocatedAmount ?? current.allocatedAmount,
          },
        );
        if (!department) {
          throw notFound("The department was not found.");
        }
        return department;
      },
      "This production already has a department with that code.",
    );
  }

  async removeDepartment(
    productionId: string,
    departmentId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "budgets.manage",
    );
    return this.withDatabaseError(
      "The department could not be deleted.",
      async () => {
        const id = await this.repository.deleteDepartment(
          productionId,
          departmentId,
        );
        if (!id) {
          throw notFound("The department was not found.");
        }
        return { id };
      },
      "This department still has expense claims and cannot be deleted.",
    );
  }

  async listExpenseClaims(
    productionId: string,
    input: ExpenseClaimListQueryInput,
  ): Promise<PaginatedResponse<ExpenseClaimDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    return this.withDatabaseError(
      "The expense claims could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listExpenseClaims(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.departmentId ? { departmentId: input.departmentId } : {}),
            ...(input.status ? { status: input.status } : {}),
            ...(input.mine !== undefined ? { mine: input.mine } : {}),
            claimantUserId: this.userId,
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    return this.withDatabaseError(
      "The expense claim could not be loaded.",
      async () => {
        const claim = await this.repository.findExpenseClaim(
          productionId,
          expenseId,
        );
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
    );
  }

  async createExpenseClaim(
    productionId: string,
    input: ExpenseClaimCreateInput,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    return this.withDatabaseError(
      "The expense claim could not be created.",
      async () => {
        const claim = await this.repository.createExpenseClaim(productionId, {
          departmentId: input.departmentId,
          category: input.category,
          description: input.description,
          amount: input.amount,
          paymentMode: input.paymentMode,
        });
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
      undefined,
      "The selected department does not exist in this production.",
    );
  }

  async updateExpenseClaim(
    productionId: string,
    expenseId: string,
    input: ExpenseClaimUpdateInput,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    const current = await this.repository.findExpenseClaim(
      productionId,
      expenseId,
    );
    if (!current) {
      throw notFound("The expense claim was not found.");
    }
    return this.withDatabaseError(
      "The expense claim could not be updated.",
      async () => {
        const claim = await this.repository.updateExpenseClaim(
          productionId,
          expenseId,
          {
            departmentId: input.departmentId ?? current.departmentId,
            category: input.category ?? current.category,
            description: input.description ?? current.description,
            amount: input.amount ?? current.amount,
            paymentMode: input.paymentMode ?? current.paymentMode,
          },
        );
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
      "Only pending expense claims can be edited.",
      "The selected department does not exist in this production.",
    );
  }

  async reviewExpenseClaim(
    productionId: string,
    expenseId: string,
    action: "approve" | "reject",
    input: ExpenseClaimReviewInput,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.review",
    );
    return this.withDatabaseError(
      "The expense claim could not be reviewed.",
      async () => {
        const claim = await this.repository.reviewExpenseClaim(
          productionId,
          expenseId,
          action,
          input.note ?? null,
        );
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
      "Only pending expense claims can be reviewed.",
    );
  }

  async reimburseExpenseClaim(
    productionId: string,
    expenseId: string,
    input: ExpenseClaimReimbursementInput,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.review",
    );
    return this.withDatabaseError(
      "The expense claim could not be reimbursed.",
      async () => {
        const claim = await this.repository.reimburseExpenseClaim(
          productionId,
          expenseId,
          input.reference,
        );
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
      "Only approved expense claims can be reimbursed.",
    );
  }

  async uploadExpenseReceipt(
    productionId: string,
    expenseId: string,
    file: File,
  ): Promise<ExpenseClaimDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    return this.withDatabaseError(
      "The expense receipt could not be saved.",
      async () => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const claim = await this.repository.uploadExpenseReceipt(
          productionId,
          expenseId,
          bytes,
          file.name || null,
          file.type as ExpenseReceiptMimeType,
        );
        if (!claim) {
          throw notFound("The expense claim was not found.");
        }
        return claim;
      },
      "Receipts can only be attached to pending expense claims.",
    );
  }

  async removeExpenseClaim(
    productionId: string,
    expenseId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "expenses.submit",
    );
    return this.withDatabaseError(
      "The expense claim could not be deleted.",
      async () => {
        const id = await this.repository.deleteExpenseClaim(
          productionId,
          expenseId,
        );
        if (!id) {
          throw notFound("The expense claim was not found.");
        }
        return { id };
      },
      "Only pending expense claims can be deleted.",
    );
  }

  // Phase 5B — moodboard canvas ----------------------------------------------

  async listMoodboards(
    productionId: string,
    input: MoodboardListQueryInput,
  ): Promise<PaginatedResponse<MoodboardDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.read",
    );
    return this.withDatabaseError(
      "The moodboards could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listMoodboards(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  /**
   * A board with its cards. The canvas renders the board from this single
   * payload, so the client does not have to join two requests.
   */
  async getMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardDetailDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.read",
    );
    return this.withDatabaseError(
      "The moodboard could not be loaded.",
      async () => {
        const board = await this.repository.findMoodboard(
          productionId,
          moodboardId,
        );
        if (!board) {
          throw notFound("The moodboard was not found.");
        }
        const cards = await this.repository.listMoodboardCards(
          productionId,
          moodboardId,
        );
        return { ...board, cards };
      },
    );
  }

  async listMoodboardCards(
    productionId: string,
    moodboardId: string,
  ): Promise<MoodboardCardDto[]> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.read",
    );
    return this.withDatabaseError(
      "The moodboard cards could not be loaded.",
      async () => this.repository.listMoodboardCards(productionId, moodboardId),
    );
  }

  async createMoodboard(
    productionId: string,
    input: MoodboardCreateInput,
  ): Promise<MoodboardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard could not be created.",
      async () => {
        const board = await this.repository.createMoodboard(productionId, {
          title: input.title,
          description: input.description ?? null,
        });
        if (!board) {
          throw notFound("The moodboard was not found.");
        }
        return board;
      },
    );
  }

  async updateMoodboard(
    productionId: string,
    moodboardId: string,
    input: MoodboardUpdateInput,
  ): Promise<MoodboardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    const current = await this.repository.findMoodboard(
      productionId,
      moodboardId,
    );
    if (!current) {
      throw notFound("The moodboard was not found.");
    }
    return this.withDatabaseError(
      "The moodboard could not be updated.",
      async () => {
        const board = await this.repository.updateMoodboard(
          productionId,
          moodboardId,
          {
            title: input.title ?? current.title,
            description:
              input.description === undefined
                ? current.description
                : input.description,
          },
        );
        if (!board) {
          throw notFound("The moodboard was not found.");
        }
        return board;
      },
    );
  }

  async removeMoodboard(
    productionId: string,
    moodboardId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard could not be deleted.",
      async () => {
        const id = await this.repository.deleteMoodboard(
          productionId,
          moodboardId,
        );
        if (!id) {
          throw notFound("The moodboard was not found.");
        }
        return { id };
      },
    );
  }

  async createMoodboardCard(
    productionId: string,
    moodboardId: string,
    input: MoodboardCardCreateInput,
  ): Promise<MoodboardCardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard card could not be created.",
      async () => {
        const card = await this.repository.createMoodboardCard(
          productionId,
          moodboardId,
          {
            cardType: input.cardType,
            positionX: input.positionX ?? 0,
            positionY: input.positionY ?? 0,
            width: input.width ?? MOODBOARD_DEFAULT_CARD_WIDTH,
            height: input.height ?? MOODBOARD_DEFAULT_CARD_HEIGHT,
            zIndex: input.zIndex ?? 0,
            content: input.content ?? null,
            colourValue: input.colourValue ?? null,
          },
        );
        if (!card) {
          throw notFound("The moodboard card was not found.");
        }
        return card;
      },
    );
  }

  async updateMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
    input: MoodboardCardUpdateInput,
  ): Promise<MoodboardCardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    const current = await this.repository.findMoodboardCard(
      productionId,
      moodboardId,
      cardId,
    );
    if (!current) {
      throw notFound("The moodboard card was not found.");
    }
    return this.withDatabaseError(
      "The moodboard card could not be updated.",
      async () => {
        const card = await this.repository.updateMoodboardCard(
          productionId,
          moodboardId,
          cardId,
          {
            positionX: input.positionX ?? null,
            positionY: input.positionY ?? null,
            width: input.width ?? null,
            height: input.height ?? null,
            zIndex: input.zIndex ?? null,
            content: input.content === undefined ? null : input.content,
            colourValue:
              input.colourValue === undefined ? null : input.colourValue,
            expectedVersion: input.expectedVersion ?? null,
          },
        );
        if (!card) {
          throw notFound("The moodboard card was not found.");
        }
        return card;
      },
      "The moodboard card was changed by someone else. Reload the board and try again.",
    );
  }

  /**
   * Moves a card. The drag path only writes the position and the layer, so a
   * drag never rewrites the content of the card.
   */
  async moveMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
    input: MoodboardCardMoveInput,
  ): Promise<MoodboardCardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard card could not be moved.",
      async () => {
        const card = await this.repository.moveMoodboardCard(
          productionId,
          moodboardId,
          cardId,
          {
            positionX: input.positionX,
            positionY: input.positionY,
            zIndex: input.zIndex ?? null,
            expectedVersion: input.expectedVersion ?? null,
          },
        );
        if (!card) {
          throw notFound("The moodboard card was not found.");
        }
        return card;
      },
      "The moodboard card was changed by someone else. Reload the board and try again.",
    );
  }

  async removeMoodboardCard(
    productionId: string,
    moodboardId: string,
    cardId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard card could not be deleted.",
      async () => {
        const id = await this.repository.deleteMoodboardCard(
          productionId,
          moodboardId,
          cardId,
        );
        if (!id) {
          throw notFound("The moodboard card was not found.");
        }
        return { id };
      },
    );
  }

  async uploadMoodboardCardImage(
    productionId: string,
    moodboardId: string,
    cardId: string,
    file: File,
  ): Promise<MoodboardCardDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "moodboards.manage",
    );
    return this.withDatabaseError(
      "The moodboard image could not be saved.",
      async () => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const card = await this.repository.uploadMoodboardCardImage(
          productionId,
          moodboardId,
          cardId,
          bytes,
          file.name || null,
          file.type as MoodboardImageMimeType,
        );
        if (!card) {
          throw notFound("The moodboard card was not found.");
        }
        return card;
      },
      "Only image cards can carry an image.",
    );
  }

  private async withDatabaseError<T>(
    fallbackMessage: string,
    operation: () => Promise<T>,
    conflictMessage?: string,
    foreignKeyMessage?: string,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage,
        ...(conflictMessage ? { conflictMessage } : {}),
        ...(foreignKeyMessage ? { foreignKeyMessage } : {}),
      });
    }
  }

  // Phase 6A — communication ----------------------------------------------------

  async listChannels(
    productionId: string,
    input: ChannelListQueryInput,
  ): Promise<PaginatedResponse<ChannelDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The channels could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listChannels(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.search ? { search: input.search } : {}),
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getChannel(
    productionId: string,
    channelId: string,
  ): Promise<ChannelDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The channel could not be loaded.",
      async () => {
        const channel = await this.repository.findChannel(
          productionId,
          channelId,
        );
        if (!channel) {
          throw notFound("The channel was not found.");
        }
        return channel;
      },
    );
  }

  async createChannel(
    productionId: string,
    input: ChannelCreateInput,
  ): Promise<ChannelDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.manage",
    );
    return this.withDatabaseError(
      "The channel could not be created.",
      async () => {
        const channel = await this.repository.createChannel(productionId, {
          name: input.name,
          description: input.description ?? null,
          channelType: input.channelType ?? "GENERAL",
        });
        if (!channel) {
          throw notFound("The channel was not found.");
        }
        return channel;
      },
      "A channel with that name already exists in this production.",
    );
  }

  async updateChannel(
    productionId: string,
    channelId: string,
    input: ChannelUpdateInput,
  ): Promise<ChannelDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.manage",
    );
    const current = await this.repository.findChannel(productionId, channelId);
    if (!current) {
      throw notFound("The channel was not found.");
    }
    return this.withDatabaseError(
      "The channel could not be updated.",
      async () => {
        const channel = await this.repository.updateChannel(
          productionId,
          channelId,
          {
            name: input.name ?? current.name,
            description:
              input.description === undefined
                ? current.description
                : input.description,
            channelType: input.channelType ?? current.channelType,
          },
        );
        if (!channel) {
          throw notFound("The channel was not found.");
        }
        return channel;
      },
      "A channel with that name already exists in this production.",
    );
  }

  async removeChannel(
    productionId: string,
    channelId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.manage",
    );
    return this.withDatabaseError(
      "The channel could not be deleted.",
      async () => {
        const id = await this.repository.deleteChannel(productionId, channelId);
        if (!id) {
          throw notFound("The channel was not found.");
        }
        return { id };
      },
    );
  }

  async listMessages(
    productionId: string,
    channelId: string,
    input: MessageListQueryInput,
  ): Promise<PaginatedResponse<MessageDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    await this.requireChannel(productionId, channelId);
    return this.withDatabaseError(
      "The messages could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listMessages(
          productionId,
          channelId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.sort ? { sort: input.sort } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async getMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    await this.requireChannel(productionId, channelId);
    return this.withDatabaseError(
      "The message could not be loaded.",
      async () => {
        const message = await this.repository.findMessage(
          productionId,
          channelId,
          messageId,
        );
        if (!message) {
          throw notFound("The message was not found.");
        }
        return message;
      },
    );
  }

  async createMessage(
    productionId: string,
    channelId: string,
    input: MessageCreateInput,
  ): Promise<MessageDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The message could not be posted.",
      async () => {
        const message = await this.repository.createMessage(
          productionId,
          channelId,
          input.body,
        );
        if (!message) {
          throw notFound("The message was not found.");
        }
        return message;
      },
      "Only a producer can post in an announcements channel.",
    );
  }

  async replyToMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    input: MessageCreateInput,
  ): Promise<MessageDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The reply could not be posted.",
      async () => {
        const message = await this.repository.replyToMessage(
          productionId,
          channelId,
          messageId,
          input.body,
        );
        if (!message) {
          throw notFound("The message was not found.");
        }
        return message;
      },
      "Only a producer can post in an announcements channel.",
    );
  }

  async updateMessage(
    productionId: string,
    channelId: string,
    messageId: string,
    input: MessageUpdateInput,
  ): Promise<MessageDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The message could not be updated.",
      async () => {
        const message = await this.repository.updateMessage(
          productionId,
          channelId,
          messageId,
          input.body,
        );
        if (!message) {
          throw notFound("The message was not found.");
        }
        return message;
      },
      "You can only change your own messages.",
    );
  }

  async removeMessage(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The message could not be deleted.",
      async () => {
        const id = await this.repository.deleteMessage(
          productionId,
          channelId,
          messageId,
        );
        if (!id) {
          throw notFound("The message was not found.");
        }
        return { id };
      },
      "You can only change your own messages.",
    );
  }

  async listMessageReplies(
    productionId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageDto[]> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    await this.requireChannel(productionId, channelId);
    return this.withDatabaseError(
      "The replies could not be loaded.",
      async () =>
        this.repository.listMessageReplies(productionId, channelId, messageId),
    );
  }

  /**
   * A message route only makes sense inside a channel of the production. The
   * check keeps an outsider from learning whether a channel exists through the
   * message routes.
   */
  private async requireChannel(
    productionId: string,
    channelId: string,
  ): Promise<void> {
    const channel = await this.repository.findChannel(productionId, channelId);
    if (!channel) {
      throw notFound("The channel was not found.");
    }
  }

  // Phase 6B — notifications ---------------------------------------------------

  async listNotifications(
    productionId: string,
    input: NotificationListQueryInput,
  ): Promise<PaginatedResponse<NotificationDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The notifications could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listNotifications(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.kind ? { kind: input.kind } : {}),
            ...(input.unreadOnly ? { unreadOnly: true } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async countUnreadNotifications(productionId: string): Promise<number> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The unread notifications could not be counted.",
      async () => this.repository.countUnreadNotifications(productionId),
    );
  }

  async getNotification(
    productionId: string,
    notificationId: string,
  ): Promise<NotificationDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The notification could not be loaded.",
      async () => {
        const notification = await this.repository.findNotification(
          productionId,
          notificationId,
        );
        if (!notification) {
          throw notFound("The notification was not found.");
        }
        return notification;
      },
    );
  }

  async markNotificationRead(
    productionId: string,
    notificationId: string,
  ): Promise<NotificationDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The notification could not be marked as read.",
      async () => {
        const id = await this.repository.markNotificationRead(
          productionId,
          notificationId,
        );
        if (!id) {
          throw notFound("The notification was not found.");
        }
        const notification = await this.repository.findNotification(
          productionId,
          id,
        );
        if (!notification) {
          throw notFound("The notification was not found.");
        }
        return notification;
      },
      "The notification was not found.",
    );
  }

  async markAllNotificationsRead(
    productionId: string,
  ): Promise<{ updated: number }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The notifications could not be marked as read.",
      async () => ({
        updated: await this.repository.markAllNotificationsRead(productionId),
      }),
    );
  }

  /**
   * The preferences of the caller. A member without a stored row receives the
   * default preferences, so the client always sees an effective setting.
   */
  async getNotificationPreferences(
    productionId: string,
  ): Promise<NotificationPreferenceDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The notification preferences could not be loaded.",
      async () => {
        const preferences = await this.repository.findNotificationPreferences(
          productionId,
          this.userId,
        );
        return preferences ?? this.defaultNotificationPreferences(productionId);
      },
    );
  }

  async updateNotificationPreferences(
    productionId: string,
    input: NotificationPreferenceUpdateInput,
  ): Promise<NotificationPreferenceDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    const current =
      (await this.repository.findNotificationPreferences(
        productionId,
        this.userId,
      )) ?? this.defaultNotificationPreferences(productionId);
    return this.withDatabaseError(
      "The notification preferences could not be updated.",
      async () => {
        const preferences = await this.repository.upsertNotificationPreferences(
          productionId,
          {
            messageNotifications:
              input.messageNotifications ?? current.messageNotifications,
            unitAlertNotifications:
              input.unitAlertNotifications ?? current.unitAlertNotifications,
            pushNotifications:
              input.pushNotifications ?? current.pushNotifications,
            inAppNotifications:
              input.inAppNotifications ?? current.inAppNotifications,
          },
        );
        if (!preferences) {
          throw notFound("The notification preferences were not found.");
        }
        return preferences;
      },
    );
  }

  async listUnitAlerts(
    productionId: string,
    input: UnitAlertListQueryInput,
  ): Promise<PaginatedResponse<UnitAlertDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "channels.read",
    );
    return this.withDatabaseError(
      "The unit alerts could not be loaded.",
      async () => {
        const { rows, total } = await this.repository.listUnitAlerts(
          productionId,
          {
            page: input.page,
            pageSize: input.pageSize,
            ...(input.severity ? { severity: input.severity } : {}),
          },
        );
        return {
          items: rows,
          pageInfo: pageInfo(input.page, input.pageSize, total),
        };
      },
    );
  }

  async createUnitAlert(
    productionId: string,
    input: UnitAlertCreateInput,
  ): Promise<UnitAlertDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "alerts.manage",
    );
    return this.withDatabaseError(
      "The unit alert could not be sent.",
      async () => {
        const alert = await this.repository.createUnitAlert(productionId, {
          title: input.title,
          body: input.body,
          severity: input.severity ?? "INFO",
        });
        if (!alert) {
          throw notFound("The unit alert was not found.");
        }
        return alert;
      },
      "The unit alert could not be sent.",
    );
  }

  async listPushTokens(): Promise<PushTokenDto[]> {
    return this.withDatabaseError(
      "The push tokens could not be loaded.",
      async () => this.repository.listPushTokens(),
    );
  }

  async registerPushToken(input: PushTokenCreateInput): Promise<PushTokenDto> {
    return this.withDatabaseError(
      "The push token could not be registered.",
      async () => {
        const token = await this.repository.registerPushToken({
          token: input.token,
          platform: input.platform,
          deviceName: input.deviceName ?? null,
        });
        if (!token) {
          throw notFound("The push token was not found.");
        }
        return token;
      },
      "The push token could not be registered.",
    );
  }

  async deletePushToken(pushTokenId: string): Promise<{ id: string }> {
    return this.withDatabaseError(
      "The push token could not be removed.",
      async () => {
        const id = await this.repository.deletePushToken(pushTokenId);
        if (!id) {
          throw notFound("The push token was not found.");
        }
        return { id };
      },
      "The push token was not found.",
    );
  }

  /**
   * The effective preferences of a member without a stored row. The database
   * applies the same default, so a member that never changed a setting keeps
   * receiving everything.
   */
  private defaultNotificationPreferences(
    productionId: string,
  ): NotificationPreferenceDto {
    return {
      id: "",
      userId: this.userId,
      productionId,
      messageNotifications: true,
      unitAlertNotifications: true,
      pushNotifications: true,
      inAppNotifications: true,
      createdAt: "",
      updatedAt: "",
    };
  }
}
