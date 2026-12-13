import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as listCastingActors,
  POST as createCastingActor,
} from "@/app/api/v1/productions/[productionId]/casting/route";
import {
  DELETE as deleteCastingActor,
  GET as getCastingActor,
  PATCH as updateCastingActor,
} from "@/app/api/v1/productions/[productionId]/casting/[castingActorId]/route";
import { POST as uploadCastingPhoto } from "@/app/api/v1/productions/[productionId]/casting/[castingActorId]/photo/route";
import {
  GET as listCallSheets,
  POST as createCallSheet,
} from "@/app/api/v1/productions/[productionId]/call-sheets/route";
import {
  DELETE as deleteCallSheet,
  GET as getCallSheet,
  PATCH as updateCallSheet,
} from "@/app/api/v1/productions/[productionId]/call-sheets/[callSheetId]/route";
import { POST as duplicateCallSheet } from "@/app/api/v1/productions/[productionId]/call-sheets/[callSheetId]/duplicate/route";
import {
  GET as listCrewMembers,
  POST as createCrewMember,
} from "@/app/api/v1/productions/[productionId]/crew/route";
import {
  DELETE as deleteCrewMember,
  GET as getCrewMember,
  PATCH as updateCrewMember,
} from "@/app/api/v1/productions/[productionId]/crew/[crewMemberId]/route";
import { GET as getMyCrewMember } from "@/app/api/v1/productions/[productionId]/crew/me/route";
import { PATCH as updateCrewAvailability } from "@/app/api/v1/productions/[productionId]/crew/[crewMemberId]/availability/route";
import { GET as listMembers } from "@/app/api/v1/productions/[productionId]/members/route";
import { POST as createInvitation } from "@/app/api/v1/productions/[productionId]/invitations/route";
import {
  GET as listScenes,
  POST as createScene,
} from "@/app/api/v1/productions/[productionId]/scenes/route";
import {
  DELETE as deleteScene,
  GET as getScene,
  PATCH as updateScene,
} from "@/app/api/v1/productions/[productionId]/scenes/[sceneId]/route";
import {
  GET as listTaskCategories,
  POST as createTaskCategory,
} from "@/app/api/v1/productions/[productionId]/task-categories/route";
import {
  DELETE as deleteTaskCategory,
  GET as getTaskCategory,
  PATCH as updateTaskCategory,
} from "@/app/api/v1/productions/[productionId]/task-categories/[taskCategoryId]/route";
import {
  GET as listTasks,
  POST as createTask,
} from "@/app/api/v1/productions/[productionId]/tasks/route";
import {
  DELETE as deleteTask,
  GET as getTask,
  PATCH as updateTask,
} from "@/app/api/v1/productions/[productionId]/tasks/[taskId]/route";
import { POST as acceptInvitation } from "@/app/api/v1/invitations/accept/route";
import {
  GET as listProductions,
  POST as createProduction,
} from "@/app/api/v1/productions/route";

interface TestUser {
  email: string;
  password: string;
  token: string;
  userId: string;
}

interface TestContext {
  owner: TestUser;
  crew: TestUser;
  firstAssistant: TestUser;
  outsider: TestUser;
  ownerApi: SampadaClient;
  crewApi: SampadaClient;
  firstAssistantApi: SampadaClient;
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  crewMemberId: string;
  crewProductionMemberId: string;
  categoryId: string;
  defaultCategoryId: string;
  taskId: string;
  actorId: string;
  sceneId: string;
  callSheetId: string;
  unassignedCallSheetId: string;
  outsiderCategoryId: string;
  outsiderSceneId: string;
}

const API_BASE_URL = "http://localhost/api/v1";

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required for the local API integration suite.`);
  }
  return value;
}

async function createTestUser(label: string): Promise<TestUser> {
  const supabase = createClient(
    requiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    },
  );
  const unique = crypto.randomUUID();
  const email = `${label}-${unique}@example.com`;
  const password = "Phase2Pass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 2 ${label}` } },
  });

  if (error) {
    throw error;
  }
  if (!data.user) {
    throw new Error(`Supabase did not create the ${label} test user.`);
  }

  let session = data.session;
  if (!session) {
    const signIn = await supabase.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      throw signIn.error;
    }
    session = signIn.data.session;
  }
  if (!session) {
    throw new Error(`Supabase did not create a session for the ${label} user.`);
  }

  return {
    email,
    password,
    token: session.access_token,
    userId: data.user.id,
  };
}

function createApiClient(user: TestUser): SampadaClient {
  return createSampadaClient({
    baseUrl: API_BASE_URL,
    getAccessToken: async () => user.token,
    fetch: routeFetch,
  });
}

function requireSegment(segments: string[], index: number): string {
  const segment = segments[index];
  if (!segment) {
    throw new Error(`Missing route segment at index ${index}.`);
  }
  return segment;
}

const routeFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const segments = url.pathname
    .replace(/^\/api\/v1\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  const method = request.method.toUpperCase();

  if (segments.length === 1 && segments[0] === "productions") {
    if (method === "GET") {
      return listProductions(request);
    }
    if (method === "POST") {
      return createProduction(request);
    }
  }

  if (
    segments.length === 2 &&
    segments[0] === "invitations" &&
    segments[1] === "accept" &&
    method === "POST"
  ) {
    return acceptInvitation(request);
  }

  if (segments.length >= 3 && segments[0] === "productions") {
    const productionId = requireSegment(segments, 1);
    const resource = segments[2];

    if (resource === "members" && segments.length === 3 && method === "GET") {
      return listMembers(request, {
        params: Promise.resolve({ productionId }),
      });
    }

    if (
      resource === "invitations" &&
      segments.length === 3 &&
      method === "POST"
    ) {
      return createInvitation(request, {
        params: Promise.resolve({ productionId }),
      });
    }

    if (resource === "crew") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listCrewMembers(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createCrewMember(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4 && segments[3] === "me" && method === "GET") {
        return getMyCrewMember(request, {
          params: Promise.resolve({ productionId }),
        });
      }

      if (segments.length === 4) {
        const crewMemberId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, crewMemberId }),
        };
        if (method === "GET") {
          return getCrewMember(request, context);
        }
        if (method === "PATCH") {
          return updateCrewMember(request, context);
        }
        if (method === "DELETE") {
          return deleteCrewMember(request, context);
        }
      }

      if (
        segments.length === 5 &&
        segments[4] === "availability" &&
        method === "PATCH"
      ) {
        const crewMemberId = requireSegment(segments, 3);
        return updateCrewAvailability(request, {
          params: Promise.resolve({ productionId, crewMemberId }),
        });
      }
    }

    if (resource === "task-categories") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listTaskCategories(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createTaskCategory(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const taskCategoryId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, taskCategoryId }),
        };
        if (method === "GET") {
          return getTaskCategory(request, context);
        }
        if (method === "PATCH") {
          return updateTaskCategory(request, context);
        }
        if (method === "DELETE") {
          return deleteTaskCategory(request, context);
        }
      }
    }

    if (resource === "tasks") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listTasks(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createTask(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const taskId = requireSegment(segments, 3);
        const context = { params: Promise.resolve({ productionId, taskId }) };
        if (method === "GET") {
          return getTask(request, context);
        }
        if (method === "PATCH") {
          return updateTask(request, context);
        }
        if (method === "DELETE") {
          return deleteTask(request, context);
        }
      }
    }

    if (resource === "casting") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listCastingActors(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createCastingActor(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const castingActorId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, castingActorId }),
        };
        if (method === "GET") {
          return getCastingActor(request, context);
        }
        if (method === "PATCH") {
          return updateCastingActor(request, context);
        }
        if (method === "DELETE") {
          return deleteCastingActor(request, context);
        }
      }

      if (
        segments.length === 5 &&
        segments[4] === "photo" &&
        method === "POST"
      ) {
        const castingActorId = requireSegment(segments, 3);
        return uploadCastingPhoto(request, {
          params: Promise.resolve({ productionId, castingActorId }),
        });
      }
    }

    if (resource === "scenes") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listScenes(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createScene(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const sceneId = requireSegment(segments, 3);
        const context = { params: Promise.resolve({ productionId, sceneId }) };
        if (method === "GET") {
          return getScene(request, context);
        }
        if (method === "PATCH") {
          return updateScene(request, context);
        }
        if (method === "DELETE") {
          return deleteScene(request, context);
        }
      }
    }

    if (resource === "call-sheets") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listCallSheets(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createCallSheet(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const callSheetId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, callSheetId }),
        };
        if (method === "GET") {
          return getCallSheet(request, context);
        }
        if (method === "PATCH") {
          return updateCallSheet(request, context);
        }
        if (method === "DELETE") {
          return deleteCallSheet(request, context);
        }
      }

      if (
        segments.length === 5 &&
        segments[4] === "duplicate" &&
        method === "POST"
      ) {
        const callSheetId = requireSegment(segments, 3);
        return duplicateCallSheet(request, {
          params: Promise.resolve({ productionId, callSheetId }),
        });
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 2 production-management API integration", () => {
  let context: TestContext;

  beforeAll(async () => {
    const [owner, crew, firstAssistant, outsider] = await Promise.all([
      createTestUser("phase2-owner"),
      createTestUser("phase2-crew"),
      createTestUser("phase2-first-assistant"),
      createTestUser("phase2-outsider"),
    ]);
    const ownerApi = createApiClient(owner);
    const crewApi = createApiClient(crew);
    const firstAssistantApi = createApiClient(firstAssistant);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 2 Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 2 API verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 2 Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 2 isolation checks.",
    });

    const crewInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: crew.email, role: "CREW_MEMBER" },
    );
    await crewApi.invitations.accept({ token: crewInvitation.token });

    const firstAssistantInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: firstAssistant.email, role: "FIRST_ASSISTANT_DIRECTOR" },
    );
    await firstAssistantApi.invitations.accept({
      token: firstAssistantInvitation.token,
    });

    const members = await ownerApi.members.list(ownerProduction.id, {
      pageSize: 100,
    });
    const crewMembership = members.items.find(
      (member) => member.userId === crew.userId,
    );
    if (!crewMembership) {
      throw new Error("The crew test membership was not created.");
    }

    const crewMember = await ownerApi.crew.create(ownerProduction.id, {
      name: "Asha Rao",
      title: "Director of Photography",
      department: "CAMERA",
      email: "asha.phase2@example.com",
      phone: "+91 90000 00001",
      dayRate: 2500,
      projectRate: 50000,
      availability: "AVAILABLE",
      productionMemberId: crewMembership.id,
      notes: "Primary camera crew.",
    });

    const categories = await ownerApi.taskCategories.list(ownerProduction.id, {
      pageSize: 100,
    });
    const defaultCategory = categories.items.find(
      (category) => category.name === "Script & Development",
    );
    if (!defaultCategory) {
      throw new Error("The default task category was not seeded.");
    }
    const customCategory = await ownerApi.taskCategories.create(
      ownerProduction.id,
      { name: "Festival Outreach", sortOrder: 60 },
    );

    const scene = await ownerApi.scenes.create(ownerProduction.id, {
      sceneNumber: "12A",
      slugline: "INT. ARCHIVE - NIGHT",
      location: "Municipal archive",
      scriptNotes: "Practical rain effects.",
      sortOrder: 120,
    });
    const actor = await ownerApi.casting.create(ownerProduction.id, {
      name: "Meera Iyer",
      age: 29,
      characterRole: "The Investigator",
      languages: ["English", "Tamil"],
      email: "meera.phase2@example.com",
      status: "AVAILABLE",
    });
    const task = await ownerApi.tasks.create(ownerProduction.id, {
      categoryId: defaultCategory.id,
      title: "Lock the opening scene treatment",
      description: "Prepare and circulate the revised treatment.",
      dueDate: "2026-12-20",
      status: "IN_PROGRESS",
      assigneeCrewMemberIds: [crewMember.id],
      steps: [
        { label: "Draft notes", completed: true, position: 0 },
        { label: "Director review", completed: false, position: 1 },
      ],
    });
    const assignedCallSheet = await firstAssistantApi.callSheets.create(
      ownerProduction.id,
      {
        status: "PUBLISHED",
        dayLabel: "Day 12",
        shootingDate: "2026-12-22",
        crewCall: "05:30",
        firstShot: "07:00",
        estimatedWrap: "19:00",
        basecampLocation: "Plot 4 studio yard",
        weather: "Clear",
        sunset: "17:41",
        nearestHospital: "City Hospital",
        firstAdNotes: "Safety meeting at 05:20.",
        scenes: [
          {
            sceneId: scene.id,
            description: "Archive search and discovery",
            scheduledTime: "07:30",
            castRequirements: ["Meera Iyer"],
            crewRequirements: ["Camera A"],
            completionStatus: "NOT_STARTED",
            position: 0,
          },
        ],
        crew: [
          {
            crewMemberId: crewMember.id,
            callTime: "05:15",
            hairMakeupWardrobeTime: null,
            onSetTime: "07:00",
            confirmationStatus: "CONFIRMED",
          },
        ],
        cast: [
          {
            castingActorId: actor.id,
            callTime: "06:30",
            hairMakeupWardrobeTime: "05:45",
            onSetTime: "07:15",
            confirmationStatus: "PENDING",
          },
        ],
      },
    );
    const unassignedCallSheet = await firstAssistantApi.callSheets.create(
      ownerProduction.id,
      {
        dayLabel: "Day 13",
        shootingDate: "2026-12-23",
        crewCall: "06:00",
      },
    );

    const outsiderCategories = await outsiderApi.taskCategories.list(
      outsiderProduction.id,
      { pageSize: 100 },
    );
    const outsiderCategory = outsiderCategories.items[0];
    if (!outsiderCategory) {
      throw new Error("The outsider production has no task category.");
    }
    const outsiderScene = await outsiderApi.scenes.create(
      outsiderProduction.id,
      {
        sceneNumber: "B1",
        slugline: "EXT. WAREHOUSE - DAY",
        location: "Other production warehouse",
        sortOrder: 10,
      },
    );

    context = {
      owner,
      crew,
      firstAssistant,
      outsider,
      ownerApi,
      crewApi,
      firstAssistantApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      crewMemberId: crewMember.id,
      crewProductionMemberId: crewMembership.id,
      categoryId: customCategory.id,
      defaultCategoryId: defaultCategory.id,
      taskId: task.id,
      actorId: actor.id,
      sceneId: scene.id,
      callSheetId: assignedCallSheet.id,
      unassignedCallSheetId: unassignedCallSheet.id,
      outsiderCategoryId: outsiderCategory.id,
      outsiderSceneId: outsiderScene.id,
    };
  });

  afterAll(async () => {
    if (!context) {
      return;
    }
    await context.ownerApi.productions
      .remove(context.ownerProductionId)
      .catch(() => undefined);
    await context.outsiderApi.productions
      .remove(context.outsiderProductionId)
      .catch(() => undefined);
  });

  it("enforces authentication and production isolation", async () => {
    await expect(
      context.anonymousApi.tasks.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.tasks.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.crew.get(
        context.ownerProductionId,
        context.crewMemberId,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("manages crew records and exposes only the caller's self profile", async () => {
    const page = await context.ownerApi.crew.list(context.ownerProductionId, {
      page: 1,
      pageSize: 1,
    });
    expect(page.items).toHaveLength(1);
    expect(page.pageInfo.total).toBe(1);

    const updated = await context.ownerApi.crew.update(
      context.ownerProductionId,
      context.crewMemberId,
      { title: "Lead Director of Photography" },
    );
    expect(updated.title).toBe("Lead Director of Photography");
    expect(updated.email).toBe("asha.phase2@example.com");
    expect(updated.dayRate).toBe(2500);
    expect(updated.projectRate).toBe(50000);

    const self = await context.crewApi.crew.me(context.ownerProductionId);
    expect(self.id).toBe(context.crewMemberId);
    expect(self.productionMemberId).toBe(context.crewProductionMemberId);

    await expect(
      context.crewApi.crew.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const availability = await context.crewApi.crew.updateAvailability(
      context.ownerProductionId,
      context.crewMemberId,
      { availability: "LIMITED" },
    );
    expect(availability.availability).toBe("LIMITED");
  });

  it("supports task category and task CRUD with partial updates", async () => {
    const renamed = await context.ownerApi.taskCategories.update(
      context.ownerProductionId,
      context.categoryId,
      { name: "Festival & Outreach" },
    );
    expect(renamed.name).toBe("Festival & Outreach");
    expect(renamed.sortOrder).toBe(60);

    const updated = await context.ownerApi.tasks.update(
      context.ownerProductionId,
      context.taskId,
      { title: "Lock the final opening treatment" },
    );
    expect(updated.title).toBe("Lock the final opening treatment");
    expect(updated.assignees.map((assignee) => assignee.crewMemberId)).toEqual([
      context.crewMemberId,
    ]);
    expect(updated.steps.map((step) => step.label)).toEqual([
      "Draft notes",
      "Director review",
    ]);

    const filtered = await context.ownerApi.tasks.list(
      context.ownerProductionId,
      { assigneeCrewMemberId: context.crewMemberId, pageSize: 10 },
    );
    expect(filtered.items.some((task) => task.id === context.taskId)).toBe(
      true,
    );

    await expect(
      context.ownerApi.tasks.create(context.ownerProductionId, {
        categoryId: context.outsiderCategoryId,
        title: "Cross-production category task",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("supports casting profiles and private photo storage", async () => {
    const updated = await context.ownerApi.casting.update(
      context.ownerProductionId,
      context.actorId,
      { age: 30 },
    );
    expect(updated.age).toBe(30);
    expect(updated.name).toBe("Meera Iyer");
    expect(updated.languages).toEqual(["English", "Tamil"]);

    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
    ]);
    const withPhoto = await context.ownerApi.casting.uploadPhoto(
      context.ownerProductionId,
      context.actorId,
      new Blob([png], { type: "image/png" }),
      "headshot.png",
    );
    expect(withPhoto.photo?.mimeType).toBe("image/png");
    expect(withPhoto.photo?.signedUrl).toBeTruthy();

    await expect(
      context.firstAssistantApi.casting.create(context.ownerProductionId, {
        name: "Unauthorized FAD Casting",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("supports planning scenes and rejects cross-production references", async () => {
    const updated = await context.ownerApi.scenes.update(
      context.ownerProductionId,
      context.sceneId,
      { location: "Municipal archive, Stage 2" },
    );
    expect(updated.location).toBe("Municipal archive, Stage 2");
    expect(updated.slugline).toBe("INT. ARCHIVE - NIGHT");

    await expect(
      context.firstAssistantApi.callSheets.create(context.ownerProductionId, {
        dayLabel: "Cross Production Day",
        shootingDate: "2026-12-25",
        crewCall: "06:00",
        scenes: [
          {
            sceneId: context.outsiderSceneId,
            description: "Wrong-production scene",
            position: 0,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("supports nested call sheets, partial replacement, duplication, and pagination", async () => {
    const updated = await context.firstAssistantApi.callSheets.update(
      context.ownerProductionId,
      context.callSheetId,
      { weather: "Overcast" },
    );
    expect(updated.weather).toBe("Overcast");
    expect(updated.scenes).toHaveLength(1);
    expect(updated.crew).toHaveLength(1);
    expect(updated.cast).toHaveLength(1);
    expect(updated.crew[0]?.name).toBe("Asha Rao");
    expect(updated.crew[0]?.title).toBe("Lead Director of Photography");
    expect(updated.cast[0]?.name).toBe("Meera Iyer");
    expect(updated.cast[0]?.characterRole).toBe("The Investigator");

    const duplicate = await context.firstAssistantApi.callSheets.duplicate(
      context.ownerProductionId,
      context.callSheetId,
      { dayLabel: "Day 12A", shootingDate: "2026-12-23" },
    );
    expect(duplicate.dayLabel).toBe("Day 12A");
    expect(duplicate.shootingDate).toBe("2026-12-23");
    expect(duplicate.crew[0]?.name).toBe("Asha Rao");

    const omittedBodyResponse = await routeFetch(
      `${API_BASE_URL}/productions/${context.ownerProductionId}/call-sheets/${context.callSheetId}/duplicate`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${context.owner.token}` },
      },
    );
    expect(omittedBodyResponse.status).toBe(201);

    const page = await context.firstAssistantApi.callSheets.list(
      context.ownerProductionId,
      { page: 1, pageSize: 1 },
    );
    expect(page.items).toHaveLength(1);
    expect(page.pageInfo.total).toBeGreaterThanOrEqual(3);
  });

  it("enforces assigned task and schedule scope without opaque child records", async () => {
    const tasks = await context.crewApi.tasks.list(context.ownerProductionId, {
      pageSize: 50,
    });
    expect(tasks.items.map((task) => task.id)).toEqual([context.taskId]);
    expect(tasks.items[0]?.assignees[0]?.name).toBe("Asha Rao");

    const categories = await context.crewApi.taskCategories.list(
      context.ownerProductionId,
      { pageSize: 50 },
    );
    expect(categories.items.map((category) => category.id)).toEqual([
      context.defaultCategoryId,
    ]);

    const sheets = await context.crewApi.callSheets.list(
      context.ownerProductionId,
      { pageSize: 50 },
    );
    expect(sheets.items.some((sheet) => sheet.id === context.callSheetId)).toBe(
      true,
    );
    expect(
      sheets.items.some((sheet) => sheet.id === context.unassignedCallSheetId),
    ).toBe(false);
    expect(sheets.items[0]?.crew[0]?.name).toBe("Asha Rao");
    expect(sheets.items[0]?.cast[0]?.name).toBe("Meera Iyer");

    await expect(
      context.crewApi.casting.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      context.crewApi.scenes.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });
});
