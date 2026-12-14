import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

/** The number of unread notifications of the caller in the production. */
export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess({
      unreadCount: await service.countUnreadNotifications(
        parseUuid(productionId, "productionId"),
      ),
    });
  });
}
