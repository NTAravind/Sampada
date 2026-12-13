import type { EditEntryDto } from "@sampada/types";
import { describe, expect, it } from "vitest";
import {
  buildEditEntryCsv,
  buildEditEntryEdl,
  summariseEditEntryStatuses,
} from "./edit-summary";

function entryFixture(overrides: Partial<EditEntryDto> = {}): EditEntryDto {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    productionId: "22222222-2222-4222-8222-222222222222",
    shotId: "33333333-3333-4333-8333-333333333333",
    takeId: "44444444-4444-4444-8444-444444444444",
    status: "SELECTED",
    notes: "Hold on the reaction",
    sortOrder: 1,
    reel: "AX",
    transition: "C",
    sourceIn: "00:00:10:00",
    sourceOut: "00:00:22:00",
    recordIn: null,
    recordOut: null,
    shotNumber: "01A",
    sceneNumber: "01",
    clipFilename: "ghat_dawn_t01.mp4",
    createdBy: "55555555-5555-4555-8555-555555555555",
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

describe("cut list summaries", () => {
  it("writes a CSV header and one row per entry", () => {
    const csv = buildEditEntryCsv([
      entryFixture(),
      entryFixture({
        id: "66666666-6666-4666-8666-666666666666",
        shotNumber: "01B",
        status: "REJECTED",
        sortOrder: 2,
      }),
    ]);

    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe(
      "sequence,shot_number,scene_number,status,reel,transition,source_in,source_out,record_in,record_out,clip_filename,notes",
    );
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      "1,01A,01,SELECTED,AX,C,00:00:10:00,00:00:22:00,,,ghat_dawn_t01.mp4,Hold on the reaction",
    );
    expect(lines[2]).toContain("2,01B,01,REJECTED");
  });

  it("quotes CSV fields that contain a comma or a quote", () => {
    const csv = buildEditEntryCsv([
      entryFixture({ notes: 'Trim, then hold on "the look"' }),
    ]);

    expect(csv).toContain('"Trim, then hold on ""the look"""');
  });

  it("writes a CMX3600 EDL event for every entry", () => {
    const edl = buildEditEntryEdl([entryFixture()]);

    expect(edl).toContain("TITLE: SAMPADA CUT LIST");
    expect(edl).toContain("FCM: NON-DROP FRAME");
    expect(edl).toContain(
      "001  AX       V    C    00:00:10:00 00:00:22:00 00:00:00:00 00:00:12:00",
    );
    expect(edl).toContain("* FROM CLIP NAME: ghat_dawn_t01.mp4");
    expect(edl).toContain("* COMMENT: Hold on the reaction");
  });

  it("keeps the record timeline continuous across entries", () => {
    const edl = buildEditEntryEdl([
      entryFixture({ sourceIn: "00:00:00:00", sourceOut: "00:00:12:00" }),
      entryFixture({
        id: "66666666-6666-4666-8666-666666666666",
        shotNumber: "01B",
        sourceIn: "00:00:00:00",
        sourceOut: "00:00:06:00",
      }),
    ]);

    expect(edl).toContain(
      "001  AX       V    C    00:00:00:00 00:00:12:00 00:00:00:00 00:00:12:00",
    );
    expect(edl).toContain(
      "002  AX       V    C    00:00:00:00 00:00:06:00 00:00:12:00 00:00:18:00",
    );
  });

  it("uses the stored record timecodes when they are set", () => {
    const edl = buildEditEntryEdl([
      entryFixture({
        recordIn: "01:00:00:00",
        recordOut: "01:00:12:00",
      }),
    ]);

    expect(edl).toContain(
      "001  AX       V    C    00:00:10:00 00:00:22:00 01:00:00:00 01:00:12:00",
    );
  });

  it("derives a reel from the shot number when none is set", () => {
    const edl = buildEditEntryEdl([entryFixture({ reel: null })]);

    expect(edl).toContain("001  01A      V    C");
  });

  it("counts the entries per editorial status", () => {
    const counts = summariseEditEntryStatuses([
      entryFixture(),
      entryFixture({ status: "SELECTED" }),
      entryFixture({ status: "PENDING" }),
    ]);

    expect(counts).toEqual({
      PENDING: 1,
      SELECTED: 2,
      REJECTED: 0,
      ARCHIVED: 0,
    });
  });
});
