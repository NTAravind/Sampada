import { notificationPreferenceUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

/**
 * The preferences of the caller. The route never accepts a user: the
 * preferences belong to the authenticated caller.
 */
export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getNotificationPreferences(
        parseUuid(productionId, "productionId"),
      ),
    );
  });
}

/**
 * The preferences of the caller. The route never accepts a user: the
 * preferences belong to the authenticated caller.
 */
export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`notification-preferences:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const input = await readJson(request, notificationPreferenceUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateNotificationPreferences(
        parseUuid(productionId, "productionId"),
        input,
      ),
    );
  });
}
