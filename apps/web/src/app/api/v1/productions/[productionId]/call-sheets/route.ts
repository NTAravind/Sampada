import {
  callSheetCreateSchema,
  callSheetListQuerySchema,
} from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson, readQuery } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId } = await context.params;
    const input = readQuery(request, callSheetListQuerySchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.listCallSheets(
        parseUuid(productionId, "productionId"),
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
    enforceRateLimit(`call-sheet:create:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const input = await readJson(request, callSheetCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.createCallSheet(
        parseUuid(productionId, "productionId"),
        input,
      ),
      201,
    );
  });
}
