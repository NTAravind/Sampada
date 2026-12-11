import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { parseUuid, readPagination } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { MemberService } from "@/modules/members/server/service";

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
    const { page, pageSize } = readPagination(request);
    const service = new MemberService(supabase, user.id);
    return apiSuccess(
      await service.list(
        parseUuid(productionId, "productionId"),
        page,
        pageSize,
      ),
    );
  });
}
