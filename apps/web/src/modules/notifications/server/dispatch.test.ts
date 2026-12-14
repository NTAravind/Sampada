import type { Database } from "@/lib/supabase/database.types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const admin = vi.hoisted(() => ({
  getSupabaseAdminClient: vi.fn(),
  getExpoAccessToken: vi.fn(),
}));

const expo = vi.hoisted(() => ({
  sendExpoPushMessages: vi.fn(),
}));

vi.mock("@/modules/notifications/server/admin", () => admin);
vi.mock("@/modules/notifications/server/expo-push", () => expo);

import { dispatchProductionPushNotifications } from "./dispatch";

type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
type PushTokenRow = Database["public"]["Tables"]["push_tokens"]["Row"];

const productionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function notificationFixture(
  overrides: Partial<NotificationRow> = {},
): NotificationRow {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    production_id: productionId,
    recipient_id: "22222222-2222-4222-8222-222222222222",
    actor_id: "33333333-3333-4333-8333-333333333333",
    kind: "MESSAGE",
    channel_id: null,
    message_id: "44444444-4444-4444-8444-444444444444",
    unit_alert_id: null,
    title: "Message in #Production talk",
    body: "Call sheet is out.",
    read_at: null,
    pushed_at: null,
    created_at: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

function pushTokenFixture(overrides: Partial<PushTokenRow> = {}): PushTokenRow {
  return {
    id: "55555555-5555-4555-8555-555555555555",
    user_id: "22222222-2222-4222-8222-222222222222",
    token: "ExponentPushToken[test]",
    platform: "ANDROID",
    device_name: "Pixel 9",
    created_at: "2026-12-14T00:00:00.000Z",
    updated_at: "2026-12-14T00:00:00.000Z",
    last_seen_at: "2026-12-14T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * A tiny query-builder stub. Every chain returns the builder itself, and the
 * terminal call answers with the registered rows.
 */
function createAdminClient(options: {
  notifications?: NotificationRow[];
  preferences?: Database["public"]["Tables"]["notification_preferences"]["Row"][];
  tokens?: PushTokenRow[];
}) {
  const updated: { table: string; payload: Record<string, unknown> }[] = [];
  const deleted: { table: string; ids: string[] }[] = [];

  const from = vi.fn((table: string) => {
    const state = {
      rows: [] as unknown[],
      ids: [] as string[],
      payload: null as Record<string, unknown> | null,
      isDelete: false,
    };

    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      in: vi.fn((_column: string, ids: string[]) => {
        state.ids = ids;
        return builder;
      }),
      is: vi.fn(() => builder),
      order: vi.fn(() => builder),
      limit: vi.fn(() => builder),
      update: vi.fn((payload: Record<string, unknown>) => {
        state.payload = payload;
        return builder;
      }),
      delete: vi.fn(() => {
        state.isDelete = true;
        return builder;
      }),
      then: (resolve: (value: unknown) => unknown) => {
        if (state.isDelete) {
          deleted.push({ table, ids: state.ids });
        } else if (state.payload) {
          updated.push({ table, payload: state.payload });
        }

        const rows =
          table === "notifications"
            ? (options.notifications ?? [])
            : table === "notification_preferences"
              ? (options.preferences ?? [])
              : table === "push_tokens"
                ? (options.tokens ?? [])
                : [];
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    };

    return builder;
  });

  return {
    client: { from } as never,
    from,
    updated,
    deleted,
  };
}

describe("dispatchProductionPushNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    admin.getExpoAccessToken.mockReturnValue(undefined);
    expo.sendExpoPushMessages.mockResolvedValue({
      sent: 1,
      failed: 0,
      tickets: [{ status: "ok", id: "ticket-id" }],
    });
  });

  it("reports an honest reason when the push delivery is not configured", async () => {
    admin.getSupabaseAdminClient.mockReturnValue(null);

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result.reason).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(result.sent).toBe(0);
    expect(expo.sendExpoPushMessages).not.toHaveBeenCalled();
  });

  it("does nothing when there is no pending notification", async () => {
    const stub = createAdminClient({});
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result).toEqual({
      dispatched: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      removedTokens: 0,
    });
    expect(expo.sendExpoPushMessages).not.toHaveBeenCalled();
  });

  it("skips a member that turned the push notifications off", async () => {
    const stub = createAdminClient({
      notifications: [notificationFixture()],
      preferences: [
        {
          id: "66666666-6666-4666-8666-666666666666",
          user_id: "22222222-2222-4222-8222-222222222222",
          production_id: productionId,
          message_notifications: true,
          unit_alert_notifications: true,
          push_notifications: false,
          in_app_notifications: true,
          created_at: "2026-12-14T00:00:00.000Z",
          updated_at: "2026-12-14T00:00:00.000Z",
        },
      ],
      tokens: [pushTokenFixture()],
    });
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result.dispatched).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.sent).toBe(0);
    expect(expo.sendExpoPushMessages).not.toHaveBeenCalled();
  });

  it("skips a member without a registered device", async () => {
    const stub = createAdminClient({
      notifications: [notificationFixture()],
    });
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result.dispatched).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.sent).toBe(0);
  });

  it("sends the notification to the device and marks it as pushed", async () => {
    const stub = createAdminClient({
      notifications: [notificationFixture()],
      tokens: [pushTokenFixture()],
    });
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
    expect(expo.sendExpoPushMessages).toHaveBeenCalledTimes(1);
    expect(expo.sendExpoPushMessages.mock.calls[0]?.[0]).toEqual([
      {
        to: "ExponentPushToken[test]",
        title: "Message in #Production talk",
        body: "Call sheet is out.",
        data: {
          notificationId: "11111111-1111-4111-8111-111111111111",
          productionId,
          kind: "MESSAGE",
        },
      },
    ]);

    const pushed = stub.updated.find(
      (entry) => entry.table === "notifications",
    );
    expect(pushed?.payload).toHaveProperty("pushed_at");
  });

  it("removes a token that Expo reports as unregistered", async () => {
    const stub = createAdminClient({
      notifications: [notificationFixture()],
      tokens: [pushTokenFixture()],
    });
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);
    expo.sendExpoPushMessages.mockResolvedValue({
      sent: 0,
      failed: 1,
      tickets: [
        {
          status: "error",
          message: "Device not registered",
          details: { error: "DeviceNotRegistered" },
        },
      ],
    });

    const result = await dispatchProductionPushNotifications(productionId);

    expect(result.failed).toBe(1);
    expect(result.removedTokens).toBe(1);
    const removed = stub.deleted.find((entry) => entry.table === "push_tokens");
    expect(removed?.ids).toEqual(["55555555-5555-4555-8555-555555555555"]);
    expect(
      stub.updated.find((entry) => entry.table === "notifications"),
    ).toBeUndefined();
  });

  it("forwards the Expo access token to the transport", async () => {
    const stub = createAdminClient({
      notifications: [notificationFixture()],
      tokens: [pushTokenFixture()],
    });
    admin.getSupabaseAdminClient.mockReturnValue(stub.client);
    admin.getExpoAccessToken.mockReturnValue("expo-token");

    await dispatchProductionPushNotifications(productionId);

    expect(expo.sendExpoPushMessages.mock.calls[0]?.[1]).toMatchObject({
      accessToken: "expo-token",
    });
  });
});
