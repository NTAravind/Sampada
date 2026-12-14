import { describe, expect, it } from "vitest";
import {
  toNotificationPreferencePayload,
  toPushTokenPayload,
  toUnitAlertPayload,
} from "./notification-payloads";

describe("toUnitAlertPayload", () => {
  it("trims the title and the body", () => {
    const result = toUnitAlertPayload({
      title: "  Weather hold  ",
      body: "  Shooting is delayed by two hours.  ",
      severity: "CRITICAL",
    });

    expect(result).toEqual({
      title: "Weather hold",
      body: "Shooting is delayed by two hours.",
      severity: "CRITICAL",
    });
  });

  it("rejects an empty title", () => {
    expect(() =>
      toUnitAlertPayload({ title: "  ", body: "Body", severity: "INFO" }),
    ).toThrow(/must not be empty/);
  });

  it("rejects an empty body", () => {
    expect(() =>
      toUnitAlertPayload({ title: "Title", body: "   ", severity: "INFO" }),
    ).toThrow(/must not be empty/);
  });
});

describe("toPushTokenPayload", () => {
  it("trims the token and sends an empty device name as null", () => {
    const result = toPushTokenPayload({
      token: "  ExponentPushToken[abcdefghijklmnop]  ",
      platform: "IOS",
      deviceName: "   ",
    });

    expect(result).toEqual({
      token: "ExponentPushToken[abcdefghijklmnop]",
      platform: "IOS",
      deviceName: null,
    });
  });

  it("keeps the device name", () => {
    const result = toPushTokenPayload({
      token: "ExponentPushToken[abcdefghijklmnop]",
      platform: "ANDROID",
      deviceName: "  Pixel 9  ",
    });

    expect(result.deviceName).toBe("Pixel 9");
  });

  it("rejects a token that is too short", () => {
    expect(() =>
      toPushTokenPayload({ token: "short", platform: "IOS", deviceName: "" }),
    ).toThrow(/at least 8 characters/);
  });
});

describe("toNotificationPreferencePayload", () => {
  it("sends every setting of the form", () => {
    const result = toNotificationPreferencePayload({
      messageNotifications: true,
      unitAlertNotifications: false,
      pushNotifications: false,
      inAppNotifications: true,
    });

    expect(result).toEqual({
      messageNotifications: true,
      unitAlertNotifications: false,
      pushNotifications: false,
      inAppNotifications: true,
    });
  });
});
