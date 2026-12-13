import {
  EXPENSE_RECEIPT_MAX_SIZE_BYTES,
  EXPENSE_RECEIPT_MIME_TYPES,
  type ExpenseReceiptMimeType,
} from "@sampada/types";
import { ApiError, apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; expenseId: string }>;
};

function isExpenseReceiptMimeType(
  value: string,
): value is ExpenseReceiptMimeType {
  return EXPENSE_RECEIPT_MIME_TYPES.some((mimeType) => mimeType === value);
}

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`expense:receipt:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, expenseId } = await context.params;

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The request body must be valid multipart form data.",
        status: 400,
      });
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "A receipt file is required.",
        status: 400,
      });
    }
    if (!isExpenseReceiptMimeType(file.type)) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message:
          "The receipt must be a JPEG, PNG, WebP image, or a PDF document.",
        status: 400,
      });
    }
    if (file.size > EXPENSE_RECEIPT_MAX_SIZE_BYTES) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The receipt must not exceed 5 MB.",
        status: 400,
      });
    }

    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.uploadExpenseReceipt(
        parseUuid(productionId, "productionId"),
        parseUuid(expenseId, "expenseId"),
        file,
      ),
    );
  });
}
