import { moodboardCardCreateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; moodboardId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, moodboardId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listMoodboardCards(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
      ),
    );
  });
}

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`moodboard-card:create:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, moodboardId } = await context.params;
    const input = await readJson(request, moodboardCardCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.createMoodboardCard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
        input,
      ),
      201,
    );
  });
}
