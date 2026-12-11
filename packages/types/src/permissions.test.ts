import { describe, expect, it } from "vitest";
import {
  PRODUCTION_CAPABILITIES,
  PRODUCTION_ROLE_CAPABILITIES,
  roleHasCapability,
} from "./index";

describe("production role capabilities", () => {
  it("gives owners every capability", () => {
    expect(PRODUCTION_ROLE_CAPABILITIES.OWNER).toEqual(PRODUCTION_CAPABILITIES);
  });

  it("does not allow producers to delete a production", () => {
    expect(roleHasCapability("PRODUCER", "production.update")).toBe(true);
    expect(roleHasCapability("PRODUCER", "production.delete")).toBe(false);
  });

  it("keeps member management limited to owner and producer", () => {
    expect(roleHasCapability("OWNER", "members.manage")).toBe(true);
    expect(roleHasCapability("PRODUCER", "members.manage")).toBe(true);
    expect(roleHasCapability("DIRECTOR", "members.manage")).toBe(false);
    expect(roleHasCapability("CREW_MEMBER", "members.manage")).toBe(false);
  });

  it("allows directors to approve shots but not manage budgets", () => {
    expect(roleHasCapability("DIRECTOR", "shots.approve")).toBe(true);
    expect(roleHasCapability("DIRECTOR", "budgets.manage")).toBe(false);
  });

  it("gives directors the specified Phase 2 production-management access", () => {
    for (const capability of [
      "crew.read",
      "casting.read",
      "casting.manage",
      "tasks.read",
      "tasks.manage",
      "tasks.assigned.read",
      "scenes.read",
      "scenes.manage",
      "schedules.read",
      "schedules.assigned.read",
    ] as const) {
      expect(roleHasCapability("DIRECTOR", capability)).toBe(true);
    }

    expect(roleHasCapability("DIRECTOR", "crew.manage")).toBe(false);
    expect(roleHasCapability("DIRECTOR", "crew.availability.manage")).toBe(
      false,
    );
    expect(roleHasCapability("DIRECTOR", "schedules.manage")).toBe(false);
  });

  it("gives first assistant directors coordinated Phase 2 access", () => {
    for (const capability of [
      "crew.read",
      "crew.manage",
      "crew.availability.manage",
      "casting.read",
      "tasks.read",
      "tasks.manage",
      "tasks.assigned.read",
      "scenes.read",
      "scenes.manage",
      "schedules.read",
      "schedules.manage",
      "schedules.assigned.read",
    ] as const) {
      expect(roleHasCapability("FIRST_ASSISTANT_DIRECTOR", capability)).toBe(
        true,
      );
    }

    expect(
      roleHasCapability("FIRST_ASSISTANT_DIRECTOR", "casting.manage"),
    ).toBe(false);
  });

  it("gives camera roles task, scene, and schedule visibility", () => {
    for (const role of ["DOP", "CAMERA", "DIT"] as const) {
      for (const capability of [
        "crew.read",
        "tasks.read",
        "tasks.assigned.read",
        "scenes.read",
        "schedules.read",
        "schedules.assigned.read",
      ] as const) {
        expect(roleHasCapability(role, capability)).toBe(true);
      }

      expect(roleHasCapability(role, "tasks.manage")).toBe(false);
      expect(roleHasCapability(role, "scenes.manage")).toBe(false);
      expect(roleHasCapability(role, "schedules.manage")).toBe(false);
    }
  });

  it("limits crew members to assigned task and schedule visibility", () => {
    for (const capability of [
      "crew.self.read",
      "tasks.assigned.read",
      "schedules.assigned.read",
    ] as const) {
      expect(roleHasCapability("CREW_MEMBER", capability)).toBe(true);
    }

    expect(roleHasCapability("CREW_MEMBER", "crew.read")).toBe(false);
    expect(roleHasCapability("CREW_MEMBER", "tasks.read")).toBe(false);
    expect(roleHasCapability("CREW_MEMBER", "schedules.read")).toBe(false);
    expect(roleHasCapability("CREW_MEMBER", "tasks.manage")).toBe(false);
    expect(roleHasCapability("CREW_MEMBER", "schedules.manage")).toBe(false);
  });
});
