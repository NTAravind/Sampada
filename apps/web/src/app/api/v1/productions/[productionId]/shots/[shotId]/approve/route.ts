import { shotApprovalSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; shotId: string }>;
};

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`shot:approve:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, shotId } = await context.params;
    const input = await readJson(request, shotApprovalSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.approveShot(
        parseUuid(productionId, "productionId"),
        parseUuid(shotId, "shotId"),
        input,
      ),
    );
  });
}
