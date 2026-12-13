import {
  MOODBOARD_GRID_SIZE,
  MOODBOARD_MAX_ZOOM_PERCENT,
  MOODBOARD_MIN_ZOOM_PERCENT,
  type MoodboardCardCreateRequest,
  type MoodboardCardType,
  type MoodboardCardUpdateRequest,
  type MoodboardCreateRequest,
} from "@sampada/types";

export interface MoodboardFormValues {
  title: string;
  description: string;
}

export interface MoodboardCardFormValues {
  cardType: MoodboardCardType;
  content: string;
  colourValue: string;
}

export interface MoodboardCardUpdateValues {
  content: string;
  colourValue: string;
}

/**
 * Snaps a canvas position to the shared grid. The database applies the same
 * step in `private.snap_to_moodboard_grid`, so the client and the server agree
 * on where a card lands even when the client does not snap first.
 */
export function snapToGrid(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value / MOODBOARD_GRID_SIZE) * MOODBOARD_GRID_SIZE;
}

/**
 * Clamps a zoom percentage to the supported range. The canvas zooms between
 * 55% and 150%.
 */
export function clampZoom(percent: number): number {
  if (!Number.isFinite(percent)) {
    return MOODBOARD_MIN_ZOOM_PERCENT;
  }
  return Math.min(
    MOODBOARD_MAX_ZOOM_PERCENT,
    Math.max(MOODBOARD_MIN_ZOOM_PERCENT, Math.round(percent)),
  );
}

/** Converts a zoom percentage into the CSS scale factor of the canvas. */
export function zoomToScale(percent: number): number {
  return clampZoom(percent) / 100;
}

/** Builds the moodboard create and update payload. */
export function toMoodboardPayload(
  values: MoodboardFormValues,
): MoodboardCreateRequest {
  const title = values.title.trim();
  if (title.length < 2) {
    throw new Error("Moodboard title must be at least 2 characters.");
  }
  const description = values.description.trim();
  return {
    title,
    description: description.length > 0 ? description : null,
  };
}

/**
 * Builds the card create payload. A text card requires text and a colour
 * swatch requires a colour.
 */
export function toMoodboardCardPayload(
  values: MoodboardCardFormValues,
): MoodboardCardCreateRequest {
  const content = values.content.trim();
  const colourValue = values.colourValue.trim();

  if (values.cardType === "TEXT" && content.length === 0) {
    throw new Error("A text card requires text.");
  }
  if (values.cardType === "COLOUR_SWATCH" && colourValue.length === 0) {
    throw new Error("A colour swatch card requires a colour.");
  }
  if (
    values.cardType === "COLOUR_SWATCH" &&
    !/^#[0-9A-Fa-f]{6}$/.test(colourValue)
  ) {
    throw new Error(
      "The colour must be a six-digit hex value, for example #191919.",
    );
  }

  return {
    cardType: values.cardType,
    ...(values.cardType === "TEXT" ? { content } : {}),
    ...(values.cardType === "COLOUR_SWATCH" ? { colourValue } : {}),
  };
}

/**
 * Builds the card update payload. An empty text or colour clears the value,
 * which the API stores as null.
 */
export function toMoodboardCardUpdatePayload(
  values: MoodboardCardUpdateValues,
): MoodboardCardUpdateRequest {
  const content = values.content.trim();
  const colourValue = values.colourValue.trim();

  if (colourValue.length > 0 && !/^#[0-9A-Fa-f]{6}$/.test(colourValue)) {
    throw new Error(
      "The colour must be a six-digit hex value, for example #191919.",
    );
  }

  return {
    content: content.length > 0 ? content : null,
    colourValue: colourValue.length > 0 ? colourValue : null,
  };
}
