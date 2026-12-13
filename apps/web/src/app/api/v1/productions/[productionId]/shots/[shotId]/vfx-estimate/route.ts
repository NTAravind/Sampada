import { shotVfxEstimateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; shotId: string }>;
};

export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`budget:vfx-estimate:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, shotId } = await context.params;
    const input = await readJson(request, shotVfxEstimateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.setShotVfxEstimate(
        parseUuid(productionId, "productionId"),
        parseUuid(shotId, "shotId"),
        input,
      ),
    );
  });
}
