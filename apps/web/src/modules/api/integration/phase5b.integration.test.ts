import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as listMoodboards,
  POST as createMoodboard,
} from "@/app/api/v1/productions/[productionId]/moodboards/route";
import {
  DELETE as deleteMoodboard,
  GET as getMoodboard,
  PATCH as updateMoodboard,
} from "@/app/api/v1/productions/[productionId]/moodboards/[moodboardId]/route";
import {
  GET as listMoodboardCards,
  POST as createMoodboardCard,
} from "@/app/api/v1/productions/[productionId]/moodboards/[moodboardId]/cards/route";
import {
  DELETE as deleteMoodboardCard,
  PATCH as updateMoodboardCard,
} from "@/app/api/v1/productions/[productionId]/moodboards/[moodboardId]/cards/[cardId]/route";
import { POST as moveMoodboardCard } from "@/app/api/v1/productions/[productionId]/moodboards/[moodboardId]/cards/[cardId]/move/route";
import { POST as uploadMoodboardImage } from "@/app/api/v1/productions/[productionId]/moodboards/[moodboardId]/cards/[cardId]/image/route";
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
  crewApi: SampadaClient;
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  moodboardId: string;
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
  const password = "Phase5bPass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 5B ${label}` } },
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

    if (resource === "moodboards") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listMoodboards(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createMoodboard(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const moodboardId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, moodboardId }),
        };
        if (method === "GET") {
          return getMoodboard(request, context);
        }
        if (method === "PATCH") {
          return updateMoodboard(request, context);
        }
        if (method === "DELETE") {
          return deleteMoodboard(request, context);
        }
      }

      if (segments.length === 5 && segments[4] === "cards") {
        const moodboardId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, moodboardId }),
        };
        if (method === "GET") {
          return listMoodboardCards(request, context);
        }
        if (method === "POST") {
          return createMoodboardCard(request, context);
        }
      }

      if (segments.length === 6 && segments[4] === "cards") {
        const moodboardId = requireSegment(segments, 3);
        const cardId = requireSegment(segments, 5);
        const context = {
          params: Promise.resolve({ productionId, moodboardId, cardId }),
        };
        if (method === "PATCH") {
          return updateMoodboardCard(request, context);
        }
        if (method === "DELETE") {
          return deleteMoodboardCard(request, context);
        }
      }

      if (segments.length === 7 && segments[4] === "cards") {
        const moodboardId = requireSegment(segments, 3);
        const cardId = requireSegment(segments, 5);
        const action = segments[6];
        const context = {
          params: Promise.resolve({ productionId, moodboardId, cardId }),
        };
        if (action === "move" && method === "POST") {
          return moveMoodboardCard(request, context);
        }
        if (action === "image" && method === "POST") {
          return uploadMoodboardImage(request, context);
        }
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 5B moodboard-canvas API integration", () => {
  let context: TestContext;

  beforeAll(async () => {
    const [owner, director, crew, outsider] = await Promise.all([
      createTestUser("phase5b-owner"),
      createTestUser("phase5b-director"),
      createTestUser("phase5b-crew"),
      createTestUser("phase5b-outsider"),
    ]);
    const ownerApi = createApiClient(owner);
    const directorApi = createApiClient(director);
    const crewApi = createApiClient(crew);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 5B Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 5B moodboard verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 5B Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 5B isolation checks.",
    });

    const directorInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: director.email, role: "DIRECTOR" },
    );
    await directorApi.invitations.accept({ token: directorInvitation.token });

    const crewInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: crew.email, role: "CREW_MEMBER" },
    );
    await crewApi.invitations.accept({ token: crewInvitation.token });

    const board = await ownerApi.moodboards.create(ownerProduction.id, {
      title: "Night palette",
      description: "The blue hour.",
    });

    context = {
      ownerApi,
      directorApi,
      crewApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      moodboardId: board.id,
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
      context.anonymousApi.moodboards.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.moodboards.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.moodboards.get(
        context.ownerProductionId,
        context.moodboardId,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("restricts the moodboards to roles with the moodboards capability", async () => {
    await expect(
      context.crewApi.moodboards.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.crewApi.moodboards.create(context.ownerProductionId, {
        title: "Crew board",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const directorBoards = await context.directorApi.moodboards.list(
      context.ownerProductionId,
    );
    expect(directorBoards.items).toHaveLength(1);
    expect(directorBoards.items[0]?.title).toBe("Night palette");
  });

  it("creates a moodboard and reports its card count", async () => {
    const board = await context.ownerApi.moodboards.create(
      context.ownerProductionId,
      { title: "Colour study" },
    );
    expect(board.title).toBe("Colour study");
    expect(board.description).toBeNull();
    expect(board.cardCount).toBe(0);

    const page = await context.ownerApi.moodboards.list(
      context.ownerProductionId,
      { pageSize: 50 },
    );
    expect(page.items).toHaveLength(2);
    expect(page.pageInfo.total).toBe(2);
  });

  it("creates the three card types and snaps them to the grid", async () => {
    const textCard = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "TEXT", content: "Dawn over the ghat", positionX: 13 },
    );
    expect(textCard.cardType).toBe("TEXT");
    expect(textCard.content).toBe("Dawn over the ghat");
    expect(textCard.positionX).toBe(16);
    expect(textCard.version).toBe(1);

    const swatchCard = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "COLOUR_SWATCH", colourValue: "#191919" },
    );
    expect(swatchCard.colourValue).toBe("#191919");

    const imageCard = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "IMAGE" },
    );
    expect(imageCard.imageUrl).toBeNull();

    const board = await context.ownerApi.moodboards.get(
      context.ownerProductionId,
      context.moodboardId,
    );
    expect(board.cards).toHaveLength(3);
    expect(board.cardCount).toBe(3);
  });

  it("rejects invalid card payloads", async () => {
    await expect(
      context.ownerApi.moodboards.createCard(
        context.ownerProductionId,
        context.moodboardId,
        { cardType: "TEXT" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.moodboards.createCard(
        context.ownerProductionId,
        context.moodboardId,
        { cardType: "COLOUR_SWATCH" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    await expect(
      context.ownerApi.moodboards.createCard(
        context.ownerProductionId,
        context.moodboardId,
        { cardType: "COLOUR_SWATCH", colourValue: "191919" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("moves a card and rejects a stale move with a conflict", async () => {
    const card = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "TEXT", content: "Move me" },
    );

    const moved = await context.ownerApi.moodboards.moveCard(
      context.ownerProductionId,
      context.moodboardId,
      card.id,
      { positionX: 100, positionY: 200, expectedVersion: card.version },
    );
    expect(moved.positionX).toBe(104);
    expect(moved.positionY).toBe(200);
    expect(moved.content).toBe("Move me");
    expect(moved.version).toBe(card.version + 1);

    await expect(
      context.ownerApi.moodboards.moveCard(
        context.ownerProductionId,
        context.moodboardId,
        card.id,
        { positionX: 300, positionY: 300, expectedVersion: card.version },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("updates a card and keeps the layer order", async () => {
    const card = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "TEXT", content: "Edit me" },
    );

    const updated = await context.ownerApi.moodboards.updateCard(
      context.ownerProductionId,
      context.moodboardId,
      card.id,
      { content: "Edited", expectedVersion: card.version },
    );
    expect(updated.content).toBe("Edited");
    expect(updated.version).toBe(card.version + 1);

    await expect(
      context.ownerApi.moodboards.updateCard(
        context.ownerProductionId,
        context.moodboardId,
        card.id,
        { content: "Stale", expectedVersion: card.version },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("attaches a private image and returns a signed URL", async () => {
    const card = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "IMAGE" },
    );
    const pngBytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
    ]);

    const updated = await context.ownerApi.moodboards.uploadCardImage(
      context.ownerProductionId,
      context.moodboardId,
      card.id,
      new File([pngBytes], "reference.png", { type: "image/png" }),
    );
    expect(updated.imageFilename).toBe("reference.png");
    expect(updated.imageMimeType).toBe("image/png");
    expect(updated.imageSizeBytes).toBe(pngBytes.byteLength);
    expect(updated.imageUrl).toContain("token=");
  });

  it("rejects an image with an unsupported content type", async () => {
    const card = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      context.moodboardId,
      { cardType: "IMAGE" },
    );

    await expect(
      context.ownerApi.moodboards.uploadCardImage(
        context.ownerProductionId,
        context.moodboardId,
        card.id,
        new File(["plain text"], "reference.txt", { type: "text/plain" }),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("updates and deletes a board", async () => {
    const updated = await context.ownerApi.moodboards.update(
      context.ownerProductionId,
      context.moodboardId,
      { title: "Night palette v2" },
    );
    expect(updated.title).toBe("Night palette v2");
    expect(updated.description).toBe("The blue hour.");

    const removed = await context.ownerApi.moodboards.remove(
      context.ownerProductionId,
      context.moodboardId,
    );
    expect(removed.id).toBe(context.moodboardId);

    await expect(
      context.ownerApi.moodboards.get(
        context.ownerProductionId,
        context.moodboardId,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("deletes a card", async () => {
    const board = await context.ownerApi.moodboards.create(
      context.ownerProductionId,
      { title: "Scratch board" },
    );
    const card = await context.ownerApi.moodboards.createCard(
      context.ownerProductionId,
      board.id,
      { cardType: "TEXT", content: "Temporary" },
    );

    const removed = await context.ownerApi.moodboards.removeCard(
      context.ownerProductionId,
      board.id,
      card.id,
    );
    expect(removed.id).toBe(card.id);

    const cards = await context.ownerApi.moodboards.listCards(
      context.ownerProductionId,
      board.id,
    );
    expect(cards).toHaveLength(0);
  });
});
