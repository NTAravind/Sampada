import { describe, expect, it } from "vitest";
import {
  emptyEditEntryValues,
  toEditEntryPayload,
  type EditEntryFormValues,
} from "./edit-payloads";

function valuesFixture(
  overrides: Partial<EditEntryFormValues> = {},
): EditEntryFormValues {
  return {
    ...emptyEditEntryValues,
    shotId: "11111111-1111-4111-8111-111111111111",
    ...overrides,
  };
}

describe("toEditEntryPayload", () => {
  it("keeps the shot, status, and sort order", () => {
    const payload = toEditEntryPayload(
      valuesFixture({ status: "SELECTED", sortOrder: "4" }),
    );

    expect(payload.shotId).toBe("11111111-1111-4111-8111-111111111111");
    expect(payload.status).toBe("SELECTED");
    expect(payload.sortOrder).toBe(4);
  });

  it("sends empty optional fields as null so they are cleared", () => {
    const payload = toEditEntryPayload(valuesFixture());

    expect(payload.takeId).toBeNull();
    expect(payload.notes).toBeNull();
    expect(payload.reel).toBeNull();
    expect(payload.transition).toBeNull();
    expect(payload.sourceIn).toBeNull();
    expect(payload.sourceOut).toBeNull();
    expect(payload.recordIn).toBeNull();
    expect(payload.recordOut).toBeNull();
  });

  it("trims values and keeps valid timecodes", () => {
    const payload = toEditEntryPayload(
      valuesFixture({
        notes: "  Hold on the reaction  ",
        reel: "  AX  ",
        sourceIn: "00:00:10:00",
        sourceOut: "00:00:22:12",
      }),
    );

    expect(payload.notes).toBe("Hold on the reaction");
    expect(payload.reel).toBe("AX");
    expect(payload.sourceIn).toBe("00:00:10:00");
    expect(payload.sourceOut).toBe("00:00:22:12");
  });

  it("rejects malformed timecodes", () => {
    expect(() =>
      toEditEntryPayload(valuesFixture({ sourceIn: "00:00:10" })),
    ).toThrow("Enter timecode as HH:MM:SS:FF.");
  });

  it("falls back to zero when the sort order is not a number", () => {
    expect(
      toEditEntryPayload(valuesFixture({ sortOrder: "abc" })).sortOrder,
    ).toBe(0);
  });
});
