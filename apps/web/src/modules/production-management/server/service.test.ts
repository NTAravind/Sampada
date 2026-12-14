import type {
  CallSheetDto,
  ChannelDto,
  DepartmentDto,
  EditEntryDto,
  ExpenseClaimDto,
  MessageDto,
  MoodboardCardDto,
  MoodboardDto,
  NotificationDto,
  NotificationPreferenceDto,
  PushTokenDto,
  ShotDto,
  TakeDto,
  TaskDto,
  UnitAlertDto,
} from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  ProductionManagementService,
  type ProductionManagementRepositoryContract,
} from "./service";

const authorization = vi.hoisted(() => ({
  requireProductionCapability: vi.fn(),
  requireProductionCapabilityAny: vi.fn(),
}));

vi.mock("@/modules/productions/server/authorization", () => authorization);

const productionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const taskId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const callSheetId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const crewMemberId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const categoryId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const sceneId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const shotId = "10101010-1010-4101-8101-101010101010";
const takeId = "20202020-2020-4202-8202-202020202020";
const moodboardId = "80808080-8080-4808-8808-808080808080";
const moodboardCardId = "90909090-9090-4909-8909-909090909090";
const channelId = "70707070-7070-4707-8707-707070707070";
const messageId = "60606060-6060-4606-8606-606060606060";

function channelFixture(overrides: Partial<ChannelDto> = {}): ChannelDto {
  return {
    id: channelId,
    productionId,
    name: "Production talk",
    description: "Day-to-day coordination.",
    channelType: "GENERAL",
    messageCount: 0,
    createdBy: "user-id",
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function messageFixture(overrides: Partial<MessageDto> = {}): MessageDto {
  return {
    id: messageId,
    channelId,
    productionId,
    authorId: "user-id",
    body: "Call sheet is out.",
    parentMessageId: null,
    replyCount: 0,
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    editedAt: null,
    ...overrides,
  };
}

function taskFixture(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: taskId,
    productionId,
    categoryId,
    title: "Prepare the treatment",
    description: "Draft the revised treatment.",
    status: "IN_PROGRESS",
    dueDate: "2026-12-20",
    assignees: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        crewMemberId,
        name: "Asha Rao",
        title: "Director of Photography",
        department: "CAMERA",
      },
    ],
    steps: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        label: "Draft notes",
        completed: true,
        position: 0,
        createdAt: "2026-12-11T00:00:00.000Z",
        updatedAt: "2026-12-11T00:00:00.000Z",
      },
    ],
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function callSheetFixture(overrides: Partial<CallSheetDto> = {}): CallSheetDto {
  return {
    id: callSheetId,
    productionId,
    status: "DRAFT",
    dayLabel: "Day 1",
    shootingDate: "2026-12-22",
    crewCall: "05:30:00",
    firstShot: "07:00:00",
    estimatedWrap: "19:00:00",
    basecampLocation: "Studio yard",
    weather: "Clear",
    sunset: "17:41:00",
    nearestHospital: "City Hospital",
    firstAdNotes: "Safety meeting at 05:20.",
    scenes: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        callSheetId,
        sceneId: "44444444-4444-4444-8444-444444444444",
        description: "Archive search",
        scheduledTime: "07:30:00",
        castRequirements: ["Meera Iyer"],
        crewRequirements: ["Camera A"],
        completionStatus: "NOT_STARTED",
        position: 0,
        createdAt: "2026-12-11T00:00:00.000Z",
        updatedAt: "2026-12-11T00:00:00.000Z",
      },
    ],
    crew: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        callSheetId,
        crewMemberId,
        name: "Asha Rao",
        title: "Director of Photography",
        department: "CAMERA",
        callTime: "05:15:00",
        hairMakeupWardrobeTime: null,
        onSetTime: "07:00:00",
        confirmationStatus: "CONFIRMED",
        createdAt: "2026-12-11T00:00:00.000Z",
        updatedAt: "2026-12-11T00:00:00.000Z",
      },
    ],
    cast: [],
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function shotFixture(overrides: Partial<ShotDto> = {}): ShotDto {
  return {
    id: shotId,
    productionId,
    sceneId,
    shotNumber: "01A",
    description: "Wide of the ghat at dawn.",
    framing: "Wide",
    lensRig: "24mm",
    productionMethod: "PRACTICAL",
    cameraRollCard: "A001",
    continuityNotes: null,
    shootingStatus: "YET_TO_SHOOT",
    approvedBy: null,
    approvedAt: null,
    estimatedVfxCost: null,
    createdBy: "30303030-3030-4303-8303-303030303030",
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function takeFixture(overrides: Partial<TakeDto> = {}): TakeDto {
  return {
    id: takeId,
    productionId,
    shotId,
    takeNumber: 1,
    clipFilename: "ghat_dawn_t01.mp4",
    cameraIdentifier: "Camera A",
    recordingMetadata: null,
    takeNotes: null,
    isFinal: false,
    createdBy: "30303030-3030-4303-8303-303030303030",
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function editEntryFixture(overrides: Partial<EditEntryDto> = {}): EditEntryDto {
  return {
    id: "40404040-4040-4404-8404-404040404040",
    productionId,
    shotId,
    takeId,
    status: "SELECTED",
    notes: "Hold on the reaction.",
    sortOrder: 1,
    reel: "AX",
    transition: "C",
    sourceIn: "00:00:10:00",
    sourceOut: "00:00:22:00",
    recordIn: null,
    recordOut: null,
    shotNumber: "01A",
    sceneNumber: "01",
    clipFilename: "ghat_dawn_t01.mp4",
    createdBy: "30303030-3030-4303-8303-303030303030",
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function departmentFixture(
  overrides: Partial<DepartmentDto> = {},
): DepartmentDto {
  return {
    id: "70707070-7070-4707-8707-707070707070",
    productionId,
    name: "Camera",
    code: "CAMERA",
    allocatedAmount: 0,
    spentAmount: 0,
    remainingAmount: 0,
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function expenseClaimFixture(
  overrides: Partial<ExpenseClaimDto> = {},
): ExpenseClaimDto {
  return {
    id: "60606060-6060-4606-8606-606060606060",
    productionId,
    claimantUserId: "user-id",
    claimantName: "Asha Rao",
    departmentId: "70707070-7070-4707-8707-707070707070",
    departmentName: "Camera",
    category: "Travel",
    description: "Taxi to the location",
    amount: 1500,
    paymentMode: "UPI",
    status: "PENDING",
    receiptFilename: null,
    receiptMimeType: null,
    receiptSizeBytes: null,
    receiptUrl: null,
    reviewNote: null,
    reviewedAt: null,
    reimbursementReference: null,
    reimbursedAt: null,
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function moodboardFixture(overrides: Partial<MoodboardDto> = {}): MoodboardDto {
  return {
    id: moodboardId,
    productionId,
    title: "Night palette",
    description: "The blue hour.",
    cardCount: 1,
    createdBy: "user-id",
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function moodboardCardFixture(
  overrides: Partial<MoodboardCardDto> = {},
): MoodboardCardDto {
  return {
    id: moodboardCardId,
    moodboardId,
    productionId,
    cardType: "TEXT",
    positionX: 0,
    positionY: 0,
    width: 240,
    height: 180,
    zIndex: 0,
    content: "Dawn over the ghat",
    imageFilename: null,
    imageMimeType: null,
    imageSizeBytes: null,
    imageUrl: null,
    colourValue: null,
    version: 1,
    createdBy: "user-id",
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function notificationPreferenceFixture(
  overrides: Partial<NotificationPreferenceDto> = {},
): NotificationPreferenceDto {
  return {
    id: "50505050-5050-4505-8505-505050505050",
    userId: "user-id",
    productionId,
    messageNotifications: true,
    unitAlertNotifications: true,
    pushNotifications: true,
    inAppNotifications: true,
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function notificationFixture(
  overrides: Partial<NotificationDto> = {},
): NotificationDto {
  return {
    id: "51515151-5151-4151-8151-515151515151",
    productionId,
    recipientId: "user-id",
    actorId: "other-user-id",
    kind: "MESSAGE",
    channelId,
    messageId,
    unitAlertId: null,
    title: "Message in #Production talk",
    body: "Call sheet is out.",
    readAt: null,
    pushedAt: null,
    createdAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function unitAlertFixture(overrides: Partial<UnitAlertDto> = {}): UnitAlertDto {
  return {
    id: "52525252-5252-4252-8252-525252525252",
    productionId,
    title: "Weather hold",
    body: "Shooting is delayed by two hours.",
    severity: "CRITICAL",
    createdBy: "user-id",
    createdAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function pushTokenFixture(overrides: Partial<PushTokenDto> = {}): PushTokenDto {
  return {
    id: "53535353-5353-4353-8353-535353535353",
    userId: "user-id",
    platform: "ANDROID",
    tokenSuffix: "••••abc123",
    deviceName: "Pixel 9",
    createdAt: "2026-12-14T00:00:00.000Z",
    updatedAt: "2026-12-14T00:00:00.000Z",
    lastSeenAt: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function createRepository(
  overrides: Partial<ProductionManagementRepositoryContract> = {},
): ProductionManagementRepositoryContract {
  return {
    listCrewMembers: vi.fn(async () => ({ rows: [], total: 0 })),
    findCrewMember: vi.fn(async () => null),
    findCrewMemberByProductionMemberId: vi.fn(async () => null),
    createCrewMember: vi.fn(),
    updateCrewMember: vi.fn(async () => null),
    updateCrewAvailability: vi.fn(async () => null),
    deleteCrewMember: vi.fn(async () => null),
    listTaskCategories: vi.fn(async () => ({ rows: [], total: 0 })),
    findTaskCategory: vi.fn(async () => null),
    createTaskCategory: vi.fn(),
    updateTaskCategory: vi.fn(async () => null),
    deleteTaskCategory: vi.fn(async () => null),
    listTasks: vi.fn(async () => ({ rows: [], total: 0 })),
    findTask: vi.fn(async () => null),
    createTask: vi.fn(),
    updateTask: vi.fn(async () => null),
    deleteTask: vi.fn(async () => null),
    listCastingActors: vi.fn(async () => ({ rows: [], total: 0 })),
    findCastingActor: vi.fn(async () => null),
    createCastingActor: vi.fn(),
    updateCastingActor: vi.fn(async () => null),
    uploadCastingPhoto: vi.fn(),
    deleteCastingActor: vi.fn(async () => null),
    listScenes: vi.fn(async () => ({ rows: [], total: 0 })),
    findScene: vi.fn(async () => null),
    createScene: vi.fn(),
    updateScene: vi.fn(async () => null),
    deleteScene: vi.fn(async () => null),
    listCallSheets: vi.fn(async () => ({ rows: [], total: 0 })),
    findCallSheet: vi.fn(async () => null),
    createCallSheet: vi.fn(),
    updateCallSheet: vi.fn(async () => null),
    duplicateCallSheet: vi.fn(async () => null),
    deleteCallSheet: vi.fn(async () => null),
    listShots: vi.fn(async () => ({ rows: [], total: 0 })),
    findShot: vi.fn(async () => null),
    createShot: vi.fn(),
    updateShot: vi.fn(async () => null),
    deleteShot: vi.fn(async () => null),
    listTakes: vi.fn(async () => ({ rows: [], total: 0 })),
    findTake: vi.fn(async () => null),
    createTake: vi.fn(),
    updateTake: vi.fn(async () => null),
    deleteTake: vi.fn(async () => null),
    approveShot: vi.fn(),
    listEditEntries: vi.fn(async () => ({ rows: [], total: 0 })),
    listAllEditEntries: vi.fn(async () => []),
    findEditEntry: vi.fn(async () => null),
    createEditEntry: vi.fn(),
    updateEditEntry: vi.fn(async () => null),
    deleteEditEntry: vi.fn(async () => null),
    findProductionBudget: vi.fn(async () => null),
    updateProductionBudget: vi.fn(async () => null),
    listVfxEstimates: vi.fn(async () => []),
    setShotVfxEstimate: vi.fn(async () => null),
    listDepartments: vi.fn(async () => []),
    findDepartment: vi.fn(async () => null),
    createDepartment: vi.fn(async () => null),
    updateDepartment: vi.fn(async () => null),
    deleteDepartment: vi.fn(async () => null),
    listExpenseClaims: vi.fn(async () => ({ rows: [], total: 0 })),
    findExpenseClaim: vi.fn(async () => null),
    createExpenseClaim: vi.fn(async () => null),
    updateExpenseClaim: vi.fn(async () => null),
    attachExpenseReceipt: vi.fn(async () => null),
    reviewExpenseClaim: vi.fn(async () => null),
    reimburseExpenseClaim: vi.fn(async () => null),
    deleteExpenseClaim: vi.fn(async () => null),
    uploadExpenseReceipt: vi.fn(async () => null),
    listMoodboards: vi.fn(async () => ({ rows: [], total: 0 })),
    findMoodboard: vi.fn(async () => null),
    listMoodboardCards: vi.fn(async () => []),
    findMoodboardCard: vi.fn(async () => null),
    createMoodboard: vi.fn(async () => null),
    updateMoodboard: vi.fn(async () => null),
    deleteMoodboard: vi.fn(async () => null),
    createMoodboardCard: vi.fn(async () => null),
    updateMoodboardCard: vi.fn(async () => null),
    moveMoodboardCard: vi.fn(async () => null),
    deleteMoodboardCard: vi.fn(async () => null),
    uploadMoodboardCardImage: vi.fn(async () => null),
    listChannels: vi.fn(async () => ({ rows: [], total: 0 })),
    findChannel: vi.fn(async () => null),
    createChannel: vi.fn(async () => null),
    updateChannel: vi.fn(async () => null),
    deleteChannel: vi.fn(async () => null),
    listMessages: vi.fn(async () => ({ rows: [], total: 0 })),
    listMessageReplies: vi.fn(async () => []),
    findMessage: vi.fn(async () => null),
    createMessage: vi.fn(async () => null),
    replyToMessage: vi.fn(async () => null),
    updateMessage: vi.fn(async () => null),
    deleteMessage: vi.fn(async () => null),
    listNotifications: vi.fn(async () => ({ rows: [], total: 0 })),
    countUnreadNotifications: vi.fn(async () => 0),
    findNotification: vi.fn(async () => null),
    markNotificationRead: vi.fn(async () => null),
    markAllNotificationsRead: vi.fn(async () => 0),
    findNotificationPreferences: vi.fn(async () => null),
    upsertNotificationPreferences: vi.fn(async () => null),
    listUnitAlerts: vi.fn(async () => ({ rows: [], total: 0 })),
    createUnitAlert: vi.fn(async () => null),
    listPushTokens: vi.fn(async () => []),
    registerPushToken: vi.fn(async () => null),
    deletePushToken: vi.fn(async () => null),
    ...overrides,
  } as ProductionManagementRepositoryContract;
}

describe("ProductionManagementService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authorization.requireProductionCapability.mockResolvedValue("OWNER");
    authorization.requireProductionCapabilityAny.mockResolvedValue("OWNER");
  });

  it("merges partial task updates with the persisted task", async () => {
    const current = taskFixture();
    const repository = createRepository({
      findTask: vi.fn(async () => current),
      updateTask: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateTask(productionId, taskId, {
      title: "Prepare the final treatment",
    });

    expect(repository.updateTask).toHaveBeenCalledWith(productionId, taskId, {
      categoryId: current.categoryId,
      title: "Prepare the final treatment",
      description: current.description,
      status: current.status,
      dueDate: current.dueDate,
      assigneeCrewMemberIds: [crewMemberId],
      steps: [
        {
          label: "Draft notes",
          completed: true,
          position: 0,
        },
      ],
    });
  });

  it("retains omitted call-sheet arrays during a partial update", async () => {
    const current = callSheetFixture();
    const repository = createRepository({
      findCallSheet: vi.fn(async () => current),
      updateCallSheet: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateCallSheet(productionId, callSheetId, {
      weather: "Overcast",
    });

    expect(repository.updateCallSheet).toHaveBeenCalledWith(
      productionId,
      callSheetId,
      expect.objectContaining({
        weather: "Overcast",
        scenes: [
          expect.objectContaining({
            sceneId: current.scenes[0]!.sceneId,
            position: 0,
          }),
        ],
        crew: [
          expect.objectContaining({
            crewMemberId,
            callTime: "05:15:00",
          }),
        ],
        cast: [],
      }),
    );
  });

  it("omits absent duplicate overrides instead of sending undefined", async () => {
    const repository = createRepository({
      duplicateCallSheet: vi.fn(async () => callSheetFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.duplicateCallSheet(productionId, callSheetId, {});

    expect(repository.duplicateCallSheet).toHaveBeenCalledWith(
      productionId,
      callSheetId,
      {},
    );
  });

  it("uses broad-or-assigned capabilities for task and schedule reads", async () => {
    const repository = createRepository();
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listTasks(productionId, {
      page: 1,
      pageSize: 25,
    });
    await service.listCallSheets(productionId, {
      page: 1,
      pageSize: 25,
    });

    expect(
      authorization.requireProductionCapabilityAny,
    ).toHaveBeenNthCalledWith(1, expect.anything(), "user-id", productionId, [
      "tasks.read",
      "tasks.assigned.read",
    ]);
    expect(
      authorization.requireProductionCapabilityAny,
    ).toHaveBeenNthCalledWith(2, expect.anything(), "user-id", productionId, [
      "schedules.read",
      "schedules.assigned.read",
    ]);
  });

  it("gates shooting reads, writes, and approval with distinct capabilities", async () => {
    const repository = createRepository({
      createShot: vi.fn(async () => shotFixture()),
      createTake: vi.fn(async () => takeFixture()),
      approveShot: vi.fn(async () =>
        shotFixture({ shootingStatus: "FINAL_OK" }),
      ),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listShots(productionId, { page: 1, pageSize: 25 });
    await service.createShot(productionId, {
      sceneId,
      shotNumber: "01A",
      description: "Wide of the ghat at dawn.",
    });
    await service.createTake(productionId, {
      shotId,
      takeNumber: 1,
      clipFilename: "ghat_dawn_t01.mp4",
    });
    await service.approveShot(productionId, shotId, { takeId });

    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      "shooting.read",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      "shooting.manage",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      3,
      expect.anything(),
      "user-id",
      productionId,
      "shooting.manage",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      4,
      expect.anything(),
      "user-id",
      productionId,
      "shots.approve",
    );
    // The approver is never supplied by the caller; only the take is chosen.
    expect(repository.approveShot).toHaveBeenCalledWith(productionId, {
      shotId,
      takeId,
    });
  });

  it("merges partial shot updates with the persisted shot", async () => {
    const current = shotFixture();
    const repository = createRepository({
      findShot: vi.fn(async () => current),
      updateShot: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateShot(productionId, shotId, {
      framing: "Close-up",
      continuityNotes: null,
    });

    expect(repository.updateShot).toHaveBeenCalledWith(productionId, shotId, {
      sceneId: current.sceneId,
      shotNumber: current.shotNumber,
      description: current.description,
      framing: "Close-up",
      lensRig: current.lensRig,
      productionMethod: current.productionMethod,
      cameraRollCard: current.cameraRollCard,
      continuityNotes: null,
      shootingStatus: current.shootingStatus,
      approvedBy: current.approvedBy,
      approvedAt: current.approvedAt,
    });
  });

  it("keeps omitted take fields and forwards the final-take flag", async () => {
    const current = takeFixture();
    const repository = createRepository({
      findTake: vi.fn(async () => current),
      updateTake: vi.fn(async () => current),
      createTake: vi.fn(async () => takeFixture({ isFinal: true })),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateTake(productionId, takeId, {
      takeNotes: "Clean take.",
    });
    await service.createTake(productionId, {
      shotId,
      takeNumber: 2,
      clipFilename: "ghat_dawn_t02.mp4",
      isFinal: true,
    });

    expect(repository.updateTake).toHaveBeenCalledWith(productionId, takeId, {
      shotId: current.shotId,
      takeNumber: current.takeNumber,
      clipFilename: current.clipFilename,
      cameraIdentifier: current.cameraIdentifier,
      recordingMetadata: current.recordingMetadata,
      takeNotes: "Clean take.",
      isFinal: current.isFinal,
    });
    expect(repository.createTake).toHaveBeenCalledWith(productionId, {
      shotId,
      takeNumber: 2,
      clipFilename: "ghat_dawn_t02.mp4",
      cameraIdentifier: null,
      recordingMetadata: null,
      takeNotes: null,
      isFinal: true,
    });
  });

  it("returns the deleted id for shot and take removals", async () => {
    const repository = createRepository({
      deleteShot: vi.fn(async () => shotId),
      deleteTake: vi.fn(async () => takeId),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await expect(service.removeShot(productionId, shotId)).resolves.toEqual({
      id: shotId,
    });
    await expect(service.removeTake(productionId, takeId)).resolves.toEqual({
      id: takeId,
    });
  });

  it("merges partial cut list updates with the persisted entry", async () => {
    const current = editEntryFixture();
    const repository = createRepository({
      findEditEntry: vi.fn(async () => current),
      updateEditEntry: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateEditEntry(productionId, current.id, {
      notes: "Trim the head of the shot.",
    });

    expect(repository.updateEditEntry).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        shotId: current.shotId,
        takeId: current.takeId,
        status: current.status,
        notes: "Trim the head of the shot.",
        sortOrder: current.sortOrder,
        reel: current.reel,
        transition: current.transition,
        sourceIn: current.sourceIn,
        sourceOut: current.sourceOut,
        recordIn: current.recordIn,
        recordOut: current.recordOut,
      },
    );
  });

  it("clears nullable cut list fields when the request sends null", async () => {
    const current = editEntryFixture();
    const repository = createRepository({
      findEditEntry: vi.fn(async () => current),
      updateEditEntry: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateEditEntry(productionId, current.id, {
      reel: null,
      takeId: null,
    });

    expect(repository.updateEditEntry).toHaveBeenCalledWith(
      productionId,
      current.id,
      expect.objectContaining({ reel: null, takeId: null }),
    );
  });

  it("requires the edit capabilities for cut list operations", async () => {
    const repository = createRepository({
      listEditEntries: vi.fn(async () => ({ rows: [], total: 0 })),
      createEditEntry: vi.fn(),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listEditEntries(productionId, { page: 1, pageSize: 25 });
    expect(authorization.requireProductionCapability).toHaveBeenCalledWith(
      expect.anything(),
      "user-id",
      productionId,
      "edit.read",
    );

    await service.createEditEntry(productionId, { shotId });
    expect(authorization.requireProductionCapability).toHaveBeenCalledWith(
      expect.anything(),
      "user-id",
      productionId,
      "edit.manage",
    );
  });

  it("builds the cut list summary from every entry", async () => {
    const entries = [
      editEntryFixture(),
      editEntryFixture({
        id: "50505050-5050-4505-8505-505050505050",
        shotNumber: "01B",
        status: "REJECTED",
        sortOrder: 2,
      }),
    ];
    const repository = createRepository({
      listAllEditEntries: vi.fn(async () => entries),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    const csv = await service.buildEditSummary(productionId, "csv");
    expect(csv.contentType).toContain("text/csv");
    expect(csv.body).toContain("sequence,shot_number");

    const edl = await service.buildEditSummary(productionId, "edl");
    expect(edl.contentType).toContain("text/plain");
    expect(edl.body).toContain("TITLE: SAMPADA CUT LIST");
    expect(edl.body).toContain("* FROM CLIP NAME: ghat_dawn_t01.mp4");
  });

  it("projects the VFX sandbox from the persisted estimates", async () => {
    const repository = createRepository({
      findProductionBudget: vi.fn(async () => ({
        vfx_cap: 1500000,
        vfx_contingency_percent: 10,
      })),
      listVfxEstimates: vi.fn(async () => [
        {
          shotId,
          shotNumber: "01A",
          productionMethod: "HYBRID" as const,
          estimatedVfxCost: 500000,
        },
        {
          shotId: "20202020-2020-4202-8202-202020202020",
          shotNumber: "01B",
          productionMethod: "PRACTICAL" as const,
          estimatedVfxCost: 900000,
        },
      ]),
      listDepartments: vi.fn(async () => []),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    const overview = await service.getBudgetOverview(productionId);

    expect(overview.vfx.projectedExpenditure).toBe(500000);
    expect(overview.vfx.remaining).toBe(1000000);
    expect(overview.vfx.remainingAfterContingency).toBe(850000);
    expect(overview.vfx.overCap).toBe(false);
    expect(overview.vfx.contingencyExceeded).toBe(false);
    expect(overview.vfx.estimatedShotCount).toBe(1);
  });

  it("keeps the omitted budget settings when the request is partial", async () => {
    const repository = createRepository({
      findProductionBudget: vi.fn(async () => ({
        vfx_cap: 1500000,
        vfx_contingency_percent: 10,
      })),
      listVfxEstimates: vi.fn(async () => []),
      listDepartments: vi.fn(async () => []),
      updateProductionBudget: vi.fn(async () => ({
        vfx_cap: 2000000,
        vfx_contingency_percent: 10,
      })),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateBudget(productionId, { vfxCap: 2000000 });

    expect(repository.updateProductionBudget).toHaveBeenCalledWith(
      productionId,
      2000000,
      10,
    );
  });

  it("gates the budget, estimate, and department operations", async () => {
    const repository = createRepository({
      findProductionBudget: vi.fn(async () => ({
        vfx_cap: 1500000,
        vfx_contingency_percent: 10,
      })),
      listVfxEstimates: vi.fn(async () => []),
      listDepartments: vi.fn(async () => []),
      setShotVfxEstimate: vi.fn(async () => shotFixture()),
      createDepartment: vi.fn(async () => departmentFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.getBudgetOverview(productionId);
    await service.setShotVfxEstimate(productionId, shotId, {
      estimatedVfxCost: 120000,
    });
    await service.createDepartment(productionId, {
      name: "VFX",
      code: "VFX",
    });

    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      "budgets.read",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      "budgets.manage",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      3,
      expect.anything(),
      "user-id",
      productionId,
      "budgets.manage",
    );
    expect(repository.setShotVfxEstimate).toHaveBeenCalledWith(
      productionId,
      shotId,
      120000,
    );
    expect(repository.createDepartment).toHaveBeenCalledWith(productionId, {
      name: "VFX",
      code: "VFX",
      allocatedAmount: 0,
    });
  });

  it("merges partial expense updates with the persisted claim", async () => {
    const current = expenseClaimFixture();
    const repository = createRepository({
      findExpenseClaim: vi.fn(async () => current),
      updateExpenseClaim: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateExpenseClaim(productionId, current.id, {
      amount: 1750,
    });

    expect(repository.updateExpenseClaim).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        departmentId: current.departmentId,
        category: current.category,
        description: current.description,
        amount: 1750,
        paymentMode: current.paymentMode,
      },
    );
  });

  it("requires the expense capabilities for the claim lifecycle", async () => {
    const current = expenseClaimFixture();
    const repository = createRepository({
      listExpenseClaims: vi.fn(async () => ({ rows: [current], total: 1 })),
      createExpenseClaim: vi.fn(async () => current),
      reviewExpenseClaim: vi.fn(async () =>
        expenseClaimFixture({ status: "APPROVED" }),
      ),
      reimburseExpenseClaim: vi.fn(async () =>
        expenseClaimFixture({ status: "REIMBURSED" }),
      ),
      deleteExpenseClaim: vi.fn(async () => current.id),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listExpenseClaims(productionId, { page: 1, pageSize: 25 });
    await service.createExpenseClaim(productionId, {
      departmentId: current.departmentId,
      category: "Travel",
      description: "Taxi to the location",
      amount: 1500,
      paymentMode: "UPI",
    });
    await service.reviewExpenseClaim(productionId, current.id, "approve", {
      note: "Approved.",
    });
    await service.reimburseExpenseClaim(productionId, current.id, {
      reference: "NEFT-2026-0001",
    });
    await service.removeExpenseClaim(productionId, current.id);

    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      "expenses.submit",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      "expenses.submit",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      3,
      expect.anything(),
      "user-id",
      productionId,
      "expenses.review",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      4,
      expect.anything(),
      "user-id",
      productionId,
      "expenses.review",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      5,
      expect.anything(),
      "user-id",
      productionId,
      "expenses.submit",
    );
    expect(repository.reviewExpenseClaim).toHaveBeenCalledWith(
      productionId,
      current.id,
      "approve",
      "Approved.",
    );
    expect(repository.reimburseExpenseClaim).toHaveBeenCalledWith(
      productionId,
      current.id,
      "NEFT-2026-0001",
    );
  });

  it("gates the moodboard reads on moodboards.read", async () => {
    const repository = createRepository();
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listMoodboards(productionId, { page: 1, pageSize: 25 });

    expect(authorization.requireProductionCapability).toHaveBeenCalledWith(
      expect.anything(),
      "user-id",
      productionId,
      "moodboards.read",
    );
    expect(repository.listMoodboards).toHaveBeenCalledWith(productionId, {
      page: 1,
      pageSize: 25,
    });
  });

  it("gates the moodboard writes on moodboards.manage", async () => {
    const board = moodboardFixture();
    const repository = createRepository({
      findMoodboard: vi.fn(async () => board),
      createMoodboard: vi.fn(async () => board),
      updateMoodboard: vi.fn(async () => board),
      deleteMoodboard: vi.fn(async () => board.id),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.createMoodboard(productionId, {
      title: "Night palette",
      description: null,
    });
    await service.updateMoodboard(productionId, board.id, {
      title: "Night palette v2",
    });
    await service.removeMoodboard(productionId, board.id);

    expect(authorization.requireProductionCapability).toHaveBeenCalledTimes(3);
    for (const call of authorization.requireProductionCapability.mock.calls) {
      expect(call[3]).toBe("moodboards.manage");
    }
  });

  it("merges a partial moodboard update with the persisted board", async () => {
    const current = moodboardFixture();
    const repository = createRepository({
      findMoodboard: vi.fn(async () => current),
      updateMoodboard: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateMoodboard(productionId, current.id, {
      title: "Night palette v2",
    });

    expect(repository.updateMoodboard).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        title: "Night palette v2",
        description: current.description,
      },
    );
  });

  it("clears the description when an update carries an explicit null", async () => {
    const current = moodboardFixture();
    const repository = createRepository({
      findMoodboard: vi.fn(async () => current),
      updateMoodboard: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateMoodboard(productionId, current.id, {
      description: null,
    });

    expect(repository.updateMoodboard).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        title: current.title,
        description: null,
      },
    );
  });

  it("applies the moodboard card defaults when they are omitted", async () => {
    const card = moodboardCardFixture();
    const repository = createRepository({
      createMoodboardCard: vi.fn(async () => card),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.createMoodboardCard(productionId, moodboardId, {
      cardType: "TEXT",
      content: "Dawn over the ghat",
    });

    expect(repository.createMoodboardCard).toHaveBeenCalledWith(
      productionId,
      moodboardId,
      {
        cardType: "TEXT",
        positionX: 0,
        positionY: 0,
        width: 240,
        height: 180,
        zIndex: 0,
        content: "Dawn over the ghat",
        colourValue: null,
      },
    );
  });

  it("passes the expected version through the moodboard card update", async () => {
    const card = moodboardCardFixture();
    const repository = createRepository({
      findMoodboardCard: vi.fn(async () => card),
      updateMoodboardCard: vi.fn(async () => card),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateMoodboardCard(productionId, moodboardId, card.id, {
      content: "Edited",
      expectedVersion: card.version,
    });

    expect(repository.updateMoodboardCard).toHaveBeenCalledWith(
      productionId,
      moodboardId,
      card.id,
      {
        positionX: null,
        positionY: null,
        width: null,
        height: null,
        zIndex: null,
        content: "Edited",
        colourValue: null,
        expectedVersion: card.version,
      },
    );
  });

  it("sends the drag through the move path", async () => {
    const card = moodboardCardFixture();
    const repository = createRepository({
      moveMoodboardCard: vi.fn(async () => card),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.moveMoodboardCard(productionId, moodboardId, card.id, {
      positionX: 104,
      positionY: 200,
      expectedVersion: card.version,
    });

    expect(repository.moveMoodboardCard).toHaveBeenCalledWith(
      productionId,
      moodboardId,
      card.id,
      {
        positionX: 104,
        positionY: 200,
        zIndex: null,
        expectedVersion: card.version,
      },
    );
    expect(repository.updateMoodboardCard).not.toHaveBeenCalled();
  });

  it("gates the channel reads on channels.read and the writes on channels.manage", async () => {
    const repository = createRepository({
      createChannel: vi.fn(async () => channelFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listChannels(productionId, { page: 1, pageSize: 25 });
    expect(authorization.requireProductionCapability).toHaveBeenCalledWith(
      expect.anything(),
      "user-id",
      productionId,
      "channels.read",
    );

    await service.createChannel(productionId, { name: "Production talk" });
    expect(authorization.requireProductionCapability).toHaveBeenCalledWith(
      expect.anything(),
      "user-id",
      productionId,
      "channels.manage",
    );
  });

  it("defaults a new channel to a general channel", async () => {
    const repository = createRepository({
      createChannel: vi.fn(async () => channelFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.createChannel(productionId, { name: "Production talk" });

    expect(repository.createChannel).toHaveBeenCalledWith(productionId, {
      name: "Production talk",
      description: null,
      channelType: "GENERAL",
    });
  });

  it("merges a partial channel update with the persisted channel", async () => {
    const current = channelFixture();
    const repository = createRepository({
      findChannel: vi.fn(async () => current),
      updateChannel: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateChannel(productionId, current.id, {
      channelType: "ANNOUNCEMENTS",
    });

    expect(repository.updateChannel).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        name: current.name,
        description: current.description,
        channelType: "ANNOUNCEMENTS",
      },
    );
  });

  it("clears the channel description when the update carries an explicit null", async () => {
    const current = channelFixture();
    const repository = createRepository({
      findChannel: vi.fn(async () => current),
      updateChannel: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateChannel(productionId, current.id, {
      description: null,
    });

    expect(repository.updateChannel).toHaveBeenCalledWith(
      productionId,
      current.id,
      {
        name: current.name,
        description: null,
        channelType: current.channelType,
      },
    );
  });

  it("requires the channel of a message route to exist", async () => {
    const repository = createRepository({
      findChannel: vi.fn(async () => null),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await expect(
      service.listMessages(productionId, channelId, { page: 1, pageSize: 25 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    expect(repository.listMessages).not.toHaveBeenCalled();
  });

  it("returns the deleted id for a channel and a message", async () => {
    const repository = createRepository({
      deleteChannel: vi.fn(async () => channelId),
      deleteMessage: vi.fn(async () => messageId),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await expect(
      service.removeChannel(productionId, channelId),
    ).resolves.toEqual({ id: channelId });
    await expect(
      service.removeMessage(productionId, channelId, messageId),
    ).resolves.toEqual({ id: messageId });
  });

  it("forwards a reply to the thread of its parent", async () => {
    const repository = createRepository({
      replyToMessage: vi.fn(async () => messageFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.replyToMessage(productionId, channelId, messageId, {
      body: "Location 4.",
    });

    expect(repository.replyToMessage).toHaveBeenCalledWith(
      productionId,
      channelId,
      messageId,
      "Location 4.",
    );
  });

  it("gates the notification reads on channels.read", async () => {
    const repository = createRepository({
      listNotifications: vi.fn(async () => ({
        rows: [notificationFixture()],
        total: 1,
      })),
      countUnreadNotifications: vi.fn(async () => 3),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    const notifications = await service.listNotifications(productionId, {
      page: 1,
      pageSize: 25,
    });
    const unread = await service.countUnreadNotifications(productionId);

    expect(notifications.items).toHaveLength(1);
    expect(unread).toBe(3);
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      "channels.read",
    );
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      "channels.read",
    );
  });

  it("gates the unit alerts on channels.read and the broadcast on alerts.manage", async () => {
    const repository = createRepository({
      listUnitAlerts: vi.fn(async () => ({
        rows: [unitAlertFixture()],
        total: 1,
      })),
      createUnitAlert: vi.fn(async () => unitAlertFixture()),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.listUnitAlerts(productionId, { page: 1, pageSize: 25 });
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      "channels.read",
    );

    await service.createUnitAlert(productionId, {
      title: "Weather hold",
      body: "Shooting is delayed by two hours.",
      severity: "CRITICAL",
    });
    expect(authorization.requireProductionCapability).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      "alerts.manage",
    );
  });

  it("returns the default preferences for a member without a stored row", async () => {
    const repository = createRepository({
      findNotificationPreferences: vi.fn(async () => null),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    const preferences = await service.getNotificationPreferences(productionId);

    expect(preferences).toMatchObject({
      userId: "user-id",
      productionId,
      messageNotifications: true,
      unitAlertNotifications: true,
      pushNotifications: true,
      inAppNotifications: true,
    });
  });

  it("merges a partial preference update with the stored preferences", async () => {
    const current = notificationPreferenceFixture({
      messageNotifications: true,
      unitAlertNotifications: false,
      pushNotifications: true,
      inAppNotifications: false,
    });
    const repository = createRepository({
      findNotificationPreferences: vi.fn(async () => current),
      upsertNotificationPreferences: vi.fn(async () => current),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.updateNotificationPreferences(productionId, {
      pushNotifications: false,
    });

    expect(repository.upsertNotificationPreferences).toHaveBeenCalledWith(
      productionId,
      {
        messageNotifications: true,
        unitAlertNotifications: false,
        pushNotifications: false,
        inAppNotifications: false,
      },
    );
  });

  it("registers a push token for the caller and returns the deleted id", async () => {
    const token = pushTokenFixture();
    const repository = createRepository({
      registerPushToken: vi.fn(async () => token),
      deletePushToken: vi.fn(async () => token.id),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await service.registerPushToken({
      token: "ExponentPushToken[test]",
      platform: "ANDROID",
      deviceName: "Pixel 9",
    });
    await expect(service.deletePushToken(token.id)).resolves.toEqual({
      id: token.id,
    });

    expect(repository.registerPushToken).toHaveBeenCalledWith({
      token: "ExponentPushToken[test]",
      platform: "ANDROID",
      deviceName: "Pixel 9",
    });
  });

  it("reports a missing push token instead of pretending the removal worked", async () => {
    const repository = createRepository({
      deletePushToken: vi.fn(async () => null),
    });
    const service = new ProductionManagementService(
      {} as SupabaseClient<Database>,
      "user-id",
      repository,
    );

    await expect(
      service.deletePushToken("53535353-5353-4353-8353-535353535353"),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
