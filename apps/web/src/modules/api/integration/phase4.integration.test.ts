import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as listEditEntries,
  POST as createEditEntry,
} from "@/app/api/v1/productions/[productionId]/edit-entries/route";
import {
  DELETE as deleteEditEntry,
  GET as getEditEntry,
  PATCH as updateEditEntry,
} from "@/app/api/v1/productions/[productionId]/edit-entries/[entryId]/route";
import { GET as getEditSummaryCsv } from "@/app/api/v1/productions/[productionId]/edit-entries/summary.csv/route";
import { GET as getEditSummaryEdl } from "@/app/api/v1/productions/[productionId]/edit-entries/summary.edl/route";
import {
  GET as listShots,
  POST as createShot,
} from "@/app/api/v1/productions/[productionId]/shots/route";
import {
  GET as listTakes,
  POST as createTake,
} from "@/app/api/v1/productions/[productionId]/takes/route";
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
  editorApi: SampadaClient;
  cameraApi: SampadaClient;
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  sceneId: string;
  shotId: string;
  secondShotId: string;
  takeId: string;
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
  const password = "Phase4Pass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 4 ${label}` } },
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

    if (resource === "scenes" && segments.length === 3) {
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

    if (resource === "shots" && segments.length === 3) {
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

    if (resource === "takes" && segments.length === 3) {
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

    if (resource === "edit-entries") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listEditEntries(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createEditEntry(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4 && method === "GET") {
        const last = requireSegment(segments, 3);
        if (last === "summary.csv") {
          return getEditSummaryCsv(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (last === "summary.edl") {
          return getEditSummaryEdl(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const entryId = requireSegment(segments, 3);
        const context = { params: Promise.resolve({ productionId, entryId }) };
        if (method === "GET") {
          return getEditEntry(request, context);
        }
        if (method === "PATCH") {
          return updateEditEntry(request, context);
        }
        if (method === "DELETE") {
          return deleteEditEntry(request, context);
        }
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 4 edit-workflow API integration", () => {
  let context: TestContext;
  let entryId: string;

  beforeAll(async () => {
    const [owner, editor, camera, outsider] = await Promise.all([
      createTestUser("phase4-owner"),
      createTestUser("phase4-editor"),
      createTestUser("phase4-camera"),
      createTestUser("phase4-outsider"),
    ]);
    const ownerApi = createApiClient(owner);
    const editorApi = createApiClient(editor);
    const cameraApi = createApiClient(camera);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 4 Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 4 cut-list verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 4 Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 4 isolation checks.",
    });

    const editorInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: editor.email, role: "EDITOR" },
    );
    await editorApi.invitations.accept({ token: editorInvitation.token });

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

    const shot = await ownerApi.shots.create(ownerProduction.id, {
      sceneId: scene.id,
      shotNumber: "01A",
      description: "Wide of the ghat at dawn.",
    });
    const secondShot = await ownerApi.shots.create(ownerProduction.id, {
      sceneId: scene.id,
      shotNumber: "01B",
      description: "Close-up of the boatman.",
    });
    const take = await ownerApi.takes.create(ownerProduction.id, {
      shotId: shot.id,
      takeNumber: 1,
      clipFilename: "ghat_dawn_t01.mp4",
    });

    context = {
      ownerApi,
      editorApi,
      cameraApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      sceneId: scene.id,
      shotId: shot.id,
      secondShotId: secondShot.id,
      takeId: take.id,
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
      context.anonymousApi.editEntries.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.editEntries.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.editEntries.create(context.ownerProductionId, {
        shotId: context.shotId,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("restricts the cut list to roles with the edit capabilities", async () => {
    await expect(
      context.cameraApi.editEntries.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.cameraApi.editEntries.create(context.ownerProductionId, {
        shotId: context.shotId,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    // The editor role carries edit.read and edit.manage.
    const editorPage = await context.editorApi.editEntries.list(
      context.ownerProductionId,
    );
    expect(editorPage.items).toHaveLength(0);
  });

  it("creates cut list entries and rejects invalid payloads", async () => {
    const entry = await context.ownerApi.editEntries.create(
      context.ownerProductionId,
      {
        shotId: context.shotId,
        takeId: context.takeId,
        status: "SELECTED",
        notes: "Hold on the reaction.",
        sortOrder: 1,
        reel: "AX",
        transition: "C",
        sourceIn: "00:00:10:00",
        sourceOut: "00:00:22:00",
      },
    );
    entryId = entry.id;

    expect(entry.status).toBe("SELECTED");
    expect(entry.shotId).toBe(context.shotId);
    expect(entry.takeId).toBe(context.takeId);
    expect(entry.sortOrder).toBe(1);
    expect(entry.shotNumber).toBe("01A");
    expect(entry.sceneNumber).toBe("01");
    expect(entry.clipFilename).toBe("ghat_dawn_t01.mp4");

    await expect(
      context.ownerApi.editEntries.create(context.ownerProductionId, {
        shotId: context.shotId,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    await expect(
      context.ownerApi.editEntries.create(context.ownerProductionId, {
        shotId: context.secondShotId,
        sourceIn: "not-a-timecode",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.editEntries.create(context.ownerProductionId, {
        shotId: "00000000-0000-4000-8000-000000000000",
      }),
    ).rejects.toMatchObject({ status: 409 });

    const page = await context.ownerApi.editEntries.list(
      context.ownerProductionId,
      { pageSize: 100 },
    );
    expect(page.items.some((item) => item.id === entryId)).toBe(true);
  });

  it("rejects a take that belongs to a different shot", async () => {
    const foreignTake = await context.ownerApi.takes.create(
      context.ownerProductionId,
      {
        shotId: context.secondShotId,
        takeNumber: 1,
        clipFilename: "boatman_t01.mp4",
      },
    );

    await expect(
      context.ownerApi.editEntries.create(context.ownerProductionId, {
        shotId: context.shotId,
        takeId: foreignTake.id,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("updates entries with complete-replacement payloads", async () => {
    const updated = await context.ownerApi.editEntries.update(
      context.ownerProductionId,
      entryId,
      {
        status: "REJECTED",
        notes: "Trim the head of the shot.",
      },
    );
    expect(updated.status).toBe("REJECTED");
    expect(updated.notes).toBe("Trim the head of the shot.");
    expect(updated.reel).toBe("AX");
    expect(updated.shotNumber).toBe("01A");

    const cleared = await context.ownerApi.editEntries.update(
      context.ownerProductionId,
      entryId,
      {
        reel: null,
        transition: null,
        sourceIn: null,
        sourceOut: null,
        takeId: null,
      },
    );
    expect(cleared.reel).toBeNull();
    expect(cleared.transition).toBeNull();
    expect(cleared.sourceIn).toBeNull();
    expect(cleared.sourceOut).toBeNull();
    expect(cleared.takeId).toBeNull();
    expect(cleared.notes).toBe("Trim the head of the shot.");

    await expect(
      context.ownerApi.editEntries.update(
        context.ownerProductionId,
        entryId,
        {},
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.editEntries.get(
        context.ownerProductionId,
        "00000000-0000-4000-8000-000000000000",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("filters the cut list by status and shot", async () => {
    const selected = await context.ownerApi.editEntries.list(
      context.ownerProductionId,
      { status: "REJECTED", pageSize: 100 },
    );
    expect(selected.items).toHaveLength(1);
    expect(selected.items[0]?.id).toBe(entryId);

    const otherShot = await context.ownerApi.editEntries.list(
      context.ownerProductionId,
      { shotId: context.secondShotId, pageSize: 100 },
    );
    expect(otherShot.items).toHaveLength(0);
  });

  it("exports CSV and EDL summaries in cut order", async () => {
    const csv = await context.ownerApi.editEntries.summaryCsv(
      context.ownerProductionId,
    );
    expect(csv).toContain("sequence,shot_number,scene_number,status");
    expect(csv).toContain("01A");
    expect(csv).toContain("REJECTED");

    const edl = await context.ownerApi.editEntries.summaryEdl(
      context.ownerProductionId,
    );
    expect(edl).toContain("TITLE: SAMPADA CUT LIST");
    expect(edl).toContain("FCM: NON-DROP FRAME");
    expect(edl).toContain("001");
  });

  it("deletes entries and reports missing records", async () => {
    const deleted = await context.ownerApi.editEntries.remove(
      context.ownerProductionId,
      entryId,
    );
    expect(deleted.id).toBe(entryId);

    await expect(
      context.ownerApi.editEntries.get(context.ownerProductionId, entryId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.ownerApi.editEntries.remove(
        context.ownerProductionId,
        "00000000-0000-4000-8000-000000000000",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
