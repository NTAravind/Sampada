import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchProductions } from "./production-query";

const apiMocks = vi.hoisted(() => ({
  getMe: vi.fn<() => Promise<unknown>>(),
  listProductions:
    vi.fn<(options: { page: number; pageSize: number }) => Promise<unknown>>(),
}));

vi.mock("@/lib/api-client", () => ({
  getMobileApiClient: () => ({
    me: { get: apiMocks.getMe },
    productions: { list: apiMocks.listProductions },
  }),
}));

const profile = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "owner@example.com",
  displayName: "Phase 1 Owner",
  avatarUrl: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function production(id: string, name: string) {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    logline: null,
    status: "ACTIVE" as const,
    createdBy: profile.id,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    role: "OWNER" as const,
  };
}

describe("mobile production query", () => {
  beforeEach(() => {
    apiMocks.getMe.mockReset();
    apiMocks.listProductions.mockReset();
  });

  it("loads every page from the shared API and removes duplicate records", async () => {
    const firstProduction = production(
      "22222222-2222-4222-8222-222222222222",
      "First Production",
    );
    const secondProduction = production(
      "33333333-3333-4333-8333-333333333333",
      "Second Production",
    );

    apiMocks.getMe.mockResolvedValue({
      user: { id: profile.id, email: profile.email },
      profile,
      productions: [],
    });
    apiMocks.listProductions
      .mockResolvedValueOnce({
        items: [firstProduction],
        pageInfo: { page: 1, pageSize: 100, total: 3, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        items: [firstProduction, secondProduction],
        pageInfo: { page: 2, pageSize: 100, total: 3, totalPages: 2 },
      });

    const result = await fetchProductions();

    expect(result.profile).toEqual(profile);
    expect(result.productions.map((item) => item.id)).toEqual([
      firstProduction.id,
      secondProduction.id,
    ]);
    expect(apiMocks.listProductions).toHaveBeenNthCalledWith(1, {
      page: 1,
      pageSize: 100,
    });
    expect(apiMocks.listProductions).toHaveBeenNthCalledWith(2, {
      page: 2,
      pageSize: 100,
    });
  });
});
