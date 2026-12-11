import { productionCreateSchema } from "@sampada/validators";
import { apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { readJson, readPagination } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionService } from "@/modules/productions/server/service";

export async function GET(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    const { page, pageSize } = readPagination(request);
    const service = new ProductionService(supabase, user.id);
    return apiSuccess(await service.list(page, pageSize));
  });
}

export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`production:create:${user.id}`, {
      limit: 10,
      windowMs: 60_000,
    });
    const input = await readJson(request, productionCreateSchema);
    const service = new ProductionService(supabase, user.id);
    return apiSuccess(await service.create(input), 201);
  });
}
