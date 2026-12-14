import { pushTokenCreateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { readJson } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

/**
 * The push tokens of the caller. The stored token is masked, because the
 * token itself can address the device.
 */
export async function GET(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(await service.listPushTokens());
  });
}

/**
 * Registers the push token of a device. The token belongs to the caller: a
 * device that signs in as another user hands its token over, so the token can
 * never address a device of a different account.
 */
export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`push-token:register:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const input = await readJson(request, pushTokenCreateSchema);
    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(await service.registerPushToken(input), 201);
  });
}
