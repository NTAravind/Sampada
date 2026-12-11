import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { ProductionManagementRepository } from "./repository";

function createCrewRow(
  overrides: Partial<Database["public"]["Tables"]["crew_members"]["Row"]> = {},
): Database["public"]["Tables"]["crew_members"]["Row"] {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    production_id: "22222222-2222-4222-8222-222222222222",
    production_member_id: "33333333-3333-4333-8333-333333333333",
    name: "Asha Rao",
    role_title: "Director of Photography",
    department: "CAMERA",
    contact_email: "asha@example.com",
    contact_phone: "+91 90000 00001",
    day_rate: 2500,
    project_rate: 50000,
    currency: "INR",
    availability: "AVAILABLE",
    notes: null,
    avatar_path: null,
    created_by: "44444444-4444-4444-8444-444444444444",
    created_at: "2026-12-11T00:00:00.000Z",
    updated_at: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

describe("ProductionManagementRepository", () => {
  it("finds the crew record linked to the caller's production membership", async () => {
    const row = createCrewRow();
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({ data: row, error: null })),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);

    const from = vi.fn(() => builder);
    const repository = new ProductionManagementRepository({
      from,
    } as unknown as SupabaseClient<Database>);

    const result = await repository.findCrewMemberByProductionMemberId(
      row.production_id,
      row.production_member_id!,
    );

    expect(result).toMatchObject({
      id: row.id,
      productionMemberId: row.production_member_id,
      name: "Asha Rao",
      title: "Director of Photography",
      department: "CAMERA",
    });
    expect(from).toHaveBeenCalledWith("crew_members");
    expect(builder.eq).toHaveBeenNthCalledWith(1, "production_id", row.production_id);
    expect(builder.eq).toHaveBeenNthCalledWith(
      2,
      "production_member_id",
      row.production_member_id,
    );
  });

  it("maps nullable call-sheet times to SQL null rather than empty strings", async () => {
    const rpc = vi.fn(
      async (
        _name: string,
        _args: Record<string, unknown>,
      ): Promise<{ data: null; error: null }> => ({ data: null, error: null }),
    );
    const repository = new ProductionManagementRepository({
      rpc,
    } as unknown as SupabaseClient<Database>);

    await repository.updateCallSheet(
      "22222222-2222-4222-8222-222222222222",
      "55555555-5555-4555-8555-555555555555",
      {
        status: "DRAFT",
        dayLabel: "Day 1",
        shootingDate: "2026-12-22",
        crewCall: "05:30:00",
        firstShot: null,
        estimatedWrap: null,
        basecampLocation: null,
        weather: null,
        sunset: null,
        nearestHospital: null,
        firstAdNotes: null,
        scenes: [],
        crew: [],
        cast: [],
      },
    );

    const args = rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args.new_first_shot).toBeNull();
    expect(args.new_estimated_wrap).toBeNull();
    expect(args.new_sunset).toBeNull();
    expect(args.new_basecamp_location).toBe("");
    expect(args.new_weather).toBe("");
  });

  it("omits duplicate-call-sheet overrides that were not requested", async () => {
    const rpc = vi.fn(
      async (
        _name: string,
        _args: Record<string, unknown>,
      ): Promise<{ data: null; error: null }> => ({ data: null, error: null }),
    );
    const repository = new ProductionManagementRepository({
      rpc,
    } as unknown as SupabaseClient<Database>);

    await repository.duplicateCallSheet(
      "22222222-2222-4222-8222-222222222222",
      "55555555-5555-4555-8555-555555555555",
      {},
    );

    const args = rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args).not.toHaveProperty("new_day_label");
    expect(args).not.toHaveProperty("new_shooting_date");
  });
});
