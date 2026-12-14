import { describe, expect, it } from "vitest";
import {
  callSheetCreateSchema,
  callSheetUpdateSchema,
  castingActorCreateSchema,
  channelCreateSchema,
  channelUpdateSchema,
  crewMemberCreateSchema,
  crewMemberUpdateSchema,
  invitationCreateSchema,
  messageCreateSchema,
  messageUpdateSchema,
  moodboardCardCreateSchema,
  moodboardCardMoveSchema,
  moodboardCardUpdateSchema,
  moodboardCreateSchema,
  moodboardUpdateSchema,
  paginationSchema,
  productionCreateSchema,
  productionUpdateSchema,
  sceneCreateSchema,
  signUpSchema,
  taskCategoryUpdateSchema,
  taskCreateSchema,
  taskUpdateSchema,
} from "./index";

describe("Phase 1 validators", () => {
  it("trims production names and accepts a valid create payload", () => {
    const result = productionCreateSchema.parse({
      name: "  The Last Light  ",
      logline: "  A family separates at night.  ",
    });

    expect(result.name).toBe("The Last Light");
    expect(result.logline).toBe("A family separates at night.");
  });

  it("rejects production slugs with invalid characters", () => {
    expect(
      productionCreateSchema.safeParse({
        name: "Valid Production",
        slug: "Not A Slug",
      }).success,
    ).toBe(false);
  });

  it("requires at least one production update field", () => {
    expect(productionUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      productionUpdateSchema.safeParse({ status: "ARCHIVED" }).success,
    ).toBe(true);
  });

  it("validates invitation email and role", () => {
    expect(
      invitationCreateSchema.safeParse({
        email: "crew@example.test",
        role: "EDITOR",
      }).success,
    ).toBe(true);
    expect(
      invitationCreateSchema.safeParse({
        email: "not-an-email",
        role: "EDITOR",
      }).success,
    ).toBe(false);
  });

  it("applies pagination defaults and bounds", () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 25 });
    expect(paginationSchema.safeParse({ pageSize: 101 }).success).toBe(false);
  });

  it("requires a letter and number in sign-up passwords", () => {
    const base = {
      displayName: "A Director",
      email: "director@example.test",
    };

    expect(
      signUpSchema.safeParse({ ...base, password: "long-password" }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...base, password: "phase1pass1" }).success,
    ).toBe(true);
  });
});

describe("Phase 2 validators", () => {
  it("normalizes a valid crew member and applies availability default", () => {
    const result = crewMemberCreateSchema.parse({
      name: "  Meera Iyer  ",
      title: "  Cinematographer  ",
      department: "CAMERA",
      email: "meera@example.test",
      dayRate: 2500,
    });

    expect(result.name).toBe("Meera Iyer");
    expect(result.title).toBe("Cinematographer");
    expect(result.availability).toBe("AVAILABLE");
  });

  it("rejects unknown crew fields and invalid crew rates", () => {
    expect(
      crewMemberCreateSchema.safeParse({
        name: "Meera Iyer",
        title: "Cinematographer",
        department: "CAMERA",
        unexpected: true,
      }).success,
    ).toBe(false);

    expect(
      crewMemberCreateSchema.safeParse({
        name: "Meera Iyer",
        title: "Cinematographer",
        department: "CAMERA",
        dayRate: -1,
      }).success,
    ).toBe(false);
  });

  it("requires at least one field for each Phase 2 update", () => {
    expect(crewMemberUpdateSchema.safeParse({}).success).toBe(false);
    expect(taskCategoryUpdateSchema.safeParse({}).success).toBe(false);
    expect(taskUpdateSchema.safeParse({}).success).toBe(false);
    expect(callSheetUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("accepts multiple task assignees and ordered replacement steps", () => {
    const result = taskCreateSchema.parse({
      title: "Confirm camera blocking",
      categoryId: "9c8083fc-3e58-4c50-8c19-e35d38291e4d",
      assigneeCrewMemberIds: [
        "01adf47a-60a9-47c3-8dc1-7d27760735ca",
        "a2f26fd0-34c6-4e4d-b6f7-d59f14f5cf67",
      ],
      steps: [
        { label: "Review blocking", position: 0 },
        { label: "Confirm lenses", position: 1, completed: true },
      ],
    });

    expect(result.assigneeCrewMemberIds).toHaveLength(2);
    expect(result.steps).toEqual([
      { label: "Review blocking", completed: false, position: 0 },
      { label: "Confirm lenses", completed: true, position: 1 },
    ]);
  });

  it("rejects duplicate task assignees and step positions", () => {
    expect(
      taskCreateSchema.safeParse({
        title: "Confirm camera blocking",
        categoryId: "9c8083fc-3e58-4c50-8c19-e35d38291e4d",
        assigneeCrewMemberIds: [
          "01adf47a-60a9-47c3-8dc1-7d27760735ca",
          "01adf47a-60a9-47c3-8dc1-7d27760735ca",
        ],
      }).success,
    ).toBe(false);

    expect(
      taskCreateSchema.safeParse({
        title: "Confirm camera blocking",
        categoryId: "9c8083fc-3e58-4c50-8c19-e35d38291e4d",
        steps: [
          { label: "Review blocking", position: 0 },
          { label: "Confirm lenses", position: 0 },
        ],
      }).success,
    ).toBe(false);
  });

  it("validates casting profiles and URL/contact fields", () => {
    const result = castingActorCreateSchema.parse({
      name: "Asha Rao",
      age: 27,
      characterRole: "The daughter",
      languages: ["Hindi", "English"],
      email: "asha@example.test",
      instagramUrl: "https://instagram.com/asha",
    });

    expect(result.status).toBe("NOT_REACHED_OUT");
    expect(result.languages).toEqual(["Hindi", "English"]);
    expect(
      castingActorCreateSchema.safeParse({
        name: "Asha Rao",
        instagramUrl: "not a url",
      }).success,
    ).toBe(false);
  });

  it("validates scene identifiers and slugs", () => {
    expect(
      sceneCreateSchema.safeParse({ sceneNumber: "12A", slugline: "INT. HOME" })
        .success,
    ).toBe(true);
    expect(
      sceneCreateSchema.safeParse({ sceneNumber: "", slugline: "INT. HOME" })
        .success,
    ).toBe(false);
  });

  it("validates call sheet dates, local times, and nested replacement entries", () => {
    const result = callSheetCreateSchema.parse({
      dayLabel: "Day 01",
      shootingDate: "2026-12-12",
      crewCall: "06:30:00",
      firstShot: "08:15:00",
      scenes: [
        {
          sceneId: "34fb9727-dcbb-4d3c-aeb4-276a14a1f1ca",
          position: 0,
          castRequirements: ["Asha Rao"],
          crewRequirements: ["Meera Iyer"],
        },
      ],
      crew: [
        {
          crewMemberId: "01adf47a-60a9-47c3-8dc1-7d27760735ca",
          callTime: "06:30:00",
        },
      ],
    });

    expect(result.status).toBe("DRAFT");
    expect(result.scenes?.[0]?.completionStatus).toBe("NOT_STARTED");
    expect(result.crew?.[0]?.confirmationStatus).toBe("PENDING");
  });

  it("rejects invalid production dates and local times", () => {
    expect(
      callSheetCreateSchema.safeParse({
        dayLabel: "Day 01",
        shootingDate: "12/12/2026",
        crewCall: "06:30:00",
      }).success,
    ).toBe(false);

    expect(
      callSheetCreateSchema.safeParse({
        dayLabel: "Day 01",
        shootingDate: "2026-12-12",
        crewCall: "06:30",
      }).success,
    ).toBe(true);

    expect(
      callSheetCreateSchema.safeParse({
        dayLabel: "Day 01",
        shootingDate: "2026-12-12",
        crewCall: "25:00:00",
      }).success,
    ).toBe(false);
  });

  it("rejects duplicate nested scene and participant entries", () => {
    const sceneId = "34fb9727-dcbb-4d3c-aeb4-276a14a1f1ca";
    const crewMemberId = "01adf47a-60a9-47c3-8dc1-7d27760735ca";

    expect(
      callSheetCreateSchema.safeParse({
        dayLabel: "Day 01",
        shootingDate: "2026-12-12",
        crewCall: "06:30:00",
        scenes: [
          { sceneId, position: 0 },
          { sceneId, position: 1 },
        ],
      }).success,
    ).toBe(false);

    expect(
      callSheetCreateSchema.safeParse({
        dayLabel: "Day 01",
        shootingDate: "2026-12-12",
        crewCall: "06:30:00",
        crew: [
          { crewMemberId, callTime: "06:30:00" },
          { crewMemberId, callTime: "07:00:00" },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("Phase 5B validators", () => {
  it("trims a moodboard title and accepts a valid create payload", () => {
    const result = moodboardCreateSchema.parse({
      title: "  Night palette  ",
      description: "  The blue hour.  ",
    });

    expect(result.title).toBe("Night palette");
    expect(result.description).toBe("The blue hour.");
  });

  it("rejects a moodboard title that is too short", () => {
    expect(moodboardCreateSchema.safeParse({ title: "N" }).success).toBe(false);
  });

  it("requires at least one moodboard update field", () => {
    expect(moodboardUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      moodboardUpdateSchema.safeParse({ title: "Night palette" }).success,
    ).toBe(true);
  });

  it("requires text on a text card", () => {
    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "TEXT",
        content: "  ",
      }).success,
    ).toBe(false);

    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "TEXT",
        content: "Dawn over the ghat",
      }).success,
    ).toBe(true);
  });

  it("requires a colour on a colour swatch card", () => {
    expect(
      moodboardCardCreateSchema.safeParse({ cardType: "COLOUR_SWATCH" })
        .success,
    ).toBe(false);

    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "COLOUR_SWATCH",
        colourValue: "#191919",
      }).success,
    ).toBe(true);
  });

  it("rejects a malformed colour", () => {
    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "COLOUR_SWATCH",
        colourValue: "191919",
      }).success,
    ).toBe(false);
  });

  it("rejects a card position outside the board", () => {
    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "TEXT",
        content: "Far away",
        positionX: 200000,
      }).success,
    ).toBe(false);
  });

  it("rejects a non-positive card size", () => {
    expect(
      moodboardCardCreateSchema.safeParse({
        cardType: "TEXT",
        content: "No size",
        width: 0,
      }).success,
    ).toBe(false);
  });

  it("requires at least one moodboard card update field", () => {
    expect(moodboardCardUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      moodboardCardUpdateSchema.safeParse({ positionX: 120 }).success,
    ).toBe(true);
  });

  it("requires both coordinates for a card move", () => {
    expect(moodboardCardMoveSchema.safeParse({ positionX: 120 }).success).toBe(
      false,
    );

    expect(
      moodboardCardMoveSchema.safeParse({
        positionX: 120,
        positionY: 240,
        expectedVersion: 3,
      }).success,
    ).toBe(true);
  });

  it("rejects a stale expected version", () => {
    expect(
      moodboardCardMoveSchema.safeParse({
        positionX: 120,
        positionY: 240,
        expectedVersion: 0,
      }).success,
    ).toBe(false);
  });
});

describe("Phase 6A validators", () => {
  it("trims a channel name and accepts a valid create payload", () => {
    const result = channelCreateSchema.parse({
      name: "  Production talk  ",
      description: "  Day-to-day coordination.  ",
      channelType: "GENERAL",
    });

    expect(result.name).toBe("Production talk");
    expect(result.description).toBe("Day-to-day coordination.");
    expect(result.channelType).toBe("GENERAL");
  });

  it("rejects a channel name that is too short", () => {
    expect(channelCreateSchema.safeParse({ name: "C" }).success).toBe(false);
  });

  it("rejects an unknown channel type", () => {
    expect(
      channelCreateSchema.safeParse({
        name: "Production talk",
        channelType: "PRIVATE",
      }).success,
    ).toBe(false);
  });

  it("requires at least one channel update field", () => {
    expect(channelUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      channelUpdateSchema.safeParse({ channelType: "ANNOUNCEMENTS" }).success,
    ).toBe(true);
  });

  it("rejects an empty message body", () => {
    expect(messageCreateSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(
      messageCreateSchema.safeParse({ body: "Call sheet is out." }).success,
    ).toBe(true);
  });

  it("rejects a message body that is too long", () => {
    expect(
      messageCreateSchema.safeParse({ body: "a".repeat(10_001) }).success,
    ).toBe(false);
  });

  it("requires a body on a message update", () => {
    expect(messageUpdateSchema.safeParse({}).success).toBe(false);
    expect(messageUpdateSchema.safeParse({ body: "Updated" }).success).toBe(
      true,
    );
  });
});
