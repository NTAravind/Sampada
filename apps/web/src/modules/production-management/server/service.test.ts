import type {
  CallSheetDto,
  TaskDto,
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

function callSheetFixture(
  overrides: Partial<CallSheetDto> = {},
): CallSheetDto {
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

    expect(authorization.requireProductionCapabilityAny).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      "user-id",
      productionId,
      ["tasks.read", "tasks.assigned.read"],
    );
    expect(authorization.requireProductionCapabilityAny).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      "user-id",
      productionId,
      ["schedules.read", "schedules.assigned.read"],
    );
  });
});
