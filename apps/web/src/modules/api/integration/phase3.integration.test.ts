import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as listShots,
  POST as createShot,
} from "@/app/api/v1/productions/[productionId]/shots/route";
import {
  DELETE as deleteShot,
  GET as getShot,
  PATCH as updateShot,
} from "@/app/api/v1/productions/[productionId]/shots/[shotId]/route";
import { POST as approveShot } from "@/app/api/v1/productions/[productionId]/shots/[shotId]/approve/route";
import {
  GET as listTakes,
  POST as createTake,
} from "@/app/api/v1/productions/[productionId]/takes/route";
import {
  DELETE as deleteTake,
  GET as getTake,
  PATCH as updateTake,
} from "@/app/api/v1/productions/[productionId]/takes/[takeId]/route";
import {
  GET as listScenes,
  POST as createScene,
} from "@/app/api/v1/productions/[productionId]/scenes/route";
import {
  GET as listProductions,
  POST as createProduction,
} from "@/app/api/v1/productions/route";
import { POST as createInvitation } from "@/app/api/v1/productions/[productionId]/invitations/route";
import { POST as acceptInvitation } from "@/app/api/v1/invitations/accept/route";

interface TestUser {
  email: string;
  password: string;
  token: string;
  userId: string;
}

interface TestContext {
  ownerApi: SampadaClient;
  directorApi: SampadaClient;
  cameraApi: SampadaClient;
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  sceneId: string;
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
  const password = "Phase3Pass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 3 ${label}` } },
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

    if (
      resource === "invitations" &&
      segments.length === 3 &&
      method === "POST"
    ) {
      return createInvitation(request, {
        params: Promise.resolve({ productionId }),
      });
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
    }

    if (resource === "shots") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listShots(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createShot(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const shotId = requireSegment(segments, 3);
        const context = { params: Promise.resolve({ productionId, shotId }) };
        if (method === "GET") {
          return getShot(request, context);
        }
        if (method === "PATCH") {
          return updateShot(request, context);
        }
        if (method === "DELETE") {
          return deleteShot(request, context);
        }
      }

      if (
        segments.length === 5 &&
        segments[4] === "approve" &&
        method === "POST"
      ) {
        const shotId = requireSegment(segments, 3);
        return approveShot(request, {
          params: Promise.resolve({ productionId, shotId }),
        });
      }
    }

    if (resource === "takes") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listTakes(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createTake(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const takeId = requireSegment(segments, 3);
        const context = { params: Promise.resolve({ productionId, takeId }) };
        if (method === "GET") {
          return getTake(request, context);
        }
        if (method === "PATCH") {
          return updateTake(request, context);
        }
        if (method === "DELETE") {
          return deleteTake(request, context);
        }
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 3 shooting-workflow API integration", () => {
  let context: TestContext;
  let shotId: string;
  let secondShotId: string;
  let takeId: string;

  beforeAll(async () => {
    const [owner, director, camera, outsider] = await Promise.all([
      createTestUser("phase3-owner"),
      createTestUser("phase3-director"),
      createTestUser("phase3-camera"),
      createTestUser("phase3-outsider"),
    ]);
    const ownerApi = createApiClient(owner);
    const directorApi = createApiClient(director);
    const cameraApi = createApiClient(camera);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 3 Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 3 shooting-workflow verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 3 Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 3 isolation checks.",
    });

    const directorInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: director.email, role: "DIRECTOR" },
    );
    await directorApi.invitations.accept({ token: directorInvitation.token });

    const cameraInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: camera.email, role: "CAMERA" },
    );
    await cameraApi.invitations.accept({ token: cameraInvitation.token });

    const scene = await ownerApi.scenes.create(ownerProduction.id, {
      sceneNumber: "01",
      slugline: "EXT. GHAT - DAWN",
      location: "River ghat",
      sortOrder: 10,
    });

    context = {
      ownerApi,
      directorApi,
      cameraApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      sceneId: scene.id,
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
      context.anonymousApi.shots.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.shots.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.shots.create(context.ownerProductionId, {
        sceneId: context.sceneId,
        shotNumber: "99",
        description: "Outsider attempt.",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.takes.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("creates shots and rejects invalid payloads", async () => {
    const shot = await context.ownerApi.shots.create(
      context.ownerProductionId,
      {
        sceneId: context.sceneId,
        shotNumber: "01A",
        description: "Wide of the ghat at dawn.",
        framing: "Wide",
        lensRig: "24mm",
        productionMethod: "PRACTICAL",
      },
    );
    shotId = shot.id;
    expect(shot.shootingStatus).toBe("YET_TO_SHOOT");
    expect(shot.approvedBy).toBeNull();
    expect(shot.approvedAt).toBeNull();

    await expect(
      context.ownerApi.shots.create(context.ownerProductionId, {
        sceneId: context.sceneId,
        shotNumber: "",
        description: "",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.shots.create(context.ownerProductionId, {
        sceneId: "00000000-0000-4000-8000-000000000000",
        shotNumber: "01B",
        description: "Shot without a real scene.",
      }),
    ).rejects.toMatchObject({ status: 409 });

    const page = await context.ownerApi.shots.list(context.ownerProductionId, {
      pageSize: 100,
    });
    expect(page.items.some((shot) => shot.id === shotId)).toBe(true);
    expect(page.pageInfo.total).toBeGreaterThanOrEqual(1);
  });

  it("updates shots with complete-replacement payloads", async () => {
    const updated = await context.ownerApi.shots.update(
      context.ownerProductionId,
      shotId,
      {
        description: "Wide of the ghat, first light.",
        framing: "Extreme wide",
        shootingStatus: "ONGOING",
      },
    );
    expect(updated.description).toBe("Wide of the ghat, first light.");
    expect(updated.framing).toBe("Extreme wide");
    expect(updated.shootingStatus).toBe("ONGOING");
    expect(updated.shotNumber).toBe("01A");

    const secondShot = await context.ownerApi.shots.create(
      context.ownerProductionId,
      {
        sceneId: context.sceneId,
        shotNumber: "01B",
        description: "Close-up of the boatman.",
        framing: "Close-up",
      },
    );
    secondShotId = secondShot.id;

    await expect(
      context.ownerApi.shots.update(context.ownerProductionId, shotId, {
        description: "",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.shots.get(
        context.ownerProductionId,
        "00000000-0000-4000-8000-000000000000",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("records takes for a shot and rejects invalid take linkage", async () => {
    const take = await context.ownerApi.takes.create(
      context.ownerProductionId,
      {
        shotId,
        takeNumber: 1,
        clipFilename: "ghat_dawn_t01.mp4",
        cameraIdentifier: "Camera A",
        takeNotes: "Boat enters frame late.",
      },
    );
    takeId = take.id;
    expect(take.isFinal).toBe(false);
    expect(take.shotId).toBe(shotId);

    const page = await context.ownerApi.takes.list(context.ownerProductionId, {
      shotId,
      pageSize: 100,
    });
    expect(page.items).toHaveLength(1);

    await expect(
      context.ownerApi.takes.create(context.ownerProductionId, {
        shotId: "00000000-0000-4000-8000-000000000000",
        takeNumber: 1,
        clipFilename: "orphan.mp4",
      }),
    ).rejects.toMatchObject({ status: 409 });

    const updatedTake = await context.ownerApi.takes.update(
      context.ownerProductionId,
      takeId,
      { cameraIdentifier: "Camera B", takeNotes: "Clean take." },
    );
    expect(updatedTake.cameraIdentifier).toBe("Camera B");
    expect(updatedTake.takeNotes).toBe("Clean take.");
    expect(updatedTake.clipFilename).toBe("ghat_dawn_t01.mp4");
    expect(updatedTake.takeNumber).toBe(1);
  });

  it("restricts shot approval to the shots.approve capability", async () => {
    const cameraShot = await context.cameraApi.shots.create(
      context.ownerProductionId,
      {
        sceneId: context.sceneId,
        shotNumber: "01C",
        description: "Camera department coverage.",
      },
    );

    await expect(
      context.cameraApi.shots.approve(
        context.ownerProductionId,
        cameraShot.id,
        {
          takeId,
        },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const stillPending = await context.ownerApi.shots.get(
      context.ownerProductionId,
      cameraShot.id,
    );
    expect(stillPending.shootingStatus).toBe("YET_TO_SHOOT");

    await context.cameraApi.shots.remove(
      context.ownerProductionId,
      cameraShot.id,
    );
  });

  it("approves a shot against a take from the same shot only", async () => {
    const foreignTake = await context.ownerApi.takes.create(
      context.ownerProductionId,
      {
        shotId: secondShotId,
        takeNumber: 1,
        clipFilename: "boatman_t01.mp4",
      },
    );

    await expect(
      context.directorApi.shots.approve(context.ownerProductionId, shotId, {
        takeId: foreignTake.id,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const pending = await context.ownerApi.shots.get(
      context.ownerProductionId,
      shotId,
    );
    expect(pending.shootingStatus).toBe("ONGOING");
    expect(pending.approvedBy).toBeNull();

    const approved = await context.directorApi.shots.approve(
      context.ownerProductionId,
      shotId,
      { takeId },
    );
    expect(approved.shootingStatus).toBe("FINAL_OK");
    expect(approved.approvedBy).not.toBeNull();
    expect(approved.approvedAt).not.toBeNull();

    const takes = await context.ownerApi.takes.list(context.ownerProductionId, {
      shotId,
      pageSize: 100,
    });
    expect(takes.items.filter((take) => take.isFinal)).toHaveLength(1);

    // Re-approving the same take is idempotent: status stays FINAL_OK.
    const reapproved = await context.directorApi.shots.approve(
      context.ownerProductionId,
      shotId,
      { takeId },
    );
    expect(reapproved.shootingStatus).toBe("FINAL_OK");
    expect(reapproved.approvedAt).toBe(approved.approvedAt);
  });

  it("deletes takes and shots and reports missing records", async () => {
    const deletedTake = await context.ownerApi.takes.remove(
      context.ownerProductionId,
      takeId,
    );
    expect(deletedTake.id).toBe(takeId);

    await expect(
      context.ownerApi.takes.get(context.ownerProductionId, takeId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    const deletedShot = await context.ownerApi.shots.remove(
      context.ownerProductionId,
      shotId,
    );
    expect(deletedShot.id).toBe(shotId);

    await expect(
      context.ownerApi.shots.get(context.ownerProductionId, shotId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.ownerApi.shots.remove(
        context.ownerProductionId,
        "00000000-0000-4000-8000-000000000000",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
