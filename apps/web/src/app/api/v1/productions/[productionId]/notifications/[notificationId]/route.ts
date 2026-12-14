import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; notificationId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, notificationId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getNotification(
        parseUuid(productionId, "productionId"),
        parseUuid(notificationId, "notificationId"),
      ),
    );
  });
}

/**
 * Marks a notification of the inbox of the caller as read. The database
 * resolves the recipient from the stored row, so a caller can only change a
 * notification of their own inbox.
 */
export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`notification:read:${user.id}`, {
      limit: 240,
      windowMs: 60_000,
    });
    const { productionId, notificationId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.markNotificationRead(
        parseUuid(productionId, "productionId"),
        parseUuid(notificationId, "notificationId"),
      ),
    );
  });
}
