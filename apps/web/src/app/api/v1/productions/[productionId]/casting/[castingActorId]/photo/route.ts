import {
  CASTING_PHOTO_MAX_SIZE_BYTES,
  CASTING_PHOTO_MIME_TYPES,
  type CastingPhotoMimeType,
} from "@sampada/types";
import { ApiError, apiSuccess, withApi } from "@/modules/api/core/errors";
import { enforceRateLimit } from "@/modules/api/core/rate-limit";
import { parseUuid } from "@/modules/api/core/request";
import { requireApiAuth } from "@/modules/auth/server";
import { ProductionManagementService } from "@/modules/production-management/server/service";

type RouteParams = {
  params: Promise<{ productionId: string; castingActorId: string }>;
};

function isCastingPhotoMimeType(value: string): value is CastingPhotoMimeType {
  return CASTING_PHOTO_MIME_TYPES.some((mimeType) => mimeType === value);
}

export async function POST(
  request: Request,
  context: RouteParams,
): Promise<Response> {
  return withApi(async () => {
    const { user, supabase } = await requireApiAuth(request);
    enforceRateLimit(`casting:photo:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    const { productionId, castingActorId } = await context.params;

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
        message: "A casting photo file is required.",
        status: 400,
      });
    }
    if (!isCastingPhotoMimeType(file.type)) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The casting photo must be a JPEG, PNG, or WebP image.",
        status: 400,
      });
    }
    if (file.size > CASTING_PHOTO_MAX_SIZE_BYTES) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        message: "The casting photo must not exceed 5 MB.",
        status: 400,
      });
    }

    const service = new ProductionManagementService(supabase, user.id);
    return apiSuccess(
      await service.uploadCastingPhoto(
        parseUuid(productionId, "productionId"),
        parseUuid(castingActorId, "castingActorId"),
        file,
      ),
    );
  });
}
