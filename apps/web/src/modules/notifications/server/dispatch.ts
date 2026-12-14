import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import {
  getExpoAccessToken,
  getSupabaseAdminClient,
} from "@/modules/notifications/server/admin";
import {
  sendExpoPushMessages,
  type ExpoPushMessage,
} from "@/modules/notifications/server/expo-push";

type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
type NotificationPreferenceRow =
  Database["public"]["Tables"]["notification_preferences"]["Row"];
type PushTokenRow = Database["public"]["Tables"]["push_tokens"]["Row"];

/** The Expo push service accepts at most 100 messages per request. */
const EXPO_BATCH_SIZE = 100;

/** The number of notifications a single dispatch reads. */
const DISPATCH_LIMIT = 200;

export interface PushDispatchResult {
  /** The number of notifications the dispatch considered. */
  dispatched: number;
  /** The number of push messages Expo accepted. */
  sent: number;
  /** The number of push messages Expo rejected. */
  failed: number;
  /** The number of notifications without a device or without the push preference. */
  skipped: number;
  /** The number of push tokens that Expo reported as unregistered. */
  removedTokens: number;
  /** Set when the dispatch could not run at all. */
  reason?: string;
}

export interface PushDispatchOptions {
  /** The fetch implementation, so the transport can be tested. */
  fetchImpl?: typeof globalThis.fetch;
}

/**
 * Delivers the pending push notifications of a production.
 *
 * A notification is pending until Expo accepted it. The preferences are read
 * here, so a member that turned the push notifications off is skipped, and a
 * token that Expo reports as unregistered is removed instead of being retried
 * forever.
 */
export async function dispatchProductionPushNotifications(
  productionId: string,
  options: PushDispatchOptions = {},
): Promise<PushDispatchResult> {
  const empty: PushDispatchResult = {
    dispatched: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    removedTokens: 0,
  };

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      ...empty,
      reason:
        "Push delivery is not configured on this server. Set SUPABASE_SERVICE_ROLE_KEY to enable it.",
    };
  }

  const { data: notificationRows, error: notificationError } = await admin
    .from("notifications")
    .select("*")
    .eq("production_id", productionId)
    .is("pushed_at", null)
    .order("created_at", { ascending: true })
    .limit(DISPATCH_LIMIT);

  if (notificationError) {
    throw notificationError;
  }

  const notifications = (notificationRows ?? []) as NotificationRow[];
  if (notifications.length === 0) {
    return empty;
  }

  const recipientIds = [
    ...new Set(notifications.map((notification) => notification.recipient_id)),
  ];

  const { data: preferenceRows } = await admin
    .from("notification_preferences")
    .select("*")
    .eq("production_id", productionId)
    .in("user_id", recipientIds);

  const { data: tokenRows } = await admin
    .from("push_tokens")
    .select("*")
    .in("user_id", recipientIds);

  const preferencesByUser = new Map<string, NotificationPreferenceRow>();
  for (const preference of (preferenceRows ??
    []) as NotificationPreferenceRow[]) {
    preferencesByUser.set(preference.user_id, preference);
  }

  const tokensByUser = new Map<string, PushTokenRow[]>();
  for (const token of (tokenRows ?? []) as PushTokenRow[]) {
    const existing = tokensByUser.get(token.user_id) ?? [];
    existing.push(token);
    tokensByUser.set(token.user_id, existing);
  }

  const messages: ExpoPushMessage[] = [];
  /** The notification each message belongs to. */
  const notificationIdsByMessage: string[] = [];
  const tokenIdsByMessage: string[] = [];
  let skipped = 0;

  for (const notification of notifications) {
    const preference = preferencesByUser.get(notification.recipient_id);
    if (preference && !preference.push_notifications) {
      skipped += 1;
      continue;
    }

    const tokens = tokensByUser.get(notification.recipient_id) ?? [];
    if (tokens.length === 0) {
      skipped += 1;
      continue;
    }

    for (const token of tokens) {
      messages.push({
        to: token.token,
        title: notification.title,
        body: notification.body,
        data: {
          notificationId: notification.id,
          productionId: notification.production_id,
          kind: notification.kind,
        },
      });
      notificationIdsByMessage.push(notification.id);
      tokenIdsByMessage.push(token.id);
    }
  }

  if (messages.length === 0) {
    return { ...empty, dispatched: notifications.length, skipped };
  }

  const accessToken = getExpoAccessToken();
  let sent = 0;
  let failed = 0;
  const deadTokenIds = new Set<string>();
  const deliveredNotificationIds = new Set<string>();

  for (let offset = 0; offset < messages.length; offset += EXPO_BATCH_SIZE) {
    const batch = messages.slice(offset, offset + EXPO_BATCH_SIZE);
    const batchNotificationIds = notificationIdsByMessage.slice(
      offset,
      offset + EXPO_BATCH_SIZE,
    );
    const batchTokenIds = tokenIdsByMessage.slice(
      offset,
      offset + EXPO_BATCH_SIZE,
    );

    const result = await sendExpoPushMessages(batch, {
      accessToken,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    });

    sent += result.sent;
    failed += result.failed;

    result.tickets.forEach((ticket, index) => {
      const notificationId = batchNotificationIds[index];
      const tokenId = batchTokenIds[index];
      if (!notificationId || !tokenId) {
        return;
      }
      if (ticket.status === "ok") {
        deliveredNotificationIds.add(notificationId);
        return;
      }
      if (ticket.details?.error === "DeviceNotRegistered") {
        deadTokenIds.add(tokenId);
      }
    });
  }

  if (deliveredNotificationIds.size > 0) {
    await admin
      .from("notifications")
      .update({ pushed_at: new Date().toISOString() })
      .in("id", [...deliveredNotificationIds]);
  }

  if (deadTokenIds.size > 0) {
    await admin
      .from("push_tokens")
      .delete()
      .in("id", [...deadTokenIds]);
  }

  return {
    dispatched: notifications.length,
    sent,
    failed,
    skipped,
    removedTokens: deadTokenIds.size,
  };
}
