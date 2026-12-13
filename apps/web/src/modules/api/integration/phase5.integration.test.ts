import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as getBudget,
  PATCH as updateBudget,
} from "@/app/api/v1/productions/[productionId]/budget/route";
import {
  GET as listDepartments,
  POST as createDepartment,
} from "@/app/api/v1/productions/[productionId]/departments/route";
import {
  DELETE as deleteDepartment,
  GET as getDepartment,
  PATCH as updateDepartment,
} from "@/app/api/v1/productions/[productionId]/departments/[departmentId]/route";
import {
  GET as listExpenses,
  POST as createExpense,
} from "@/app/api/v1/productions/[productionId]/expenses/route";
import {
  DELETE as deleteExpense,
  GET as getExpense,
  PATCH as updateExpense,
} from "@/app/api/v1/productions/[productionId]/expenses/[expenseId]/route";
import { POST as uploadReceipt } from "@/app/api/v1/productions/[productionId]/expenses/[expenseId]/receipt/route";
import { POST as approveExpense } from "@/app/api/v1/productions/[productionId]/expenses/[expenseId]/approve/route";
import { POST as rejectExpense } from "@/app/api/v1/productions/[productionId]/expenses/[expenseId]/reject/route";
import { POST as reimburseExpense } from "@/app/api/v1/productions/[productionId]/expenses/[expenseId]/reimburse/route";
import {
  GET as listShots,
  POST as createShot,
} from "@/app/api/v1/productions/[productionId]/shots/route";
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
  crewApi: SampadaClient;
  cameraApi: SampadaClient;
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  sceneId: string;
  shotId: string;
  cameraDepartmentId: string;
  crewUserId: string;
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
  const password = "Phase5Pass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 5 ${label}` } },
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

    if (resource === "budget" && segments.length === 3) {
      if (method === "GET") {
        return getBudget(request, {
          params: Promise.resolve({ productionId }),
        });
      }
      if (method === "PATCH") {
        return updateBudget(request, {
          params: Promise.resolve({ productionId }),
        });
      }
    }

    if (
      resource === "shots" &&
      segments.length === 5 &&
      segments[4] === "vfx-estimate" &&
      method === "PATCH"
    ) {
      const shotId = requireSegment(segments, 3);
      const { PATCH: setVfxEstimate } =
        await import("@/app/api/v1/productions/[productionId]/shots/[shotId]/vfx-estimate/route");
      return setVfxEstimate(request, {
        params: Promise.resolve({ productionId, shotId }),
      });
    }

    if (resource === "departments") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listDepartments(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createDepartment(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const departmentId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, departmentId }),
        };
        if (method === "GET") {
          return getDepartment(request, context);
        }
        if (method === "PATCH") {
          return updateDepartment(request, context);
        }
        if (method === "DELETE") {
          return deleteDepartment(request, context);
        }
      }
    }

    if (resource === "expenses") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listExpenses(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createExpense(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length >= 4) {
        const expenseId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, expenseId }),
        };
        if (segments.length === 4) {
          if (method === "GET") {
            return getExpense(request, context);
          }
          if (method === "PATCH") {
            return updateExpense(request, context);
          }
          if (method === "DELETE") {
            return deleteExpense(request, context);
          }
        }
        if (segments.length === 5) {
          const action = segments[4];
          if (action === "receipt" && method === "POST") {
            return uploadReceipt(request, context);
          }
          if (action === "approve" && method === "POST") {
            return approveExpense(request, context);
          }
          if (action === "reject" && method === "POST") {
            return rejectExpense(request, context);
          }
          if (action === "reimburse" && method === "POST") {
            return reimburseExpense(request, context);
          }
        }
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 5 finance-workflow API integration", () => {
  let context: TestContext;
  let expenseId: string;

  beforeAll(async () => {
    const [owner, crew, camera, outsider] = await Promise.all([
      createTestUser("phase5-owner"),
      createTestUser("phase5-crew"),
      createTestUser("phase5-camera"),
      createTestUser("phase5-outsider"),
    ]);
    const ownerApi = createApiClient(owner);
    const crewApi = createApiClient(crew);
    const cameraApi = createApiClient(camera);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 5 Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 5 finance verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 5 Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 5 isolation checks.",
    });

    const crewInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: crew.email, role: "CREW_MEMBER" },
    );
    await crewApi.invitations.accept({ token: crewInvitation.token });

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
      productionMethod: "HYBRID",
    });

    const departments = await ownerApi.departments.list(ownerProduction.id);
    const cameraDepartment = departments.find(
      (department) => department.code === "CAMERA",
    );
    if (!cameraDepartment) {
      throw new Error("The seeded Camera department is missing.");
    }

    context = {
      ownerApi,
      crewApi,
      cameraApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      sceneId: scene.id,
      shotId: shot.id,
      cameraDepartmentId: cameraDepartment.id,
      crewUserId: crew.userId,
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
      context.anonymousApi.budget.get(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.budget.get(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.departments.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("restricts the budget to roles with the budgets capability", async () => {
    await expect(
      context.cameraApi.budget.get(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.cameraApi.departments.create(context.ownerProductionId, {
        name: "Sneaky",
        code: "SNEAKY",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("returns the seeded budget overview", async () => {
    const overview = await context.ownerApi.budget.get(
      context.ownerProductionId,
    );
    expect(overview.productionId).toBe(context.ownerProductionId);
    expect(overview.vfx.cap).toBe(1500000);
    expect(overview.vfx.contingencyPercent).toBe(10);
    expect(overview.vfx.projectedExpenditure).toBe(0);
    expect(overview.vfx.remaining).toBe(1500000);
    expect(overview.vfx.overCap).toBe(false);
    expect(overview.vfx.contingencyExceeded).toBe(false);
    expect(overview.departments.map((item) => item.code)).toEqual([
      "ART",
      "CAMERA",
      "MARKETING",
      "SOUND",
    ]);
    const marketing = overview.departments.find(
      (department) => department.code === "MARKETING",
    );
    expect(marketing?.allocatedAmount).toBe(2000000);
    expect(marketing?.spentAmount).toBe(0);
    expect(marketing?.remainingAmount).toBe(2000000);
  });

  it("updates the VFX budget settings and projects the shot estimates", async () => {
    const updated = await context.ownerApi.budget.update(
      context.ownerProductionId,
      { vfxCap: 2000000, vfxContingencyPercent: 10 },
    );
    expect(updated.vfx.cap).toBe(2000000);

    const shot = await context.ownerApi.budget.setShotVfxEstimate(
      context.ownerProductionId,
      context.shotId,
      { estimatedVfxCost: 500000 },
    );
    expect(shot.estimatedVfxCost).toBe(500000);

    const overview = await context.ownerApi.budget.get(
      context.ownerProductionId,
    );
    expect(overview.vfx.projectedExpenditure).toBe(500000);
    expect(overview.vfx.remaining).toBe(1500000);
    expect(overview.vfx.remainingAfterContingency).toBe(1300000);
    expect(overview.vfx.estimatedShotCount).toBe(1);
    expect(overview.vfx.byMethod).toEqual([
      { method: "HYBRID", shotCount: 1, estimatedAmount: 500000 },
      { method: "FULL_VFX", shotCount: 0, estimatedAmount: 0 },
    ]);

    await expect(
      context.ownerApi.budget.setShotVfxEstimate(
        context.ownerProductionId,
        context.shotId,
        { estimatedVfxCost: -1 },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("creates, updates, and deletes a departmental budget", async () => {
    const department = await context.ownerApi.departments.create(
      context.ownerProductionId,
      { name: "VFX", code: "VFX", allocatedAmount: 1500000 },
    );
    expect(department.name).toBe("VFX");
    expect(department.allocatedAmount).toBe(1500000);
    expect(department.spentAmount).toBe(0);

    await expect(
      context.ownerApi.departments.create(context.ownerProductionId, {
        name: "VFX again",
        code: "VFX",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const updated = await context.ownerApi.departments.update(
      context.ownerProductionId,
      department.id,
      { allocatedAmount: 1750000 },
    );
    expect(updated.name).toBe("VFX");
    expect(updated.code).toBe("VFX");
    expect(updated.allocatedAmount).toBe(1750000);

    const removed = await context.ownerApi.departments.remove(
      context.ownerProductionId,
      department.id,
    );
    expect(removed.id).toBe(department.id);

    await expect(
      context.ownerApi.departments.get(
        context.ownerProductionId,
        department.id,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("lets a crew member submit a claim and blocks the camera role", async () => {
    const claim = await context.crewApi.expenses.create(
      context.ownerProductionId,
      {
        departmentId: context.cameraDepartmentId,
        category: "Travel",
        description: "Taxi to the location",
        amount: 1500,
        paymentMode: "UPI",
      },
    );
    expenseId = claim.id;

    expect(claim.status).toBe("PENDING");
    expect(claim.amount).toBe(1500);
    expect(claim.claimantUserId).toBe(context.crewUserId);
    expect(claim.departmentName).toBe("Camera");
    expect(claim.receiptUrl).toBeNull();

    await expect(
      context.cameraApi.expenses.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.ownerApi.expenses.update(context.ownerProductionId, expenseId, {
        amount: 1600,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("keeps the reviewer and the claimant visibility separate", async () => {
    const crewPage = await context.crewApi.expenses.list(
      context.ownerProductionId,
      { pageSize: 100 },
    );
    expect(crewPage.items).toHaveLength(1);
    expect(crewPage.items[0]?.id).toBe(expenseId);

    const ownerPage = await context.ownerApi.expenses.list(
      context.ownerProductionId,
      { pageSize: 100 },
    );
    expect(ownerPage.items).toHaveLength(1);

    const pending = await context.ownerApi.expenses.list(
      context.ownerProductionId,
      { status: "PENDING", pageSize: 100 },
    );
    expect(pending.items).toHaveLength(1);

    const reimbursed = await context.ownerApi.expenses.list(
      context.ownerProductionId,
      { status: "REIMBURSED", pageSize: 100 },
    );
    expect(reimbursed.items).toHaveLength(0);
  });

  it("attaches a private receipt and returns a signed URL", async () => {
    const pngBytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
    ]);

    const claim = await context.crewApi.expenses.uploadReceipt(
      context.ownerProductionId,
      expenseId,
      new File([pngBytes], "receipt.png", { type: "image/png" }),
    );
    expect(claim.receiptFilename).toBe("receipt.png");
    expect(claim.receiptMimeType).toBe("image/png");
    expect(claim.receiptSizeBytes).toBe(pngBytes.byteLength);
    expect(claim.receiptUrl).toContain("token=");
  });

  it("rejects a receipt with an unsupported content type", async () => {
    await expect(
      context.crewApi.expenses.uploadReceipt(
        context.ownerProductionId,
        expenseId,
        new File(["plain text"], "receipt.txt", { type: "text/plain" }),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("runs the review, reimbursement, and rejection transitions", async () => {
    const approved = await context.ownerApi.expenses.approve(
      context.ownerProductionId,
      expenseId,
      { note: "Approved for reimbursement." },
    );
    expect(approved.status).toBe("APPROVED");
    expect(approved.reviewNote).toBe("Approved for reimbursement.");

    await expect(
      context.ownerApi.expenses.approve(context.ownerProductionId, expenseId),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const reimbursed = await context.ownerApi.expenses.reimburse(
      context.ownerProductionId,
      expenseId,
      { reference: "NEFT-2026-0001" },
    );
    expect(reimbursed.status).toBe("REIMBURSED");
    expect(reimbursed.reimbursementReference).toBe("NEFT-2026-0001");

    const overview = await context.ownerApi.budget.get(
      context.ownerProductionId,
    );
    const camera = overview.departments.find(
      (department) => department.id === context.cameraDepartmentId,
    );
    expect(camera?.spentAmount).toBe(1500);
    expect(camera?.remainingAmount).toBe(-1500);
  });

  it("updates and deletes a pending claim", async () => {
    const claim = await context.crewApi.expenses.create(
      context.ownerProductionId,
      {
        departmentId: context.cameraDepartmentId,
        category: "Meals",
        description: "Crew lunch",
        amount: 800,
        paymentMode: "CASH",
      },
    );

    const updated = await context.crewApi.expenses.update(
      context.ownerProductionId,
      claim.id,
      { amount: 900, description: "Crew lunch and tea" },
    );
    expect(updated.amount).toBe(900);
    expect(updated.description).toBe("Crew lunch and tea");
    expect(updated.category).toBe("Meals");

    const removed = await context.crewApi.expenses.remove(
      context.ownerProductionId,
      claim.id,
    );
    expect(removed.id).toBe(claim.id);

    await expect(
      context.crewApi.expenses.get(context.ownerProductionId, claim.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("rejects a claim and keeps it out of the spending totals", async () => {
    const claim = await context.crewApi.expenses.create(
      context.ownerProductionId,
      {
        departmentId: context.cameraDepartmentId,
        category: "Props",
        description: "Broken prop",
        amount: 250,
        paymentMode: "CARD",
      },
    );

    const rejected = await context.ownerApi.expenses.reject(
      context.ownerProductionId,
      claim.id,
      { note: "Not covered by the production." },
    );
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.reviewNote).toBe("Not covered by the production.");

    const overview = await context.ownerApi.budget.get(
      context.ownerProductionId,
    );
    const camera = overview.departments.find(
      (department) => department.id === context.cameraDepartmentId,
    );
    expect(camera?.spentAmount).toBe(1500);
  });

  it("rejects invalid expense payloads", async () => {
    await expect(
      context.crewApi.expenses.create(context.ownerProductionId, {
        departmentId: context.cameraDepartmentId,
        category: "T",
        description: "Too short",
        amount: 10,
        paymentMode: "UPI",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.crewApi.expenses.create(context.ownerProductionId, {
        departmentId: context.cameraDepartmentId,
        category: "Travel",
        description: "Taxi",
        amount: 0,
        paymentMode: "UPI",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });
});
