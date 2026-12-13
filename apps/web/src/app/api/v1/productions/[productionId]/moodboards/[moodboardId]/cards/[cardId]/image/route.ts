import {
  MOODBOARD_IMAGE_MAX_SIZE_BYTES,
  MOODBOARD_IMAGE_MIME_TYPES,
  type MoodboardImageMimeType,
} from "@sampada/types";
import { ApiError, apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{
    productionId: string;
    moodboardId: string;
    cardId: string;
  }>;
};

function isMoodboardImageMimeType(
  value: string,
): value is MoodboardImageMimeType {
  return MOODBOARD_IMAGE_MIME_TYPES.some((mimeType) => mimeType === value);
}

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`moodboard-card:image:${user.id}`, {
      limit: 30,
      windowMs: 60_000,
    });
    const { productionId, moodboardId, cardId } = await context.params;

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
        message: "An image file is required.",
        status: 400,
      });
    }
    if (!isMoodboardImageMimeType(file.type)) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The moodboard image must be a JPEG, PNG, or WebP image.",
        status: 400,
      });
    }
    if (file.size > MOODBOARD_IMAGE_MAX_SIZE_BYTES) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The moodboard image must not exceed 5 MB.",
        status: 400,
      });
    }

    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.uploadMoodboardCardImage(
        parseUuid(productionId, "productionId"),
        parseUuid(moodboardId, "moodboardId"),
        parseUuid(cardId, "cardId"),
        file,
      ),
    );
  });
}
