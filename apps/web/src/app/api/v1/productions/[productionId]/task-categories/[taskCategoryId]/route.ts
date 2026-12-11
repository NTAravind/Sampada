import { taskCategoryUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; taskCategoryId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, taskCategoryId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getTaskCategory(
        parseUuid(productionId, "productionId"),
        parseUuid(taskCategoryId, "taskCategoryId"),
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
    enforceRateLimit(`task-category:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, taskCategoryId } = await context.params;
    const input = await readJson(request, taskCategoryUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateTaskCategory(
        parseUuid(productionId, "productionId"),
        parseUuid(taskCategoryId, "taskCategoryId"),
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
    enforceRateLimit(`task-category:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, taskCategoryId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeTaskCategory(
        parseUuid(productionId, "productionId"),
        parseUuid(taskCategoryId, "taskCategoryId"),
      ),
    );
  });
}
