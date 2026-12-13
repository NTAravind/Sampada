import { moodboardCardUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{
    productionId: string;
    moodboardId: string;
    cardId: string;
  }>;
};

export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`moodboard-card:update:${user.id}`, {
      limit: 240,
      windowMs: 60_000,
    });
    const { productionId, moodboardId, cardId } = await context.params;
    const input = await readJson(request, moodboardCardUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateMoodboardCard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
        parseUuid(cardId, "cardId"),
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
    enforceRateLimit(`moodboard-card:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, moodboardId, cardId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeMoodboardCard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
        parseUuid(cardId, "cardId"),
      ),
    );
  });
}
