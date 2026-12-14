import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as createProduction } from "@/app/api/v1/productions/route";
import { POST as createInvitation } from "@/app/api/v1/productions/[productionId]/invitations/route";
import { POST as acceptInvitation } from "@/app/api/v1/invitations/accept/route";
import { DELETE as deleteProduction } from "@/app/api/v1/productions/[productionId]/route";
import { POST as createChannel } from "@/app/api/v1/productions/[productionId]/channels/route";
import { POST as createMessage } from "@/app/api/v1/productions/[productionId]/channels/[channelId]/messages/route";
import { POST as registerPushToken } from "@/app/api/v1/notifications/push-tokens/route";
import { GET as listPushTokens } from "@/app/api/v1/notifications/push-tokens/route";
import { PATCH as updateNotificationPreferences } from "@/app/api/v1/productions/[productionId]/notification-preferences/route";
import { dispatchProductionPushNotifications } from "@/modules/notifications/server/dispatch";

/**
 * The push dispatcher against the real database.
 *
 * The dispatcher reads the notification rows, the preferences, and the push
 * tokens with the server-only service role, which the row-level security of
 * the member sessions deliberately hides. The test therefore proves the
 * database path and the Expo transport at the same time: the Expo service is
 * replaced by a stub that answers with the tickets of the real service.
 */

interface TestUser {
  email: string;
  password: string;
  token: string;
  userId: string;
}

interface TestContext {
  owner: TestUser;
  crew: TestUser;
  productionId: string;
  channelId: string;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is required for the local push integration suite.`,
    );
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
  const password = "Phase6bPush123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: `Phase 6B Push ${label}` } },
  });

  if (error) {
    throw error;
  }
  if (!data.user) {
    throw new Error(`Supabase did not create the ${label} test user.`);
  }

  let session = data.session;
  if (!session) {
    const signIn = await supabase.auth.signInWithPassword({
      email,
      password,
    });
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

/** Builds a JSON request for a route handler. */
function jsonRequest(
  url: string,
  method: string,
  token: string,
  body?: unknown,
): Request {
  return new Request(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

/** Reads the payload of a route response. */
async function readBody(response: Response): Promise<{
  success: boolean;
  data?: { id?: string; token?: string; items?: unknown[] };
  error?: { code?: string; message?: string };
}> {
  return (await response.json()) as {
    success: boolean;
    data?: { id?: string; token?: string; items?: unknown[] };
    error?: { code?: string; message?: string };
  };
}

/** A stub of the Expo push service. */
function expoStub(
  tickets: Array<{ status: "ok" | "error"; details?: { error?: string } }>,
): {
  fetchImpl: typeof globalThis.fetch;
  requests: Array<{ url: string; body: unknown }>;
} {
  const requests: Array<{ url: string; body: unknown }> = [];
  const fetchImpl: typeof globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return new Response(
      JSON.stringify({
        data: tickets.map((ticket, index) => ({
          status: ticket.status,
          id: `ticket-${index}`,
          ...(ticket.details ? { details: ticket.details } : {}),
        })),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
  return { fetchImpl, requests };
}

describe("Phase 6B push delivery integration", () => {
  let context: TestContext;

  beforeAll(async () => {
    // The dispatcher reads the rows with the service role, so the suite
    // fails loudly when the key is missing instead of skipping the proof.
    requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

    const [owner, crew] = await Promise.all([
      createTestUser("phase6b-push-owner"),
      createTestUser("phase6b-push-crew"),
    ]);

    const productionResponse = await createProduction(
      jsonRequest("http://localhost/api/v1/productions", "POST", owner.token, {
        name: `Phase 6B Push Production ${crypto.randomUUID()}`,
        logline: "A production for the Phase 6B push verification.",
      }),
    );
    const production = await readBody(productionResponse);
    const productionId = production.data?.id;
    if (!productionId) {
      throw new Error("The API did not create the test production.");
    }

    const invitationResponse = await createInvitation(
      jsonRequest(
        `http://localhost/api/v1/productions/${productionId}/invitations`,
        "POST",
        owner.token,
        { email: crew.email, role: "CREW_MEMBER" },
      ),
      { params: Promise.resolve({ productionId }) },
    );
    const invitation = await readBody(invitationResponse);
    const invitationToken = invitation.data?.token;
    if (!invitationToken) {
      throw new Error("The API did not create the test invitation.");
    }

    const acceptResponse = await acceptInvitation(
      jsonRequest(
        "http://localhost/api/v1/invitations/accept",
        "POST",
        crew.token,
        { token: invitationToken },
      ),
    );
    if (acceptResponse.status !== 200) {
      throw new Error(
        `The API did not accept the test invitation: ${acceptResponse.status}.`,
      );
    }

    const channelResponse = await createChannel(
      jsonRequest(
        `http://localhost/api/v1/productions/${productionId}/channels`,
        "POST",
        owner.token,
        {
          name: "Production talk",
          description: "Day-to-day coordination.",
          channelType: "GENERAL",
        },
      ),
      { params: Promise.resolve({ productionId }) },
    );
    const channel = await readBody(channelResponse);
    const channelId = channel.data?.id;
    if (!channelId) {
      throw new Error("The API did not create the test channel.");
    }

    context = { owner, crew, productionId, channelId };
  });

  afterAll(async () => {
    if (!context) {
      return;
    }
    await deleteProduction(
      jsonRequest(
        `http://localhost/api/v1/productions/${context.productionId}`,
        "DELETE",
        context.owner.token,
      ),
      { params: Promise.resolve({ productionId: context.productionId }) },
    ).catch(() => undefined);
  });

  /** Registers a push token for the crew member. */
  async function registerCrewToken(token: string): Promise<string> {
    const response = await registerPushToken(
      jsonRequest(
        "http://localhost/api/v1/notifications/push-tokens",
        "POST",
        context.crew.token,
        { token, platform: "ANDROID", deviceName: "Phase 6B push device" },
      ),
    );
    const body = await readBody(response);
    const id = body.data?.id;
    if (!id) {
      throw new Error("The API did not register the test push token.");
    }
    return id;
  }

  /** Posts a message, which raises a notification for the crew member. */
  async function postMessage(body: string): Promise<void> {
    const response = await createMessage(
      jsonRequest(
        `http://localhost/api/v1/productions/${context.productionId}/channels/${context.channelId}/messages`,
        "POST",
        context.owner.token,
        { body },
      ),
      {
        params: Promise.resolve({
          productionId: context.productionId,
          channelId: context.channelId,
        }),
      },
    );
    if (response.status !== 201) {
      throw new Error(
        `The API did not post the test message: ${response.status}.`,
      );
    }
  }

  it("delivers a pending notification to the device of the recipient", async () => {
    await registerCrewToken(
      `ExponentPushToken[phase6bpush${crypto.randomUUID()}]`,
    );
    await postMessage("Call sheet is out.");

    const { fetchImpl, requests } = expoStub([{ status: "ok" }]);
    const result = await dispatchProductionPushNotifications(
      context.productionId,
      { fetchImpl },
    );

    expect(result.reason).toBeUndefined();
    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
    expect(result.skipped).toBe(0);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe("https://exp.host/--/api/v2/push/send");

    // The notification is marked as pushed, so the next dispatch skips it.
    const second = await dispatchProductionPushNotifications(
      context.productionId,
      { fetchImpl: expoStub([{ status: "ok" }]).fetchImpl },
    );
    expect(second.dispatched).toBe(0);
  });

  it("removes a push token that Expo reports as unregistered", async () => {
    const token = `ExponentPushToken[phase6bdead${crypto.randomUUID()}]`;
    const pushTokenId = await registerCrewToken(token);
    await postMessage("A note for the dead device.");

    const { fetchImpl } = expoStub([
      { status: "error", details: { error: "DeviceNotRegistered" } },
    ]);
    const result = await dispatchProductionPushNotifications(
      context.productionId,
      { fetchImpl },
    );

    expect(result.sent).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.removedTokens).toBe(1);

    const tokensResponse = await listPushTokens(
      jsonRequest(
        "http://localhost/api/v1/notifications/push-tokens",
        "GET",
        context.crew.token,
      ),
    );
    const tokens = await readBody(tokensResponse);
    const remaining = (tokens.data?.items ?? []) as Array<{ id: string }>;
    expect(remaining.map((entry) => entry.id)).not.toContain(pushTokenId);
  });

  it("skips a member that turned the push notifications off", async () => {
    const response = await updateNotificationPreferences(
      jsonRequest(
        `http://localhost/api/v1/productions/${context.productionId}/notification-preferences`,
        "PATCH",
        context.crew.token,
        { pushNotifications: false },
      ),
      { params: Promise.resolve({ productionId: context.productionId }) },
    );
    expect(response.status).toBe(200);

    await postMessage("A note for a member without push notifications.");

    const { fetchImpl, requests } = expoStub([{ status: "ok" }]);
    const result = await dispatchProductionPushNotifications(
      context.productionId,
      { fetchImpl },
    );

    expect(result.skipped).toBeGreaterThan(0);
    expect(result.sent).toBe(0);
    expect(requests).toHaveLength(0);
  });
});
