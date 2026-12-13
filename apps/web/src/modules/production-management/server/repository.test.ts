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
    expect(builder.eq).toHaveBeenNthCalledWith(
      1,
      "production_id",
      row.production_id,
    );
    expect(builder.eq).toHaveBeenNthCalledWith(
      2,
      "production_member_id",
      row.production_member_id,
    );
  });

  it("maps nullable call-sheet times to SQL null rather than empty strings", async () => {
    const rpc = vi.fn(
      async (
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{ data: null; error: null }> => {
        void arguments_;
        return { data: null, error: null };
      },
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
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{ data: null; error: null }> => {
        void arguments_;
        return { data: null, error: null };
      },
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

  it("forwards take_is_final on take creation", async () => {
    const createdTake = {
      id: "77777777-7777-4777-8777-777777777777",
      production_id: "22222222-2222-4222-8222-222222222222",
      shot_id: "55555555-5555-4555-8555-555555555555",
      take_number: 3,
      clip_filename: "ghat_dawn_t03.mp4",
      camera_identifier: null,
      recording_metadata: null,
      take_notes: null,
      is_final: true,
      created_by: "88888888-8888-4888-8888-888888888888",
      created_at: "2026-12-11T00:00:00.000Z",
      updated_at: "2026-12-11T00:00:00.000Z",
    } as unknown as Database["public"]["Tables"]["takes"]["Row"];
    const rpc = vi.fn(
      async (
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{
        data: Database["public"]["Tables"]["takes"]["Row"];
        error: null;
      }> => {
        void arguments_;
        return { data: createdTake, error: null };
      },
    );
    const repository = new ProductionManagementRepository({
      rpc,
    } as unknown as SupabaseClient<Database>);

    await repository.createTake("22222222-2222-4222-8222-222222222222", {
      shotId: "55555555-5555-4555-8555-555555555555",
      takeNumber: 3,
      clipFilename: "ghat_dawn_t03.mp4",
      cameraIdentifier: null,
      recordingMetadata: null,
      takeNotes: null,
      isFinal: true,
    });

    expect(rpc).toHaveBeenCalledWith(
      "create_take",
      expect.objectContaining({
        target_production_id: "22222222-2222-4222-8222-222222222222",
        target_shot_id: "55555555-5555-4555-8555-555555555555",
        take_number: 3,
        clip_filename: "ghat_dawn_t03.mp4",
        take_is_final: true,
      }),
    );
    const args = rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args).not.toHaveProperty("is_final");
  });

  it("approves a shot through approve_shot without a caller-supplied approver", async () => {
    const approvedShot = {
      id: "55555555-5555-4555-8555-555555555555",
      production_id: "22222222-2222-4222-8222-222222222222",
      scene_id: "99999999-9999-4999-8999-999999999999",
      shot_number: "01A",
      description: "Wide of the ghat at dawn.",
      framing: null,
      lens_rig: null,
      production_method: "PRACTICAL",
      camera_roll_card: null,
      continuity_notes: null,
      shooting_status: "FINAL_OK",
      approved_by: "88888888-8888-4888-8888-888888888888",
      approved_at: "2026-12-11T00:00:00.000Z",
      created_by: "88888888-8888-4888-8888-888888888888",
      created_at: "2026-12-11T00:00:00.000Z",
      updated_at: "2026-12-11T00:00:00.000Z",
    } as unknown as Database["public"]["Tables"]["shots"]["Row"];
    const rpc = vi.fn(
      async (
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{
        data: Database["public"]["Tables"]["shots"]["Row"];
        error: null;
      }> => {
        void arguments_;
        return { data: approvedShot, error: null };
      },
    );
    const repository = new ProductionManagementRepository({
      rpc,
    } as unknown as SupabaseClient<Database>);

    await repository.approveShot("22222222-2222-4222-8222-222222222222", {
      shotId: "55555555-5555-4555-8555-555555555555",
      takeId: "66666666-6666-4666-8666-666666666666",
    });

    expect(rpc).toHaveBeenCalledWith("approve_shot", {
      target_production_id: "22222222-2222-4222-8222-222222222222",
      target_shot_id: "55555555-5555-4555-8555-555555555555",
      target_take_id: "66666666-6666-4666-8666-666666666666",
    });
  });

  it("creates a cut list entry through create_edit_entry", async () => {
    const createdEntry = {
      id: "aaaa1111-1111-4111-8111-111111111111",
      production_id: "22222222-2222-4222-8222-222222222222",
      shot_id: "55555555-5555-4555-8555-555555555555",
      take_id: "66666666-6666-4666-8666-666666666666",
      status: "SELECTED",
      notes: "Hold on the reaction",
      sort_order: 3,
      reel: "AX",
      transition: "C",
      source_in: "00:00:10:00",
      source_out: "00:00:22:00",
      record_in: null,
      record_out: null,
      created_by: "88888888-8888-4888-8888-888888888888",
      created_at: "2026-12-11T00:00:00.000Z",
      updated_at: "2026-12-11T00:00:00.000Z",
    } as unknown as Database["public"]["Tables"]["edit_entries"]["Row"];
    const rpc = vi.fn(
      async (
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{
        data: Database["public"]["Tables"]["edit_entries"]["Row"];
        error: null;
      }> => {
        void arguments_;
        return { data: createdEntry, error: null };
      },
    );
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({
        data: {
          ...createdEntry,
          shots: {
            shot_number: "01A",
            scenes: { scene_number: "01" },
          },
          takes: { clip_filename: "ghat_dawn_t01.mp4" },
        },
        error: null,
      })),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    const from = vi.fn(() => builder);

    const repository = new ProductionManagementRepository({
      rpc,
      from,
    } as unknown as SupabaseClient<Database>);

    const created = await repository.createEditEntry(
      "22222222-2222-4222-8222-222222222222",
      {
        shotId: "55555555-5555-4555-8555-555555555555",
        takeId: "66666666-6666-4666-8666-666666666666",
        status: "SELECTED",
        notes: "Hold on the reaction",
        sortOrder: 3,
        reel: "AX",
        transition: "C",
        sourceIn: "00:00:10:00",
        sourceOut: "00:00:22:00",
        recordIn: null,
        recordOut: null,
      },
    );

    expect(rpc).toHaveBeenCalledWith(
      "create_edit_entry",
      expect.objectContaining({
        target_production_id: "22222222-2222-4222-8222-222222222222",
        target_shot_id: "55555555-5555-4555-8555-555555555555",
        target_take_id: "66666666-6666-4666-8666-666666666666",
        entry_status: "SELECTED",
        entry_sort_order: 3,
        entry_source_in: "00:00:10:00",
      }),
    );
    const args = rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args).not.toHaveProperty("entry_record_in");
    expect(args).not.toHaveProperty("entry_record_out");
    expect(created).toMatchObject({
      id: createdEntry.id,
      shotNumber: "01A",
      sceneNumber: "01",
      clipFilename: "ghat_dawn_t01.mp4",
    });
  });

  it("clears nullable cut list columns with SQL null on update", async () => {
    const rpc = vi.fn(
      async (
        ...arguments_: [string, Record<string, unknown>]
      ): Promise<{ data: null; error: null }> => {
        void arguments_;
        return { data: null, error: null };
      },
    );
    const repository = new ProductionManagementRepository({
      rpc,
    } as unknown as SupabaseClient<Database>);

    await repository.updateEditEntry(
      "22222222-2222-4222-8222-222222222222",
      "aaaa1111-1111-4111-8111-111111111111",
      {
        shotId: "55555555-5555-4555-8555-555555555555",
        takeId: null,
        status: "PENDING",
        notes: null,
        sortOrder: 0,
        reel: null,
        transition: null,
        sourceIn: null,
        sourceOut: null,
        recordIn: null,
        recordOut: null,
      },
    );

    const args = rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args.new_take_id).toBeNull();
    expect(args.new_notes).toBeNull();
    expect(args.new_reel).toBeNull();
    expect(args.new_transition).toBeNull();
    expect(args.new_source_in).toBeNull();
    expect(args.new_source_out).toBeNull();
    expect(args.new_record_in).toBeNull();
    expect(args.new_record_out).toBeNull();
  });

  it("removes the receipt object when an expense claim is deleted", async () => {
    const receiptPath =
      "22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/receipt.pdf";
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({
        data: { receipt_path: receiptPath },
        error: null,
      })),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    const from = vi.fn(() => builder);

    const rpc = vi.fn(async () => ({
      data: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      error: null,
    }));

    const remove = vi.fn(async () => ({ error: null }));
    const storageFrom = vi.fn(() => ({ remove }));

    const repository = new ProductionManagementRepository({
      rpc,
      from,
      storage: { from: storageFrom },
    } as unknown as SupabaseClient<Database>);

    const deletedId = await repository.deleteExpenseClaim(
      "22222222-2222-4222-8222-222222222222",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );

    expect(deletedId).toBe("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(storageFrom).toHaveBeenCalledWith("expense-receipts");
    expect(remove).toHaveBeenCalledWith([receiptPath]);
  });

  it("does not touch the bucket when a claim has no receipt", async () => {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({
        data: { receipt_path: null },
        error: null,
      })),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    const from = vi.fn(() => builder);

    const rpc = vi.fn(async () => ({
      data: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      error: null,
    }));

    const remove = vi.fn(async () => ({ error: null }));
    const storageFrom = vi.fn(() => ({ remove }));

    const repository = new ProductionManagementRepository({
      rpc,
      from,
      storage: { from: storageFrom },
    } as unknown as SupabaseClient<Database>);

    await repository.deleteExpenseClaim(
      "22222222-2222-4222-8222-222222222222",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );

    expect(storageFrom).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("removes the image object when a moodboard card is deleted", async () => {
    const imagePath =
      "22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/cccccccc-cccc-4ccc-8ccc-cccccccccccc/reference.png";
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({
        data: { image_path: imagePath },
        error: null,
      })),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    const from = vi.fn(() => builder);

    const rpc = vi.fn(async () => ({
      data: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      error: null,
    }));

    const remove = vi.fn(async () => ({ error: null }));
    const storageFrom = vi.fn(() => ({ remove }));

    const repository = new ProductionManagementRepository({
      rpc,
      from,
      storage: { from: storageFrom },
    } as unknown as SupabaseClient<Database>);

    const deletedId = await repository.deleteMoodboardCard(
      "22222222-2222-4222-8222-222222222222",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    );

    expect(deletedId).toBe("cccccccc-cccc-4ccc-8ccc-cccccccccccc");
    expect(storageFrom).toHaveBeenCalledWith("moodboard-images");
    expect(remove).toHaveBeenCalledWith([imagePath]);
  });

  it("removes the image objects of every card when a moodboard is deleted", async () => {
    const cards = {
      data: [
        { image_path: "production/board/card-a/reference.png" },
        { image_path: "production/board/card-b/reference.png" },
      ],
      error: null,
    };

    // The query resolves the image paths of the cards before the board is
    // deleted, so the objects can be removed afterwards.
    const terminal = { not: vi.fn(async () => cards) };
    const second = { eq: vi.fn(() => terminal) };
    const builder = { select: vi.fn(() => ({ eq: vi.fn(() => second) })) };
    const from = vi.fn(() => builder);

    const rpc = vi.fn(async () => ({
      data: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      error: null,
    }));

    const remove = vi.fn(async () => ({ error: null }));
    const storageFrom = vi.fn(() => ({ remove }));

    const repository = new ProductionManagementRepository({
      rpc,
      from,
      storage: { from: storageFrom },
    } as unknown as SupabaseClient<Database>);

    const deletedId = await repository.deleteMoodboard(
      "22222222-2222-4222-8222-222222222222",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );

    expect(deletedId).toBe("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(storageFrom).toHaveBeenCalledWith("moodboard-images");
    expect(remove).toHaveBeenCalledWith([
      "production/board/card-a/reference.png",
      "production/board/card-b/reference.png",
    ]);
  });
});
