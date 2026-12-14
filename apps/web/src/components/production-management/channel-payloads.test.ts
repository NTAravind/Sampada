import { describe, expect, it } from "vitest";
import {
  canPostInChannel,
  toChannelPayload,
  toChannelUpdatePayload,
  toMessagePayload,
} from "./channel-payloads";

describe("toChannelPayload", () => {
  it("trims the name and sends an empty description as null", () => {
    const result = toChannelPayload({
      name: "  Production talk  ",
      description: "   ",
      channelType: "GENERAL",
    });

    expect(result.name).toBe("Production talk");
    expect(result.description).toBeNull();
    expect(result.channelType).toBe("GENERAL");
  });

  it("keeps a description", () => {
    const result = toChannelPayload({
      name: "Announcements",
      description: "  Calls and schedule changes.  ",
      channelType: "ANNOUNCEMENTS",
    });

    expect(result.description).toBe("Calls and schedule changes.");
  });

  it("rejects a name that is too short", () => {
    expect(() =>
      toChannelPayload({ name: "C", description: "", channelType: "GENERAL" }),
    ).toThrow(/at least 2 characters/);
  });
});

describe("toChannelUpdatePayload", () => {
  it("builds the complete replacement payload", () => {
    const result = toChannelUpdatePayload({
      name: "Production talk",
      description: "Coordination",
      channelType: "ANNOUNCEMENTS",
    });

    expect(result).toEqual({
      name: "Production talk",
      description: "Coordination",
      channelType: "ANNOUNCEMENTS",
    });
  });

  it("rejects a name that is too short", () => {
    expect(() =>
      toChannelUpdatePayload({
        name: "",
        description: "",
        channelType: "GENERAL",
      }),
    ).toThrow(/at least 2 characters/);
  });
});

describe("toMessagePayload", () => {
  it("trims the body", () => {
    expect(toMessagePayload({ body: "  Call sheet is out.  " })).toEqual({
      body: "Call sheet is out.",
    });
  });

  it("rejects an empty body", () => {
    expect(() => toMessagePayload({ body: "   " })).toThrow(
      /must not be empty/,
    );
  });
});

describe("canPostInChannel", () => {
  it("lets any member post in a general channel", () => {
    expect(canPostInChannel("GENERAL", false)).toBe(true);
  });

  it("keeps an announcements channel write-once for the members", () => {
    expect(canPostInChannel("ANNOUNCEMENTS", false)).toBe(false);
    expect(canPostInChannel("ANNOUNCEMENTS", true)).toBe(true);
  });
});
