import { requireApiAuth } from "@/modules/auth/server";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { IdentityService } from "@/modules/identity/server/service";

export async function GET(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const identity = new IdentityService(supabase, user.id, user.email ?? "");
    return apiSuccess(await identity.get());
  });
}
