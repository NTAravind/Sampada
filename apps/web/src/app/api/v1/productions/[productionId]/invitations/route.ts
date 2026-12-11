import { invitationCreateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid, readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { InvitationService } from "@/modules/invitations/server/service";

type RouteParams = {
  params: Promise<{ productionId: string }>;
};

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`invitation:create:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    const { productionId } = await context.params;
    const input = await readJson(request, invitationCreateSchema);
    const service = new InvitationService(supabase, user.id);
    return apiSuccess(
      await service.create(parseUuid(productionId, "productionId"), input),
      201,
    );
  });
}
