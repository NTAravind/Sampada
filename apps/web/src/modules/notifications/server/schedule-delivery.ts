import "server-only";

import { after } from "next/server";
import { dispatchProductionPushNotifications } from "@/modules/notifications/server/dispatch";

/**
 * Schedules the push delivery of a production after the response.
 *
 * The `after` hook of Next.js needs a request scope. A route handler that is
 * invoked outside the Next.js server — the local integration suite calls the
 * route handlers directly — has no scope, so the delivery runs inline there
 * instead. The delivery is best-effort in both cases: the durable path is the
 * push-dispatch route, which a scheduler calls after every mutation.
 */
export function schedulePushDelivery(productionId: string): void {
  const deliver = async () => {
    try {
      await dispatchProductionPushNotifications(productionId);
    } catch (dispatchError) {
      console.error("The push delivery failed", dispatchError);
    }
  };

  try {
    after(deliver);
  } catch {
    void deliver();
  }
}
