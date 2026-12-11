import { crewMemberUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; crewMemberId: string }>;
};

export async function GET(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, crewMemberId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.getCrewMember(
        parseUuid(productionId, "productionId"),
        parseUuid(crewMemberId, "crewMemberId"),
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
    enforceRateLimit(`crew:update:${user.id}`, {
      limit: 60,
      windowMs: 60_000,
    });
    const { productionId, crewMemberId } = await context.params;
    const input = await readJson(request, crewMemberUpdateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.updateCrewMember(
        parseUuid(productionId, "productionId"),
        parseUuid(crewMemberId, "crewMemberId"),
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
    enforceRateLimit(`crew:delete:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, crewMemberId } = await context.params;
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.removeCrewMember(
        parseUuid(productionId, "productionId"),
        parseUuid(crewMemberId, "crewMemberId"),
      ),
    );
  });
}
