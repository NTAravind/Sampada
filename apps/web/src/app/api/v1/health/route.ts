import { apiSuccess } from "@/modules/api/core/errors";

export async function GET(): Promise<Response> {
  return apiSuccess({ status: "ok" as const, version: "1.0.0" });
}
