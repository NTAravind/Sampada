import type { ProductionMethod, ShootingStatus } from "@sampada/types";

export interface ShotFormValues {
  sceneId: string;
  shotNumber: string;
  description: string;
  framing: string;
  lensRig: string;
  productionMethod: ProductionMethod;
  cameraRollCard: string;
  continuityNotes: string;
  // Only present when the form exposes the status control. `ShotCreate` does
  // not accept a shooting status, so creation must not send one.
  shootingStatus?: ShootingStatus;
}

export interface TakeFormValues {
  takeNumber: string;
  clipFilename: string;
  cameraIdentifier: string;
  takeNotes: string;
  isFinal: boolean;
}

/**
 * Builds the request body for shot creation and update.
 *
 * `ShotCreate` does not accept `shootingStatus` (the API rejects unknown
 * fields), so the status is only sent when the form actually exposes it.
 */
export function toShotPayload(values: ShotFormValues) {
  return {
    sceneId: values.sceneId,
    shotNumber: values.shotNumber.trim(),
    description: values.description.trim(),
    framing: values.framing.trim() || null,
    lensRig: values.lensRig.trim() || null,
    productionMethod: values.productionMethod,
    cameraRollCard: values.cameraRollCard.trim() || null,
    continuityNotes: values.continuityNotes.trim() || null,
    ...(values.shootingStatus ? { shootingStatus: values.shootingStatus } : {}),
  };
}

/** Builds the request body for take creation and update. */
export function toTakePayload(shotId: string, values: TakeFormValues) {
  return {
    shotId,
    takeNumber: Number(values.takeNumber),
    clipFilename: values.clipFilename.trim(),
    cameraIdentifier: values.cameraIdentifier.trim() || null,
    takeNotes: values.takeNotes.trim() || null,
    isFinal: values.isFinal,
  };
}
