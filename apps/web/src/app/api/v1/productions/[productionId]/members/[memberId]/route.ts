import { memberRoleUpdateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { MemberService } from "@/modules/members/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; memberId: string }>;
};

export async function PATCH(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { productionId, memberId } = await context.params;
    const input = await readJson(request, memberRoleUpdateSchema);
    const service = new MemberService(supabase, user.id);
    return apiSuccess(
      await service.updateRole(
        parseUuid(productionId, "productionId"),
        parseUuid(memberId, "memberId"),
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
    const { productionId, memberId } = await context.params;
    const service = new MemberService(supabase, user.id);
    return apiSuccess(
      await service.remove(
        parseUuid(productionId, "productionId"),
        parseUuid(memberId, "memberId"),
      ),
    );
  });
}
