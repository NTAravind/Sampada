import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError } from "./errors";
import {
  parseUuid,
  readJson,
  readOptionalJson,
  readPagination,
} from "./request";

describe("API request validation", () => {
  it("parses a valid JSON body", async () => {
    const request = new Request("http://localhost/api/v1/test", {
      method: "POST",
      body: JSON.stringify({ name: "Production" }),
      headers: { "Content-Type": "application/json" },
    });

    await expect(
      readJson(request, z.object({ name: z.string() })),
    ).resolves.toEqual({ name: "Production" });
  });

  it("rejects malformed JSON with a safe validation error", async () => {
    const request = new Request("http://localhost/api/v1/test", {
      method: "POST",
      body: "not-json",
    });

    await expect(readJson(request, z.object({}))).rejects.toMatchObject({
      name: "ApiError",
      code: "VALIDATION_ERROR",
      status: 400,
    });
  });

  it("uses the default value for an omitted optional JSON body", async () => {
    const request = new Request("http://localhost/api/v1/test", {
      method: "POST",
    });

    await expect(
      readOptionalJson(
        request,
        z.object({ fallback: z.boolean() }).strict(),
        { fallback: true },
      ),
    ).resolves.toEqual({ fallback: true });
  });

  it("validates a present optional JSON body", async () => {
    const request = new Request("http://localhost/api/v1/test", {
      method: "POST",
      body: JSON.stringify({ dayLabel: "Day 2" }),
    });

    await expect(
      readOptionalJson(
        request,
        z.object({ dayLabel: z.string() }).strict(),
        { dayLabel: "Day 1" },
      ),
    ).resolves.toEqual({ dayLabel: "Day 2" });
  });

  it("applies pagination defaults", () => {
    const request = new Request("http://localhost/api/v1/test");
    expect(readPagination(request)).toEqual({ page: 1, pageSize: 25 });
  });

  it("rejects invalid pagination and UUID values", () => {
    const request = new Request(
      "http://localhost/api/v1/test?page=0&pageSize=101",
    );

    expect(() => readPagination(request)).toThrow(ApiError);
    expect(() => parseUuid("not-a-uuid", "productionId")).toThrow(ApiError);
  });
});
