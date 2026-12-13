import { moodboardCardMoveSchema } from "@sampada/validators";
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

/**
 * The drag path. A move only writes the position and the layer of the card, so
 * a drag never rewrites the content of the card. The client sends the version
 * it loaded, and the server rejects a stale move with a conflict.
 */
export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`moodboard-card:move:${user.id}`, {
      limit: 600,
      windowMs: 60_000,
    });
    const { productionId, moodboardId, cardId } = await context.params;
    const input = await readJson(request, moodboardCardMoveSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.moveMoodboardCard(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
        parseUuid(cardId, "cardId"),
        input,
      ),
    );
  });
}
