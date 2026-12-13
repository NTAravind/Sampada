import { editEntryUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; entryId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, entryId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getEditEntry(
        parseUuid(productionId, "productionId"),
        parseUuid(entryId, "entryId"),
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
    enforceRateLimit(`edit-entry:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, entryId } = await context.params;
    const input = await readJson(request, editEntryUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateEditEntry(
        parseUuid(productionId, "productionId"),
        parseUuid(entryId, "entryId"),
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
    enforceRateLimit(`edit-entry:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, entryId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeEditEntry(
        parseUuid(productionId, "productionId"),
        parseUuid(entryId, "entryId"),
      ),
    );
  });
}
