import { channelUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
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
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getChannel(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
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
    enforceRateLimit(`channel:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, channelId } = await context.params;
    const input = await readJson(request, channelUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateChannel(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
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
    enforceRateLimit(`channel:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, channelId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeChannel(
        parseUuid(productionId, "productionId"),
        parseUuid(channelId, "channelId"),
      ),
    );
  });
}
