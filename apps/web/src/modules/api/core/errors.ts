import type { ApiErrorCode } from "@sampada/types";

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: unknown;

  constructor(options: {
    code: ApiErrorCode;
    message: string;
    status: number;
    details?: unknown;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

export function apiSuccess<T>(data: T, status = 200): Response {
  return Response.json({ success: true as const, data }, { status });
}

export function apiFailure(error: ApiError): Response {
  return Response.json(
    {
      success: false as const,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    },
    { status: error.status },
  );
}

function isFrameworkControlFlowError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  return "digest" in error && error.digest === "NEXT_PRERENDER_INTERRUPTED";
}

export async function withApi(
  handler: () => Promise<Response>,
): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      return apiFailure(error);
    }

    if (isFrameworkControlFlowError(error)) {
      throw error;
    }

    console.error("Unhandled API error", error);
    return apiFailure(
      new ApiError({
        code: "INTERNAL_ERROR",
        message: "The server could not complete the request.",
        status: 500,
      }),
    );
  }
}
