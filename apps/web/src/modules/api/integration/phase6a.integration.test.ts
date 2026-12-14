import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GET as listChannels,
  POST as createChannel,
} from "@/app/api/v1/productions/[productionId]/channels/route";
import {
  DELETE as deleteChannel,
  GET as getChannel,
  PATCH as updateChannel,
} from "@/app/api/v1/productions/[productionId]/channels/[channelId]/route";
import {
  GET as listMessages,
  POST as createMessage,
} from "@/app/api/v1/productions/[productionId]/channels/[channelId]/messages/route";
import {
  DELETE as deleteMessage,
  GET as getMessage,
  PATCH as updateMessage,
} from "@/app/api/v1/productions/[productionId]/channels/[channelId]/messages/[messageId]/route";
import {
  GET as listReplies,
  POST as createReply,
} from "@/app/api/v1/productions/[productionId]/channels/[channelId]/messages/[messageId]/replies/route";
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
  outsiderApi: SampadaClient;
  anonymousApi: SampadaClient;
  ownerProductionId: string;
  outsiderProductionId: string;
  generalChannelId: string;
  announcementsChannelId: string;
  rootMessageId: string;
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
  const password = "Phase6aPass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 6A ${label}` } },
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

    if (resource === "channels") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listChannels(request, {
            params: Promise.resolve({ productionId }),
          });
        }
        if (method === "POST") {
          return createChannel(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const channelId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, channelId }),
        };
        if (method === "GET") {
          return getChannel(request, context);
        }
        if (method === "PATCH") {
          return updateChannel(request, context);
        }
        if (method === "DELETE") {
          return deleteChannel(request, context);
        }
      }

      if (segments.length === 5 && segments[4] === "messages") {
        const channelId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, channelId }),
        };
        if (method === "GET") {
          return listMessages(request, context);
        }
        if (method === "POST") {
          return createMessage(request, context);
        }
      }

      if (segments.length === 6 && segments[4] === "messages") {
        const channelId = requireSegment(segments, 3);
        const messageId = requireSegment(segments, 5);
        const context = {
          params: Promise.resolve({ productionId, channelId, messageId }),
        };
        if (method === "GET") {
          return getMessage(request, context);
        }
        if (method === "PATCH") {
          return updateMessage(request, context);
        }
        if (method === "DELETE") {
          return deleteMessage(request, context);
        }
      }

      if (segments.length === 7 && segments[4] === "messages") {
        const channelId = requireSegment(segments, 3);
        const messageId = requireSegment(segments, 5);
        const context = {
          params: Promise.resolve({ productionId, channelId, messageId }),
        };
        if (segments[6] === "replies") {
          if (method === "GET") {
            return listReplies(request, context);
          }
          if (method === "POST") {
            return createReply(request, context);
          }
        }
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 6A communication API integration", () => {
  let context: TestContext;

  beforeAll(async () => {
    const [owner, crew, outsider] = await Promise.all([
      createTestUser("phase6a-owner"),
      createTestUser("phase6a-crew"),
      createTestUser("phase6a-outsider"),
    ]);

    const ownerApi = createApiClient(owner);
    const crewApi = createApiClient(crew);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });

    const ownerProduction = await ownerApi.productions.create({
      name: `Phase 6A Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 6A communication verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 6A Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 6A isolation checks.",
    });

    const crewInvitation = await ownerApi.invitations.create(
      ownerProduction.id,
      { email: crew.email, role: "CREW_MEMBER" },
    );
    await crewApi.invitations.accept({ token: crewInvitation.token });

    const general = await ownerApi.channels.create(ownerProduction.id, {
      name: "Production talk",
      description: "Day-to-day coordination.",
      channelType: "GENERAL",
    });
    const announcements = await ownerApi.channels.create(ownerProduction.id, {
      name: "Announcements",
      channelType: "ANNOUNCEMENTS",
    });
    const rootMessage = await ownerApi.channels.createMessage(
      ownerProduction.id,
      general.id,
      { body: "Call sheet is out." },
    );

    context = {
      ownerApi,
      crewApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      generalChannelId: general.id,
      announcementsChannelId: announcements.id,
      rootMessageId: rootMessage.id,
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
      context.anonymousApi.channels.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.channels.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.channels.get(
        context.ownerProductionId,
        context.generalChannelId,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("keeps the channel management behind the channels.manage capability", async () => {
    await expect(
      context.crewApi.channels.create(context.ownerProductionId, {
        name: "Crew channel",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.crewApi.channels.update(
        context.ownerProductionId,
        context.generalChannelId,
        { name: "Renamed by the crew" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.crewApi.channels.remove(
        context.ownerProductionId,
        context.generalChannelId,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("lets every member read and post in a general channel", async () => {
    const channels = await context.crewApi.channels.list(
      context.ownerProductionId,
    );
    expect(channels.items).toHaveLength(2);
    expect(channels.pageInfo.total).toBe(2);

    const message = await context.crewApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "On my way." },
    );
    expect(message.body).toBe("On my way.");
    expect(message.parentMessageId).toBeNull();
    expect(message.replyCount).toBe(0);
    expect(message.authorId).toBe(context.crewUserId);
  });

  it("keeps an announcements channel write-once for the members", async () => {
    await expect(
      context.crewApi.channels.createMessage(
        context.ownerProductionId,
        context.announcementsChannelId,
        { body: "Sneaky announcement" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const announcement = await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.announcementsChannelId,
      { body: "Shoot moves to 06:00." },
    );
    expect(announcement.body).toBe("Shoot moves to 06:00.");
  });

  it("rejects a duplicate channel name without case", async () => {
    await expect(
      context.ownerApi.channels.create(context.ownerProductionId, {
        name: "production talk",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("rejects an empty message body", async () => {
    await expect(
      context.ownerApi.channels.createMessage(
        context.ownerProductionId,
        context.generalChannelId,
        { body: "   " },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("keeps a thread to exactly two levels and counts the replies", async () => {
    const reply = await context.ownerApi.channels.reply(
      context.ownerProductionId,
      context.generalChannelId,
      context.rootMessageId,
      { body: "Location 4." },
    );
    expect(reply.parentMessageId).toBe(context.rootMessageId);

    const replies = await context.ownerApi.channels.listReplies(
      context.ownerProductionId,
      context.generalChannelId,
      context.rootMessageId,
    );
    expect(replies).toHaveLength(1);
    expect(replies[0]?.body).toBe("Location 4.");

    const root = await context.ownerApi.channels.getMessage(
      context.ownerProductionId,
      context.generalChannelId,
      context.rootMessageId,
    );
    expect(root.replyCount).toBe(1);

    const messages = await context.ownerApi.channels.listMessages(
      context.ownerProductionId,
      context.generalChannelId,
    );
    expect(messages.items).toHaveLength(2);
    expect(
      messages.items.every((message) => message.parentMessageId === null),
    ).toBe(true);
  });

  it("rejects a reply to a reply", async () => {
    const reply = await context.ownerApi.channels.reply(
      context.ownerProductionId,
      context.generalChannelId,
      context.rootMessageId,
      { body: "A second reply." },
    );

    await expect(
      context.ownerApi.channels.reply(
        context.ownerProductionId,
        context.generalChannelId,
        reply.id,
        { body: "Nested reply" },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("lets only the author edit and delete a message", async () => {
    const message = await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "Owner note." },
    );

    await expect(
      context.crewApi.channels.updateMessage(
        context.ownerProductionId,
        context.generalChannelId,
        message.id,
        { body: "Hijacked" },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      context.crewApi.channels.removeMessage(
        context.ownerProductionId,
        context.generalChannelId,
        message.id,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const updated = await context.ownerApi.channels.updateMessage(
      context.ownerProductionId,
      context.generalChannelId,
      message.id,
      { body: "Owner note, corrected." },
    );
    expect(updated.body).toBe("Owner note, corrected.");
    expect(updated.editedAt).not.toBeNull();

    const removed = await context.ownerApi.channels.removeMessage(
      context.ownerProductionId,
      context.generalChannelId,
      message.id,
    );
    expect(removed.id).toBe(message.id);

    await expect(
      context.ownerApi.channels.getMessage(
        context.ownerProductionId,
        context.generalChannelId,
        message.id,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("removes the replies of a deleted root message", async () => {
    const root = await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "A root with a reply." },
    );
    await context.ownerApi.channels.reply(
      context.ownerProductionId,
      context.generalChannelId,
      root.id,
      { body: "A reply." },
    );

    await context.ownerApi.channels.removeMessage(
      context.ownerProductionId,
      context.generalChannelId,
      root.id,
    );

    const replies = await context.ownerApi.channels.listReplies(
      context.ownerProductionId,
      context.generalChannelId,
      root.id,
    );
    expect(replies).toHaveLength(0);
  });

  it("reports the message count of a channel", async () => {
    const channel = await context.ownerApi.channels.get(
      context.ownerProductionId,
      context.generalChannelId,
    );
    expect(channel.messageCount).toBeGreaterThan(0);
  });

  it("updates a channel and clears the description", async () => {
    const updated = await context.ownerApi.channels.update(
      context.ownerProductionId,
      context.generalChannelId,
      { description: null },
    );
    expect(updated.description).toBeNull();
    expect(updated.name).toBe("Production talk");
    expect(updated.channelType).toBe("GENERAL");
  });

  it("deletes a channel with its messages", async () => {
    const scratch = await context.ownerApi.channels.create(
      context.ownerProductionId,
      { name: "Scratch channel" },
    );
    await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      scratch.id,
      { body: "Temporary." },
    );

    const removed = await context.ownerApi.channels.remove(
      context.ownerProductionId,
      scratch.id,
    );
    expect(removed.id).toBe(scratch.id);

    await expect(
      context.ownerApi.channels.get(context.ownerProductionId, scratch.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.ownerApi.channels.listMessages(
        context.ownerProductionId,
        scratch.id,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
