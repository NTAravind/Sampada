import { describe, expect, it } from "vitest";
import {
  toShotPayload,
  toTakePayload,
  type ShotFormValues,
  type TakeFormValues,
} from "@/components/production-management/shot-payloads";

const shotValues: ShotFormValues = {
  sceneId: "11111111-1111-4111-8111-111111111111",
  shotNumber: " 01A ",
  description: " Wide of the ghat at dawn. ",
  framing: "",
  lensRig: "24mm",
  productionMethod: "PRACTICAL",
  cameraRollCard: "",
  continuityNotes: "",
};

const takeValues: TakeFormValues = {
  takeNumber: "2",
  clipFilename: " ghat_dawn_t02.mp4 ",
  cameraIdentifier: "",
  takeNotes: " Clean take. ",
  isFinal: false,
};

describe("shot and take payloads", () => {
  it("omits the shooting status when creating a shot", () => {
    // `ShotCreate` rejects unknown fields, so the creation payload must not
    // carry a shooting status.
    const payload = toShotPayload(shotValues);

    expect(payload).not.toHaveProperty("shootingStatus");
    expect(payload.sceneId).toBe(shotValues.sceneId);
    expect(payload.shotNumber).toBe("01A");
    expect(payload.description).toBe("Wide of the ghat at dawn.");
    expect(payload.framing).toBeNull();
    expect(payload.lensRig).toBe("24mm");
    expect(payload.cameraRollCard).toBeNull();
    expect(payload.continuityNotes).toBeNull();
  });

  it("sends the shooting status when the form exposes it", () => {
    const payload = toShotPayload({
      ...shotValues,
      shootingStatus: "ONGOING",
    });

    expect(payload.shootingStatus).toBe("ONGOING");
  });

  it("builds the take payload with normalised values", () => {
    const payload = toTakePayload(
      "22222222-2222-4222-8222-222222222222",
      takeValues,
    );

    expect(payload).toEqual({
      shotId: "22222222-2222-4222-8222-222222222222",
      takeNumber: 2,
      clipFilename: "ghat_dawn_t02.mp4",
      cameraIdentifier: null,
      takeNotes: "Clean take.",
      isFinal: false,
    });
  });
});
