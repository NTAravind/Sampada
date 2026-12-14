import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as listNotifications } from "@/app/api/v1/productions/[productionId]/notifications/route";
import { GET as unreadCount } from "@/app/api/v1/productions/[productionId]/notifications/unread-count/route";
import {
  GET as getNotification,
  PATCH as markNotificationRead,
} from "@/app/api/v1/productions/[productionId]/notifications/[notificationId]/route";
import { POST as markAllNotificationsRead } from "@/app/api/v1/productions/[productionId]/notifications/read-all/route";
import {
  GET as getNotificationPreferences,
  PATCH as updateNotificationPreferences,
} from "@/app/api/v1/productions/[productionId]/notification-preferences/route";
import {
  GET as listUnitAlerts,
  POST as createUnitAlert,
} from "@/app/api/v1/productions/[productionId]/unit-alerts/route";
import {
  GET as listPushTokens,
  POST as registerPushToken,
} from "@/app/api/v1/notifications/push-tokens/route";
import { DELETE as deletePushToken } from "@/app/api/v1/notifications/push-tokens/[pushTokenId]/route";
import {
  GET as listChannels,
  POST as createChannel,
} from "@/app/api/v1/productions/[productionId]/channels/route";
import {
  GET as listMessages,
  POST as createMessage,
} from "@/app/api/v1/productions/[productionId]/channels/[channelId]/messages/route";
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
  const password = "Phase6bPass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 6B ${label}` } },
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

  if (
    segments.length === 2 &&
    segments[0] === "notifications" &&
    segments[1] === "push-tokens"
  ) {
    if (method === "GET") {
      return listPushTokens(request);
    }
    if (method === "POST") {
      return registerPushToken(request);
    }
  }

  if (
    segments.length === 3 &&
    segments[0] === "notifications" &&
    segments[1] === "push-tokens"
  ) {
    const pushTokenId = requireSegment(segments, 2);
    if (method === "DELETE") {
      return deletePushToken(request, {
        params: Promise.resolve({ pushTokenId }),
      });
    }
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
    }

    if (resource === "notifications") {
      if (segments.length === 3) {
        if (method === "GET") {
          return listNotifications(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4 && segments[3] === "unread-count") {
        if (method === "GET") {
          return unreadCount(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4 && segments[3] === "read-all") {
        if (method === "POST") {
          return markAllNotificationsRead(request, {
            params: Promise.resolve({ productionId }),
          });
        }
      }

      if (segments.length === 4) {
        const notificationId = requireSegment(segments, 3);
        const context = {
          params: Promise.resolve({ productionId, notificationId }),
        };
        if (method === "GET") {
          return getNotification(request, context);
        }
        if (method === "PATCH") {
          return markNotificationRead(request, context);
        }
      }
    }

    if (resource === "notification-preferences" && segments.length === 3) {
      const context = {
        params: Promise.resolve({ productionId }),
      };
      if (method === "GET") {
        return getNotificationPreferences(request, context);
      }
      if (method === "PATCH") {
        return updateNotificationPreferences(request, context);
      }
    }

    if (resource === "unit-alerts" && segments.length === 3) {
      const context = {
        params: Promise.resolve({ productionId }),
      };
      if (method === "GET") {
        return listUnitAlerts(request, context);
      }
      if (method === "POST") {
        return createUnitAlert(request, context);
      }
    }
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 6B notification API integration", () => {
  let context: TestContext;

  beforeAll(async () => {
    const [owner, crew, outsider] = await Promise.all([
      createTestUser("phase6b-owner"),
      createTestUser("phase6b-crew"),
      createTestUser("phase6b-outsider"),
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
      name: `Phase 6B Production ${crypto.randomUUID()}`,
      logline: "A production for Phase 6B notification verification.",
    });
    const outsiderProduction = await outsiderApi.productions.create({
      name: `Phase 6B Isolation ${crypto.randomUUID()}`,
      logline: "A separate production for Phase 6B isolation checks.",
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

    context = {
      ownerApi,
      crewApi,
      outsiderApi,
      anonymousApi,
      ownerProductionId: ownerProduction.id,
      outsiderProductionId: outsiderProduction.id,
      generalChannelId: general.id,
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
      context.anonymousApi.notifications.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    await expect(
      context.outsiderApi.notifications.list(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.notifications.unreadCount(context.ownerProductionId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.outsiderApi.notifications.getPreferences(
        context.ownerProductionId,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("raises a notification for the other members of a production", async () => {
    await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "Call sheet is out." },
    );

    const notifications = await context.crewApi.notifications.list(
      context.ownerProductionId,
    );
    expect(notifications.items).toHaveLength(1);
    expect(notifications.items[0]?.kind).toBe("MESSAGE");
    expect(notifications.items[0]?.title).toBe("Message in #Production talk");
    expect(notifications.items[0]?.body).toBe("Call sheet is out.");
    expect(notifications.items[0]?.readAt).toBeNull();

    const ownerNotifications = await context.ownerApi.notifications.list(
      context.ownerProductionId,
    );
    expect(ownerNotifications.items).toHaveLength(0);
  });

  it("counts the unread notifications of the inbox of the caller", async () => {
    const before = await context.crewApi.notifications.unreadCount(
      context.ownerProductionId,
    );
    expect(before.unreadCount).toBe(1);

    const ownerBefore = await context.ownerApi.notifications.unreadCount(
      context.ownerProductionId,
    );
    expect(ownerBefore.unreadCount).toBe(0);
  });

  it("marks a single notification as read", async () => {
    const notifications = await context.crewApi.notifications.list(
      context.ownerProductionId,
    );
    const notification = notifications.items[0];
    expect(notification).toBeDefined();

    const read = await context.crewApi.notifications.markRead(
      context.ownerProductionId,
      notification!.id,
    );
    expect(read.readAt).not.toBeNull();

    const count = await context.crewApi.notifications.unreadCount(
      context.ownerProductionId,
    );
    expect(count.unreadCount).toBe(0);
  });

  it("keeps the inbox of a member private", async () => {
    const notifications = await context.crewApi.notifications.list(
      context.ownerProductionId,
    );
    const notification = notifications.items[0];

    await expect(
      context.ownerApi.notifications.get(
        context.ownerProductionId,
        notification!.id,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      context.ownerApi.notifications.markRead(
        context.ownerProductionId,
        notification!.id,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("marks every notification of the inbox as read", async () => {
    await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "Second note." },
    );

    const before = await context.crewApi.notifications.unreadCount(
      context.ownerProductionId,
    );
    expect(before.unreadCount).toBe(1);

    const result = await context.crewApi.notifications.markAllRead(
      context.ownerProductionId,
    );
    expect(result.updated).toBe(1);

    const count = await context.crewApi.notifications.unreadCount(
      context.ownerProductionId,
    );
    expect(count.unreadCount).toBe(0);
  });

  it("stores the notification preferences of the caller", async () => {
    const defaults = await context.crewApi.notifications.getPreferences(
      context.ownerProductionId,
    );
    expect(defaults.messageNotifications).toBe(true);
    expect(defaults.unitAlertNotifications).toBe(true);
    expect(defaults.pushNotifications).toBe(true);
    expect(defaults.inAppNotifications).toBe(true);

    const updated = await context.crewApi.notifications.updatePreferences(
      context.ownerProductionId,
      { messageNotifications: false, pushNotifications: false },
    );
    expect(updated.messageNotifications).toBe(false);
    expect(updated.pushNotifications).toBe(false);
    expect(updated.unitAlertNotifications).toBe(true);
    expect(updated.inAppNotifications).toBe(true);

    const reloaded = await context.crewApi.notifications.getPreferences(
      context.ownerProductionId,
    );
    expect(reloaded.messageNotifications).toBe(false);
  });

  it("respects the preferences when the next message is posted", async () => {
    const before = await context.crewApi.notifications.list(
      context.ownerProductionId,
    );
    expect(before.items).toHaveLength(2);

    await context.ownerApi.channels.createMessage(
      context.ownerProductionId,
      context.generalChannelId,
      { body: "Ignored by the crew." },
    );

    const notifications = await context.crewApi.notifications.list(
      context.ownerProductionId,
    );
    expect(notifications.items).toHaveLength(2);
  });

  it("keeps the unit alerts behind the alerts.manage capability", async () => {
    await expect(
      context.crewApi.notifications.createUnitAlert(context.ownerProductionId, {
        title: "Sneaky alert",
        body: "Sneaky alert.",
        severity: "INFO",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const alert = await context.ownerApi.notifications.createUnitAlert(
      context.ownerProductionId,
      {
        title: "Weather hold",
        body: "Shooting is delayed by two hours.",
        severity: "CRITICAL",
      },
    );
    expect(alert.title).toBe("Weather hold");
    expect(alert.severity).toBe("CRITICAL");

    const alerts = await context.crewApi.notifications.listUnitAlerts(
      context.ownerProductionId,
    );
    expect(alerts.items).toHaveLength(1);
    expect(alerts.items[0]?.title).toBe("Weather hold");
  });

  it("rejects an empty unit alert", async () => {
    await expect(
      context.ownerApi.notifications.createUnitAlert(
        context.ownerProductionId,
        { title: "   ", body: "Body", severity: "INFO" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("registers a push token for the caller and masks it", async () => {
    const token = `ExponentPushToken[phase6b${crypto.randomUUID()}]`;
    const registered = await context.crewApi.pushTokens.register({
      token,
      platform: "ANDROID",
      deviceName: "Phase 6B device",
    });
    expect(registered.platform).toBe("ANDROID");
    expect(registered.deviceName).toBe("Phase 6B device");
    expect(registered.tokenSuffix).toBe(`••••${token.slice(-6)}`);
    expect(Object.prototype.hasOwnProperty.call(registered, "token")).toBe(
      false,
    );

    const tokens = await context.crewApi.pushTokens.list();
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.id).toBe(registered.id);

    const ownerTokens = await context.ownerApi.pushTokens.list();
    expect(ownerTokens).toHaveLength(0);

    const removed = await context.crewApi.pushTokens.remove(registered.id);
    expect(removed.id).toBe(registered.id);

    const empty = await context.crewApi.pushTokens.list();
    expect(empty).toHaveLength(0);
  });

  it("hands a push token over to the member that signs in last", async () => {
    const token = `ExponentPushToken[phase6b${crypto.randomUUID()}]`;
    const first = await context.crewApi.pushTokens.register({
      token,
      platform: "IOS",
      deviceName: "Shared device",
    });

    const second = await context.ownerApi.pushTokens.register({
      token,
      platform: "IOS",
      deviceName: "Shared device",
    });
    expect(second.id).toBe(first.id);

    const ownerTokens = await context.ownerApi.pushTokens.list();
    expect(ownerTokens).toHaveLength(1);

    await context.ownerApi.pushTokens.remove(second.id);
  });

  it("keeps a push token of another member private", async () => {
    const token = `ExponentPushToken[phase6b${crypto.randomUUID()}]`;
    const registered = await context.crewApi.pushTokens.register({
      token,
      platform: "ANDROID",
      deviceName: "Crew device",
    });

    await expect(
      context.ownerApi.pushTokens.remove(registered.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await context.crewApi.pushTokens.remove(registered.id);
  });

  it("rejects an invalid push token", async () => {
    await expect(
      context.crewApi.pushTokens.register({
        token: "short",
        platform: "ANDROID",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });
});
