import { describe, expect, it } from "vitest";
import { ApiError, apiFailure, apiSuccess, withApi } from "./errors";

describe("API response envelopes", () => {
  it("wraps successful data", async () => {
    const response = apiSuccess({ id: "production-id" }, 201);
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: { id: "production-id" },
    });
  });

  it("wraps errors without exposing implementation details", async () => {
    const response = apiFailure(
      new ApiError({
        code: "FORBIDDEN",
        message: "Access denied.",
        status: 403,
      }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: { code: "FORBIDDEN", message: "Access denied." },
    });
  });

  it("rethrows Next.js prerender control-flow errors", async () => {
    const controlFlowError = Object.assign(new Error("prerender bailout"), {
      digest: "NEXT_PRERENDER_INTERRUPTED",
    });

    await expect(
      withApi(async () => {
        throw controlFlowError;
      }),
    ).rejects.toBe(controlFlowError);
  });

  it("converts unexpected exceptions to internal errors", async () => {
    const response = await withApi(async () => {
      throw new Error("internal stack detail");
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The server could not complete the request.",
      },
    });
  });
});
