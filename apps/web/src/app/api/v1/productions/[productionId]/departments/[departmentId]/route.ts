import { departmentUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; departmentId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, departmentId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    const department = await service.getDepartment(
      parseUuid(productionId, "productionId"),
      parseUuid(departmentId, "departmentId"),
    );
    return apiSuccess(department);
  });
}

export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`department:update:${user.id}`, {
      limit: 120,
      windowMs: 60_000,
    });
    const { productionId, departmentId } = await context.params;
    const input = await readJson(request, departmentUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateDepartment(
        parseUuid(productionId, "productionId"),
        parseUuid(departmentId, "departmentId"),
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
    enforceRateLimit(`department:delete:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, departmentId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeDepartment(
        parseUuid(productionId, "productionId"),
        parseUuid(departmentId, "departmentId"),
      ),
    );
  });
}
