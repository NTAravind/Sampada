import {
  messageCreateSchema,
  messageListQuerySchema,
} from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson, readQuery } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { schedulePushDelivery } from "@/modules/notifications/server/schedule-delivery";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; channelId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, channelId } = await context.params;
    const input = readQuery(request, messageListQuerySchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listMessages(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
        input,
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
    enforceRateLimit(`message:create:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, channelId } = await context.params;
    const input = await readJson(request, messageCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    const resolvedProductionId = parseUuid(productionId, "productionId");
    const message = await service.createMessage(
      resolvedProductionId,
      parseUuid(channelId, "channelId"),
      input,
    );

    // The message raised a notification for the other members of the
    // production. The push delivery runs after the response, so a slow push
    // service never delays the post.
    schedulePushDelivery(resolvedProductionId);

    return apiSuccess(message, 201);
  });
}
