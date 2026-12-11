import { sceneCreateSchema, sceneListQuerySchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson, readQuery } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const input = readQuery(request, sceneListQuerySchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listScenes(parseUuid(productionId, "productionId"), input),
    );
  });
}

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`scene:create:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const input = await readJson(request, sceneCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.createScene(parseUuid(productionId, "productionId"), input),
      201,
    );
  });
}
