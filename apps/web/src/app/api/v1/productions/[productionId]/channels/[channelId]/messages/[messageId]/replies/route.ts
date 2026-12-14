import { messageCreateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { schedulePushDelivery } from "@/modules/notifications/server/schedule-delivery";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{
    productionId: string;
    channelId: string;
    messageId: string;
  }>;
};

/**
 * The replies of a thread. A thread has exactly two levels: the root message
 * and its replies, so a reply can never carry replies of its own.
 */
export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, channelId, messageId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listMessageReplies(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
        parseUuid(messageId, "messageId"),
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
    enforceRateLimit(`message:reply:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, channelId, messageId } = await context.params;
    const input = await readJson(request, messageCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    const resolvedProductionId = parseUuid(productionId, "productionId");
    const reply = await service.replyToMessage(
      resolvedProductionId,
      parseUuid(channelId, "channelId"),
      parseUuid(messageId, "messageId"),
      input,
    );

    // The reply raised a notification for the other members of the
    // production. The push delivery runs after the response.
    schedulePushDelivery(resolvedProductionId);

    return apiSuccess(reply, 201);
  });
}
