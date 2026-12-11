import { acceptInvitationSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { InvitationService } from "@/modules/invitations/server/service";

export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`invitation:accept:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const input = await readJson(request, acceptInvitationSchema);
    const service = new InvitationService(supabase, user.id);
    return apiSuccess(await service.accept(input.token));
  });
}
