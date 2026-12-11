import { castingActorUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; castingActorId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, castingActorId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getCastingActor(
        parseUuid(productionId, "productionId"),
        parseUuid(castingActorId, "castingActorId"),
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
    enforceRateLimit(`casting:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, castingActorId } = await context.params;
    const input = await readJson(request, castingActorUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateCastingActor(
        parseUuid(productionId, "productionId"),
        parseUuid(castingActorId, "castingActorId"),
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
    enforceRateLimit(`casting:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, castingActorId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeCastingActor(
        parseUuid(productionId, "productionId"),
        parseUuid(castingActorId, "castingActorId"),
      ),
    );
  });
}
