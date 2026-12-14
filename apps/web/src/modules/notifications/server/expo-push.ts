import "server-only";

/**
 * The Expo push service.
 *
 * The module talks to the real Expo push endpoint. It never pretends that a
 * message was delivered: every ticket that Expo rejects is reported back to
 * the caller, and a transport failure is raised as an error.
 */

const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

export interface ExpoPushMessage {
  /** The Expo push token of the device. */
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  sound?: string;
  priority?: "default" | "high";
  channelId?: string;
}

export interface ExpoPushTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

export interface ExpoPushResult {
  /** The number of tickets Expo accepted. */
  sent: number;
  /** The number of tickets Expo rejected. */
  failed: number;
  tickets: ExpoPushTicket[];
}

export class ExpoPushTransportError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ExpoPushTransportError";
    this.status = status;
  }
}

export interface ExpoPushOptions {
  /** The Expo access token. Without it Expo uses the project's own credentials. */
  accessToken?: string | undefined;
  /** The fetch implementation, so the transport can be tested. */
  fetchImpl?: typeof globalThis.fetch;
}

/**
 * Sends the messages to the Expo push service.
 *
 * The result reports the ticket of every message, so a caller can mark only
 * the notifications that Expo accepted as pushed.
 */
export async function sendExpoPushMessages(
  messages: ExpoPushMessage[],
  options: ExpoPushOptions = {},
): Promise<ExpoPushResult> {
  if (messages.length === 0) {
    return { sent: 0, failed: 0, tickets: [] };
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  const response = await fetchImpl(EXPO_PUSH_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify(messages),
  });

  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    throw new ExpoPushTransportError(
      `The Expo push service answered with ${response.status}.`,
      response.status,
    );
  }

  if (payload === null || typeof payload !== "object") {
    throw new ExpoPushTransportError(
      "The Expo push service answered with an unreadable body.",
      response.status,
    );
  }

  const body = payload as {
    data?: unknown;
    errors?: Array<{ message?: string; status?: string }>;
  };

  // The endpoint answers with a top-level `errors` array when the request
  // itself was rejected.
  if (Array.isArray(body.errors)) {
    const message =
      body.errors
        .map((entry) => entry.message)
        .filter((entry): entry is string => typeof entry === "string")
        .join(" ") || "The Expo push service rejected the request.";
    throw new ExpoPushTransportError(message, response.status);
  }

  const rawTickets = Array.isArray(body.data) ? body.data : [];
  const tickets: ExpoPushTicket[] = rawTickets.map((entry) => {
    const ticket = (entry ?? {}) as {
      status?: string;
      id?: string;
      message?: string;
      details?: { error?: string };
    };
    return {
      status: ticket.status === "error" ? "error" : "ok",
      ...(ticket.id ? { id: ticket.id } : {}),
      ...(ticket.message ? { message: ticket.message } : {}),
      ...(ticket.details ? { details: ticket.details } : {}),
    };
  });

  const sent = tickets.filter((ticket) => ticket.status === "ok").length;

  return {
    sent,
    failed: tickets.length - sent,
    tickets,
  };
}
