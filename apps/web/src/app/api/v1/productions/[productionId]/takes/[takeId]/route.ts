import { takeUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; takeId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, takeId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getTake(
        parseUuid(productionId, "productionId"),
        parseUuid(takeId, "takeId"),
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
    enforceRateLimit(`take:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, takeId } = await context.params;
    const input = await readJson(request, takeUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateTake(
        parseUuid(productionId, "productionId"),
        parseUuid(takeId, "takeId"),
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
    enforceRateLimit(`take:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, takeId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeTake(
        parseUuid(productionId, "productionId"),
        parseUuid(takeId, "takeId"),
      ),
    );
  });
}
