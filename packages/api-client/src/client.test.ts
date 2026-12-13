import { describe, expect, it, vi } from "vitest";
import { createSampadaClient, SampadaApiError } from "./client";

describe("createSampadaClient", () => {
  it("adds the bearer token and unwraps successful data", async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "11111111-1111-1111-1111-111111111111",
            name: "Test Production",
            slug: "test-production",
            logline: null,
            status: "ACTIVE",
            createdBy: "22222222-2222-2222-2222-222222222222",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            role: "OWNER",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const client = createSampadaClient({
      baseUrl: "https://example.test/api/v1",
      getAccessToken: async () => "access-token",
      fetch: fetchMock,
    });

    const production = await client.productions.create({
      name: "Test Production",
    });

    expect(production.name).toBe("Test Production");
    const request = fetchMock.mock.calls[0];
    expect(request?.[0]).toBe("https://example.test/api/v1/productions");
    expect(new Headers(request?.[1]?.headers).get("Authorization")).toBe(
      "Bearer access-token",
    );
  });

  it("throws a typed API error for an error envelope", async () => {
    const client = createSampadaClient({
      baseUrl: "https://example.test/api/v1",
      getAccessToken: async () => "access-token",
      fetch: vi.fn<typeof globalThis.fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "FORBIDDEN", message: "Access denied." },
          }),
          { status: 403 },
        ),
      ),
    });

    await expect(client.me.get()).rejects.toMatchObject({
      name: "SampadaApiError",
      code: "FORBIDDEN",
      status: 403,
      message: "Access denied.",
    });
  });

  it("rejects authenticated requests when no token is available", async () => {
    const client = createSampadaClient({
      baseUrl: "https://example.test/api/v1",
      getAccessToken: async () => null,
      fetch: vi.fn<typeof globalThis.fetch>(),
    });

    const error = await client.me.get().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(SampadaApiError);
    expect((error as SampadaApiError).code).toBe("UNAUTHENTICATED");
  });

  it("encodes production-management filters", async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [],
            pageInfo: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const client = createSampadaClient({
      baseUrl: "https://example.test/api/v1",
      getAccessToken: async () => "access-token",
      fetch: fetchMock,
    });

    await client.tasks.list("production-id", {
      status: "IN_PROGRESS",
      search: "camera blocking",
      page: 2,
    });

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/api/v1/productions/production-id/tasks");
    expect(url.searchParams.get("status")).toBe("IN_PROGRESS");
    expect(url.searchParams.get("search")).toBe("camera blocking");
    expect(url.searchParams.get("page")).toBe("2");
  });

  it("uploads casting photos as multipart without overriding the boundary", async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: { id: "casting-actor-id", photo: null },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const client = createSampadaClient({
      baseUrl: "https://example.test/api/v1",
      getAccessToken: async () => "access-token",
      fetch: fetchMock,
    });

    await client.casting.uploadPhoto(
      "production-id",
      "casting-actor-id",
      new Blob(["image"], { type: "image/jpeg" }),
      "profile.jpg",
    );

    const request = fetchMock.mock.calls[0];
    expect(request?.[1]?.body).toBeInstanceOf(FormData);
    expect(new Headers(request?.[1]?.headers).get("Content-Type")).toBeNull();
    expect(String(request?.[0])).toBe(
      "https://example.test/api/v1/productions/production-id/casting/casting-actor-id/photo",
    );
  });
});
