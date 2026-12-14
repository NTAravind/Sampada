import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ pushTokenId: string }>;
};

/**
 * Removes a push token of the caller. The database resolves the owner from the
 * stored row, so a caller can only remove a token of their own devices.
 */
export async function DELETE(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`push-token:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { pushTokenId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.deletePushToken(parseUuid(pushTokenId, "pushTokenId")),
    );
  });
}
