import { callSheetDuplicateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readOptionalJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; callSheetId: string }>;
};

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`call-sheet:duplicate:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, callSheetId } = await context.params;
    const input = await readOptionalJson(
      request,
      callSheetDuplicateSchema,
      {},
    );
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.duplicateCallSheet(
        parseUuid(productionId, "productionId"),
        parseUuid(callSheetId, "callSheetId"),
        input,
      ),
      201,
    );
  });
}
