import { expenseClaimUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; expenseId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, expenseId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getExpenseClaim(
        parseUuid(productionId, "productionId"),
        parseUuid(expenseId, "expenseId"),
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
    enforceRateLimit(`expense:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, expenseId } = await context.params;
    const input = await readJson(request, expenseClaimUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateExpenseClaim(
        parseUuid(productionId, "productionId"),
        parseUuid(expenseId, "expenseId"),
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
    enforceRateLimit(`expense:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, expenseId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeExpenseClaim(
        parseUuid(productionId, "productionId"),
        parseUuid(expenseId, "expenseId"),
      ),
    );
  });
}
