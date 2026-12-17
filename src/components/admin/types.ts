// Shapes the admin views expect. Map your Prisma rows to these on the server; the views never touch the database.

export type Section = "L" | "R" | "W" | "S";

export const SECTION_NAME: Record<Section, string> = {
  L: "Listening",
  R: "Reading",
  W: "Writing",
  S: "Speaking",
};
export const SECTION_ORDER: Section[] = ["L", "R", "W", "S"];

export type SectionState = {
  state: "in_progress" | "awaiting_upload" | "marking" | "done";
  /** Score out of 75 when an official or approximate conversion exists, else null. */
  score75: number | null;
  /** Raw mark, shown when score75 is null (e.g. Writing before its conversion is set). */
  raw: number | null;
  rawMax: number | null;
};

export type SittingRow = {
  id: string;
  number: number;
  name: string;
  username: string | null; // Telegram @username, without the @
  date: string; // YYYY-MM-DD, local date of the sitting
  kind: "full" | "single";
  sections: Partial<Record<Section, SectionState>>;
  writingPages: Array<{ id: string; url: string }>;
  result: { status: "waiting" | "sent" | "failed"; message: string | null };
};

export type TeacherSlot = { id: string; name: string; login: string; waiting: number } | null;

/**
 * Where an attempt was sat, and whether its pages came in late.
 *
 * The teacher is told because it changes what they are looking at: a
 * photographed script from a kitchen table is not a scanned one from the
 * desk, and a late upload is the centre's call rather than theirs.
 */
export type AttemptTag = "centre" | "online" | "late";

export type QueueItem = { id: string; number: number; date: string; count: number; tags: AttemptTag[] };
export type RecentItem = { id: string; number: number; score: string };

export type MarkPart = { key: string; label?: string; max: number | null };

export type MarkingItem = {
  id: string;
  number: number;
  date: string;
  tags: AttemptTag[];
  pages?: Array<{ id: string; url: string }>; // Writing
  recordings?: Array<{ stage: string; part: number; question: string; url: string; seconds: number }>; // Speaking
};

/** [raw, score75] pairs, exact lookup only. null means no official conversion. */
export type Conversion = Array<[number, number]> | null;
