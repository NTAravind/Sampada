import { sceneUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; sceneId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, sceneId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getScene(
        parseUuid(productionId, "productionId"),
        parseUuid(sceneId, "sceneId"),
      ),
    );
  });
}

export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`scene:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, sceneId } = await context.params;
    const input = await readJson(request, sceneUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateScene(
        parseUuid(productionId, "productionId"),
        parseUuid(sceneId, "sceneId"),
        input,
      ),
    );
  });
}

export async function DELETE(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`scene:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, sceneId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeScene(
        parseUuid(productionId, "productionId"),
        parseUuid(sceneId, "sceneId"),
      ),
    );
  });
}
