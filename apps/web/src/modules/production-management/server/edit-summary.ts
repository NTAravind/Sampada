import type { EditEntryDto, EditEntryStatus } from "@sampada/types";

/**
 * Cut list summaries.
 *
 * The cut list is exported in two interchange formats:
 * - CSV for spreadsheet review and handoff;
 * - CMX3600 EDL for conform and timeline hand-off.
 *
 * Both formats are generated from the same ordered entry list, so the summary
 * always matches what the editor sees in the application.
 */

export const EDIT_SUMMARY_FRAMES_PER_SECOND = 24;

const CSV_HEADERS = [
  "sequence",
  "shot_number",
  "scene_number",
  "status",
  "reel",
  "transition",
  "source_in",
  "source_out",
  "record_in",
  "record_out",
  "clip_filename",
  "notes",
] as const;

interface Timecode {
  hours: number;
  minutes: number;
  seconds: number;
  frames: number;
}

function parseTimecode(value: string | null): Timecode | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{2}):(\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const [, hours, minutes, seconds, frames] = match;
  return {
    hours: Number(hours),
    minutes: Number(minutes),
    seconds: Number(seconds),
    frames: Number(frames),
  };
}

function toFrames(timecode: Timecode): number {
  const totalSeconds =
    timecode.hours * 3600 + timecode.minutes * 60 + timecode.seconds;
  return totalSeconds * EDIT_SUMMARY_FRAMES_PER_SECOND + timecode.frames;
}

function fromFrames(frames: number): string {
  const safeFrames = Math.max(0, Math.round(frames));
  const totalSeconds = Math.floor(safeFrames / EDIT_SUMMARY_FRAMES_PER_SECOND);
  const framePart = safeFrames % EDIT_SUMMARY_FRAMES_PER_SECOND;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds, framePart]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/** Adds two timecodes, used to build the record timeline of an EDL. */
function toFramesFromValue(value: string | null): number {
  const parsed = parseTimecode(value);
  return parsed ? toFrames(parsed) : 0;
}

function durationBetween(start: string | null, end: string | null): number {
  const parsedStart = parseTimecode(start);
  const parsedEnd = parseTimecode(end);
  if (!parsedStart || !parsedEnd) {
    return 0;
  }
  return Math.max(0, toFrames(parsedEnd) - toFrames(parsedStart));
}

function csvEscape(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function defaultReel(entry: EditEntryDto): string {
  const source = entry.reel ?? entry.shotNumber ?? "AX";
  const sanitized = source.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return (sanitized || "AX").slice(0, 8);
}

function defaultTransition(entry: EditEntryDto): string {
  const transition = (entry.transition ?? "C").toUpperCase();
  return transition.slice(0, 20);
}

/** Builds the CSV summary of a cut list. */
export function buildEditEntryCsv(entries: EditEntryDto[]): string {
  const lines = [CSV_HEADERS.join(",")];

  entries.forEach((entry, index) => {
    const row = [
      String(index + 1),
      entry.shotNumber ?? "",
      entry.sceneNumber ?? "",
      entry.status,
      defaultReel(entry),
      defaultTransition(entry),
      entry.sourceIn ?? "",
      entry.sourceOut ?? "",
      entry.recordIn ?? "",
      entry.recordOut ?? "",
      entry.clipFilename ?? "",
      entry.notes ?? "",
    ];
    lines.push(row.map(csvEscape).join(","));
  });

  return `${lines.join("\n")}\n`;
}

/**
 * Builds a CMX3600 EDL summary.
 *
 * Record timecodes are taken from the entry when they are set. Otherwise they
 * are derived from the source duration so the record timeline is continuous.
 */
export function buildEditEntryEdl(
  entries: EditEntryDto[],
  title = "SAMPADA CUT LIST",
): string {
  const lines = [`TITLE: ${title}`, "FCM: NON-DROP FRAME", ""];

  let recordCursor = 0;
  entries.forEach((entry, index) => {
    const reel = defaultReel(entry);
    const transition = defaultTransition(entry);
    const sourceIn = entry.sourceIn ?? "00:00:00:00";
    const sourceOut = entry.sourceOut ?? sourceIn;
    const duration = durationBetween(sourceIn, sourceOut);

    let recordIn: string;
    let recordOut: string;
    if (entry.recordIn && entry.recordOut) {
      recordIn = entry.recordIn;
      recordOut = entry.recordOut;
    } else {
      recordIn = fromFrames(recordCursor);
      recordOut = fromFrames(recordCursor + duration);
    }
    recordCursor = toFramesFromValue(recordOut);

    const event = String(index + 1).padStart(3, "0");
    lines.push(
      `${event}  ${reel.padEnd(8, " ")} ${"V".padEnd(4, " ")} ${transition.padEnd(4, " ")} ${sourceIn} ${sourceOut} ${recordIn} ${recordOut}`,
    );
    if (entry.clipFilename) {
      lines.push(`* FROM CLIP NAME: ${entry.clipFilename}`);
    }
    if (entry.notes) {
      lines.push(`* COMMENT: ${entry.notes.replace(/\s+/g, " ")}`);
    }
  });

  return `${lines.join("\n")}\n`;
}

/** Counts the entries per editorial status, for the summary header. */
export function summariseEditEntryStatuses(
  entries: EditEntryDto[],
): Record<EditEntryStatus, number> {
  const counts: Record<EditEntryStatus, number> = {
    PENDING: 0,
    SELECTED: 0,
    REJECTED: 0,
    ARCHIVED: 0,
  };
  for (const entry of entries) {
    counts[entry.status] += 1;
  }
  return counts;
}
