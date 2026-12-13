import type { PostgrestError } from "@supabase/supabase-js";
import { ApiError } from "./errors";

export class DatabaseError extends Error {
  readonly code: string | null;
  readonly details: unknown;

  constructor(error: PostgrestError) {
    super(error.message);
    this.name = "DatabaseError";
    this.code = error.code;
    this.details = error.details;
  }
}

export function assertDatabaseSuccess(error: PostgrestError | null): void {
  if (error) {
    throw new DatabaseError(error);
  }
}

export function mapDatabaseError(
  error: unknown,
  options: {
    fallbackMessage: string;
    conflictMessage?: string;
    foreignKeyMessage?: string;
  },
): ApiError {
  if (error instanceof DatabaseError) {
    if (error.code === "23505") {
      return new ApiError({
        code: "CONFLICT",
        message: options.conflictMessage ?? "The resource already exists.",
        status: 409,
      });
    }

    if (error.code === "23503") {
      return new ApiError({
        code: "CONFLICT",
        message:
          options.foreignKeyMessage ??
          options.conflictMessage ??
          "The resource already exists.",
        status: 409,
      });
    }

    if (error.code === "23514" || error.code === "22023") {
      return new ApiError({
        code: "VALIDATION_ERROR",
        message: options.fallbackMessage,
        status: 400,
      });
    }

    // 55000 (object_not_in_prerequisite_state) marks a state transition that
    // the current status does not allow, for example approving a claim that
    // has already been reimbursed.
    if (error.code === "55000") {
      return new ApiError({
        code: "CONFLICT",
        message:
          options.conflictMessage ??
          "The resource is not in a state that allows this action.",
        status: 409,
      });
    }

    if (error.code === "P0001") {
      if (error.message.toLowerCase().includes("owner")) {
        return new ApiError({
          code: "CONFLICT",
          message: error.message,
          status: 409,
        });
      }

      return new ApiError({
        code: "FORBIDDEN",
        message: "You do not have permission to perform this action.",
        status: 403,
      });
    }

    if (error.code === "42501") {
      return new ApiError({
        code: "FORBIDDEN",
        message: "You do not have permission to perform this action.",
        status: 403,
      });
    }

    if (error.code === "P0002") {
      return new ApiError({
        code: "NOT_FOUND",
        message: options.fallbackMessage,
        status: 404,
      });
    }
  }

  return new ApiError({
    code: "INTERNAL_ERROR",
    message: options.fallbackMessage,
    status: 500,
  });
}
