import { describe, expect, it } from "vitest";
import {
  clampZoom,
  snapToGrid,
  toMoodboardCardPayload,
  toMoodboardCardUpdatePayload,
  toMoodboardPayload,
  zoomToScale,
} from "./moodboard-payloads";

describe("snapToGrid", () => {
  it("snaps a position to the shared eight-unit grid", () => {
    expect(snapToGrid(13)).toBe(16);
    expect(snapToGrid(21)).toBe(24);
    expect(snapToGrid(-13)).toBe(-16);
  });

  it("keeps a position that is already on the grid", () => {
    expect(snapToGrid(16)).toBe(16);
    expect(snapToGrid(0)).toBe(0);
  });

  it("falls back to zero for a value that is not finite", () => {
    expect(snapToGrid(Number.NaN)).toBe(0);
  });
});

describe("clampZoom", () => {
  it("keeps a zoom inside the supported range", () => {
    expect(clampZoom(100)).toBe(100);
    expect(clampZoom(20)).toBe(55);
    expect(clampZoom(400)).toBe(150);
  });

  it("rounds to a whole percentage", () => {
    expect(clampZoom(87.6)).toBe(88);
  });

  it("falls back to the minimum for a value that is not finite", () => {
    expect(clampZoom(Number.NaN)).toBe(55);
  });
});

describe("zoomToScale", () => {
  it("converts the percentage into the canvas scale", () => {
    expect(zoomToScale(100)).toBe(1);
    expect(zoomToScale(150)).toBe(1.5);
    expect(zoomToScale(55)).toBe(0.55);
  });
});

describe("toMoodboardPayload", () => {
  it("trims the title and the description", () => {
    expect(
      toMoodboardPayload({
        title: "  Night palette  ",
        description: "  The blue hour.  ",
      }),
    ).toEqual({
      title: "Night palette",
      description: "The blue hour.",
    });
  });

  it("clears an empty description", () => {
    expect(
      toMoodboardPayload({ title: "Night palette", description: "   " }),
    ).toEqual({
      title: "Night palette",
      description: null,
    });
  });

  it("rejects a title that is too short", () => {
    expect(() => toMoodboardPayload({ title: "N", description: "" })).toThrow(
      /at least 2 characters/,
    );
  });
});

describe("toMoodboardCardPayload", () => {
  it("builds a text card payload", () => {
    expect(
      toMoodboardCardPayload({
        cardType: "TEXT",
        content: "  Dawn over the ghat  ",
        colourValue: "",
      }),
    ).toEqual({
      cardType: "TEXT",
      content: "Dawn over the ghat",
    });
  });

  it("builds a colour swatch payload", () => {
    expect(
      toMoodboardCardPayload({
        cardType: "COLOUR_SWATCH",
        content: "",
        colourValue: " #191919 ",
      }),
    ).toEqual({
      cardType: "COLOUR_SWATCH",
      colourValue: "#191919",
    });
  });

  it("builds an image card payload", () => {
    expect(
      toMoodboardCardPayload({
        cardType: "IMAGE",
        content: "",
        colourValue: "",
      }),
    ).toEqual({
      cardType: "IMAGE",
    });
  });

  it("rejects a text card without text", () => {
    expect(() =>
      toMoodboardCardPayload({
        cardType: "TEXT",
        content: "   ",
        colourValue: "",
      }),
    ).toThrow(/requires text/);
  });

  it("rejects a colour swatch without a colour", () => {
    expect(() =>
      toMoodboardCardPayload({
        cardType: "COLOUR_SWATCH",
        content: "",
        colourValue: "",
      }),
    ).toThrow(/requires a colour/);
  });

  it("rejects a malformed colour", () => {
    expect(() =>
      toMoodboardCardPayload({
        cardType: "COLOUR_SWATCH",
        content: "",
        colourValue: "191919",
      }),
    ).toThrow(/six-digit hex value/);
  });
});

describe("toMoodboardCardUpdatePayload", () => {
  it("keeps the entered text", () => {
    expect(
      toMoodboardCardUpdatePayload({ content: " Edited ", colourValue: "" }),
    ).toEqual({
      content: "Edited",
      colourValue: null,
    });
  });

  it("clears an empty text", () => {
    expect(
      toMoodboardCardUpdatePayload({ content: "   ", colourValue: "" }),
    ).toEqual({
      content: null,
      colourValue: null,
    });
  });

  it("rejects a malformed colour", () => {
    expect(() =>
      toMoodboardCardUpdatePayload({ content: "", colourValue: "red" }),
    ).toThrow(/six-digit hex value/);
  });
});
