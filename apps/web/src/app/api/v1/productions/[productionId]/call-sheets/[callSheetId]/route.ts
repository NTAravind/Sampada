import { callSheetUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; callSheetId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, callSheetId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getCallSheet(
        parseUuid(productionId, "productionId"),
        parseUuid(callSheetId, "callSheetId"),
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
    enforceRateLimit(`call-sheet:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, callSheetId } = await context.params;
    const input = await readJson(request, callSheetUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateCallSheet(
        parseUuid(productionId, "productionId"),
        parseUuid(callSheetId, "callSheetId"),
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
    enforceRateLimit(`call-sheet:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, callSheetId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeCallSheet(
        parseUuid(productionId, "productionId"),
        parseUuid(callSheetId, "callSheetId"),
      ),
    );
  });
}
