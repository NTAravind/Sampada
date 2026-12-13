import type { EditEntryStatus } from "@sampada/types";

export interface EditEntryFormValues {
  shotId: string;
  takeId: string;
  status: EditEntryStatus;
  notes: string;
  sortOrder: string;
  reel: string;
  transition: string;
  sourceIn: string;
  sourceOut: string;
  recordIn: string;
  recordOut: string;
}

export const emptyEditEntryValues: EditEntryFormValues = {
  shotId: "",
  takeId: "",
  status: "PENDING",
  notes: "",
  sortOrder: "0",
  reel: "",
  transition: "",
  sourceIn: "",
  sourceOut: "",
  recordIn: "",
  recordOut: "",
};

export type EditEntryPayload = ReturnType<typeof toEditEntryPayload>;

const timecodePattern = /^\d{2}:\d{2}:\d{2}:\d{2}$/;

function toNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toSortOrder(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

/**
 * Builds the request body for cut list creation and update.
 *
 * Empty optional fields are sent as `null` so the API clears them, and the
 * timecodes are validated here so the editor gets an immediate error instead
 * of a round trip.
 */
export function toEditEntryPayload(values: EditEntryFormValues) {
  const sourceIn = toNullable(values.sourceIn);
  const sourceOut = toNullable(values.sourceOut);
  const recordIn = toNullable(values.recordIn);
  const recordOut = toNullable(values.recordOut);

  for (const timecode of [sourceIn, sourceOut, recordIn, recordOut]) {
    if (timecode !== null && !timecodePattern.test(timecode)) {
      throw new Error("Enter timecode as HH:MM:SS:FF.");
    }
  }

  return {
    shotId: values.shotId,
    takeId: toNullable(values.takeId),
    status: values.status,
    notes: toNullable(values.notes),
    sortOrder: toSortOrder(values.sortOrder),
    reel: toNullable(values.reel),
    transition: toNullable(values.transition),
    sourceIn,
    sourceOut,
    recordIn,
    recordOut,
  };
}
