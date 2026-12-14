import {
  unitAlertCreateSchema,
  unitAlertListQuerySchema,
} from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson, readQuery } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { schedulePushDelivery } from "@/modules/notifications/server/schedule-delivery";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

/** The unit alerts of the production. Every member can read them. */
export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const input = readQuery(request, unitAlertListQuerySchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listUnitAlerts(
        parseUuid(productionId, "productionId"),
        input,
      ),
    );
  });
}

/**
 * Broadcasts a unit-wide alert. Sending an alert needs `alerts.manage`, which
 * only an owner and a producer hold.
 */
export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`unit-alert:create:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const input = await readJson(request, unitAlertCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    const resolvedProductionId = parseUuid(productionId, "productionId");
    const alert = await service.createUnitAlert(resolvedProductionId, input);

    // The alert raised a notification for the other members of the
    // production. The push delivery runs after the response.
    schedulePushDelivery(resolvedProductionId);

    return apiSuccess(alert, 201);
  });
}
