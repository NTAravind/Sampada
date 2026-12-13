import { withApi } from "@/modules/api/core/errors";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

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
    const service = new ProductionManagementService(supabase, user.id);
    const summary = await service.buildEditSummary(
      parseUuid(productionId, "productionId"),
      "csv",
    );

    return new Response(summary.body, {
      status: 200,
      headers: {
        "Content-Type": summary.contentType,
        "Content-Disposition": `attachment; filename="${summary.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
