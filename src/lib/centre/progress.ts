import { scaled } from "@/lib/exam/dev-time";
import { MULTILEVEL, type SkillId } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";

/**
 * The rules that decide what a resumed attempt gets back.
 *
 * Kept apart from resume.ts, which talks to the database, so these can be
 * tested the way the rest of this project's logic is: no database, no DOM,
 * no filesystem.
 */

/** What the browser saves as the candidate works. All fields optional: an older save must still load. */
export type SectionProgress = {
  /** Listening and Reading: answers by question number. */
  sheet?: Record<string, string>;
  /** Listening: how many plays of each part's recording have been used. */
  plays?: Record<string, number>;
  /** Which part was on screen, so they come back where they left off. */
  partIndex?: number;
  /** Speaking: parts already recorded and uploaded. */
  recorded?: number[];
  /** Milliseconds since the epoch, for choosing between this and the browser's copy. */
  savedAt?: number;
};

/** How much work a saved copy holds. Used to refuse a save that would lose some. */
export function weight(p: SectionProgress): number {
  return Object.keys(p.sheet ?? {}).length + (p.recorded ?? []).length;
}

/**
 * Whether an incoming save should replace what is stored.
 *
 * Work is only ever added during a section, so a save holding less than
 * what is already there came from a runner that mounted empty or a stale
 * tab. Refusing it is the difference between a reload costing nothing and
 * a reload costing every answer.
 */
export function shouldReplace(incoming: SectionProgress, held: SectionProgress): boolean {
  return weight(incoming) >= weight(held);
}

/** Of two saved copies, the one written last. */
export function newest(a: SectionProgress | null, b: SectionProgress | null): SectionProgress {
  if (!a) return b ?? {};
  if (!b) return a;
  return (a.savedAt ?? 0) >= (b.savedAt ?? 0) ? a : b;
}

/** The limit for a section, including the transfer phase where there is one. */
export function limitSeconds(skill: SkillId): number {
  const s = MULTILEVEL.sections.find((x) => x.id === skill);
  if (!s) return 0;
  // scaled() is the only reader of DEV_TIME_SCALE, and returns the number
  // unchanged in production. See src/lib/exam/dev-time.ts.
  return scaled(s.seconds + (s.transferSeconds ?? 0));
}


/**
 * How long after the writing clock a student has to send their photos.
 *
 * Writing is the one section whose clock does not end the section: the
 * pages still have to be photographed and sent. Pages that arrive after
 * this window are still taken — refusing them would lose the work — and
 * flagged late for the teacher.
 */
export const UPLOAD_WINDOW_SECONDS = 20 * 60;

/**
 * The photo window, shortened by DEV_TIME_SCALE like every other clock.
 *
 * It has to be: the deadline that decides "late" is measured from the same
 * `startedAt` as the section clock, so if one is scaled and the other is
 * not, a rehearsal can never reach the late case and the countdown on
 * screen disagrees with the server that judges it.
 */
export function uploadWindowSeconds(): number {
  return scaled(UPLOAD_WINDOW_SECONDS);
}

/** When the photos stop being on time, in milliseconds since the epoch. */
export function uploadDeadline(startedAt: Date): number {
  return startedAt.getTime() + (limitSeconds("writing") + uploadWindowSeconds()) * 1000;
}

export type ResumeState = {
  sittingId: string;
  skill: SkillId;
  paper: ReadingPaper;
  /** Seconds left on the server's reckoning. 0 means the time ran out while they were away. */
  secondsLeft: number;
  /** Whole-section limit, so the runner can show the clock honestly. */
  totalSeconds: number;
  progress: SectionProgress;
  /** True when the time ran out while nobody was looking at the screen. */
  expired: boolean;
};

