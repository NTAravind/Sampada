import { ApiError, apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { dispatchProductionPushNotifications } from "@/modules/notifications/server/dispatch";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

/**
 * Delivers the pending push notifications of the production.
 *
 * The route is the durable path for the delivery: a scheduler can call it
 * after every mutation, and it reports what Expo accepted. Without the
 * server-side push configuration it answers with `503` instead of pretending
 * that the notifications were delivered.
 */
export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`notification:push-dispatch:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const resolvedProductionId = parseUuid(productionId, "productionId");
    const service = new ProductionManagementService(supabase, user.id);
    await service.countUnreadNotifications(resolvedProductionId);

    const result =
      await dispatchProductionPushNotifications(resolvedProductionId);

    if (result.reason) {
      throw new ApiError({
        code: "CONFIGURATION_ERROR",
        message: result.reason,
        status: 503,
      });
    }

    return apiSuccess(result);
  });
}
