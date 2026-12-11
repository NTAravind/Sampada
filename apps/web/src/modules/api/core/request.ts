import { paginationSchema } from "@sampada/validators";
import { z } from "zod";
import { ApiError } from "./errors";

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: "The request body must be valid JSON.",
      status: 400,
    });
  }

  return parseJsonBody(body, schema);
}

export async function readOptionalJson<T>(
  request: Request,
  schema: z.ZodType<T>,
  defaultValue: T,
): Promise<T> {
  const contentLength = request.headers.get("content-length");

  if (contentLength === "0") {
    return defaultValue;
  }

  const rawBody = await request.text();
  if (rawBody.trim() === "") {
    return defaultValue;
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: "The request body must be valid JSON.",
      status: 400,
    });
  }

  return parseJsonBody(body, schema);
}

function parseJsonBody<T>(body: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: "The request payload is invalid.",
      status: 400,
      details: parsed.error.flatten(),
    });
  }

  return parsed.data;
}

export function readQuery<T>(
  request: Request,
  schema: z.ZodType<T, unknown>,
): T {
  const searchParams = new URL(request.url).searchParams;
  const query = Object.fromEntries(searchParams.entries());
  const parsed = schema.safeParse(query);

  if (!parsed.success) {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: "Query parameters are invalid.",
      status: 400,
      details: parsed.error.flatten(),
    });
  }

  return parsed.data;
}

export function readPagination(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const parsed = paginationSchema.safeParse({
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });

  if (!parsed.success) {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: "Pagination parameters are invalid.",
      status: 400,
      details: parsed.error.flatten(),
    });
  }

  return parsed.data;
}

export function parseUuid(value: string, fieldName = "id"): string {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) {
    throw new ApiError({
      code: "VALIDATION_ERROR",
      message: `${fieldName} must be a valid UUID.`,
      status: 400,
    });
  }

  return parsed.data;
}
