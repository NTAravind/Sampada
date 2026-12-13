import { moodboardUpdateSchema } from "@sampada/validators";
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
      await service.getMoodboard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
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
    enforceRateLimit(`moodboard:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, moodboardId } = await context.params;
    const input = await readJson(request, moodboardUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateMoodboard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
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
    enforceRateLimit(`moodboard:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, moodboardId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeMoodboard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
      ),
    );
  });
}
