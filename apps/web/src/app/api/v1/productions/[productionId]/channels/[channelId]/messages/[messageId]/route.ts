import { messageUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{
    productionId: string;
    channelId: string;
    messageId: string;
  }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, channelId, messageId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getMessage(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
        parseUuid(messageId, "messageId"),
      ),
    );
  });
}

/**
 * Only the author of a message can change it. The database resolves the
 * author from the row, so the API never accepts a caller-supplied author.
 */
export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`message:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, channelId, messageId } = await context.params;
    const input = await readJson(request, messageUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateMessage(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
        parseUuid(messageId, "messageId"),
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
    enforceRateLimit(`message:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, channelId, messageId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeMessage(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
        parseUuid(messageId, "messageId"),
      ),
    );
  });
}
