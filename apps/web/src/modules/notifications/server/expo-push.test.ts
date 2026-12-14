import { describe, expect, it, vi } from "vitest";
import {
  ExpoPushTransportError,
  sendExpoPushMessages,
  type ExpoPushMessage,
} from "./expo-push";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const message: ExpoPushMessage = {
  to: "ExponentPushToken[test]",
  title: "Message in #Production talk",
  body: "Call sheet is out.",
  data: { notificationId: "notification-id" },
};

describe("sendExpoPushMessages", () => {
  it("reports an empty batch without touching the network", async () => {
    const fetchImpl = vi.fn();

    const result = await sendExpoPushMessages([], {
      fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
    });

    expect(result).toEqual({ sent: 0, failed: 0, tickets: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts the messages to the Expo endpoint", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: [{ status: "ok", id: "ticket-id" }] }),
    );

    const result = await sendExpoPushMessages([message], {
      accessToken: "expo-token",
      fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
    });

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(0);
    expect(result.tickets[0]).toEqual({ status: "ok", id: "ticket-id" });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer expo-token",
    );
    expect(JSON.parse(String(init.body))).toEqual([message]);
  });

  it("omits the authorization header without an access token", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: [{ status: "ok" }] }),
    );

    await sendExpoPushMessages([message], {
      fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
    });

    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
  });

  it("reports the rejected tickets instead of pretending success", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        data: [
          { status: "ok", id: "ticket-ok" },
          {
            status: "error",
            message: 'Could not find "ExponentPushToken[test]"',
            details: { error: "DeviceNotRegistered" },
          },
        ],
      }),
    );

    const result = await sendExpoPushMessages([message, message], {
      fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
    });

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.tickets[1]).toMatchObject({
      status: "error",
      details: { error: "DeviceNotRegistered" },
    });
  });

  it("raises a transport error for a failed request", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 500));

    await expect(
      sendExpoPushMessages([message], {
        fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
      }),
    ).rejects.toBeInstanceOf(ExpoPushTransportError);
  });

  it("raises a transport error when the request itself is rejected", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        errors: [
          {
            message: "Invalid credentials",
            status: "PUSH_TOO_MANY_EXPERIENCE_IDS",
          },
        ],
      }),
    );

    await expect(
      sendExpoPushMessages([message], {
        fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
      }),
    ).rejects.toThrow("Invalid credentials");
  });

  it("raises a transport error for an unreadable body", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response("not json", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        }),
    );

    await expect(
      sendExpoPushMessages([message], {
        fetchImpl: fetchImpl as unknown as typeof globalThis.fetch,
      }),
    ).rejects.toBeInstanceOf(ExpoPushTransportError);
  });
});
