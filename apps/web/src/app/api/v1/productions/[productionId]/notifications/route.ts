import { notificationListQuerySchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { parseUuid, readQuery } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

/**
 * The notification inbox of the caller. The inbox belongs to the caller, so
 * the route never accepts a recipient: the database resolves it from the
 * session.
 */
export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const input = readQuery(request, notificationListQuerySchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listNotifications(
        parseUuid(productionId, "productionId"),
        input,
      ),
    );
  });
}
