import type { PaperSummary } from "@/lib/db/admin";
import { type SkillId, isSkillId, shapeOf, specFor } from "@/lib/exam/spec";
import type { ExamId } from "@/lib/exam/spec";

/**
 * What the library shows for one paper.
 *
 * The numbers come from the section's own shape, never from a figure typed
 * here — a Multilevel Reading paper is 35 questions and an IELTS one is 40,
 * and only spec.ts knows that.
 */
export type Row = {
  id: string;
  title: string;
  exam: ExamId;
  skill: SkillId;
  examName: string;
  skillName: string;
  /** Where the paper has got to, against what a finished one needs. */
  done: number;
  target: number;
  /** "questions", "tasks" or "parts", depending on how the section is built. */
  unit: string;
  status: Status;
  /** Live is "a candidate could sit this"; In use is "/centre is serving it
      right now". Only one paper per section can be In use. */
  inUse: boolean;
  /** Out of the way. Hidden from the library unless you ask for it. */
  archived: boolean;
  updatedAt: Date;
};

export type Status = "not-started" | "in-progress" | "ready" | "live";

export const STATUS_LABEL: Record<Status, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  ready: "Ready",
  live: "Live",
};

/** An untitled paper still has to be identifiable in a list of forty. */
export function titleOf(row: Row): string {
  return row.title.trim() === ""
    ? `Untitled ${row.examName} ${row.skillName}`
    : row.title;
}

export function toRow(paper: PaperSummary): Row | null {
  if (!isSkillId(paper.skill)) return null;
  const exam = paper.exam === "ielts-academic" ? "ielts-academic" : "multilevel";
  const spec = specFor(exam);
  const section = shapeOf(spec, paper.skill);

  // Writing and Speaking are marked on what the candidate produces, so they
  // have no questions to count. Their progress is parts with anything in them.
  const counted = section.questions > 0;
  const done = counted ? paper.questions : paper.started;
  /*
   * A free sample is one short part, not the exam, so measuring it
   * against the exam's totals would show it as permanently unfinished —
   * "6 / 35" on something that is complete. It is measured against
   * itself instead.
   */
  const target = paper.freeSample
    ? (counted ? paper.questions : paper.parts) || 1
    : counted
      ? section.questions
      : section.parts;

  const errors = paper.problems.some((p) => p.level === "error");

  return {
    id: paper.id,
    title: paper.title,
    exam,
    skill: paper.skill,
    examName: spec.name,
    skillName: section.name,
    done,
    target,
    unit: counted ? "" : paper.skill === "writing" ? " tasks" : " parts",
    status: paper.published
      ? "live"
      : done === 0
        ? "not-started"
        : errors
          ? "in-progress"
          : "ready",
    inUse: paper.inUse,
    archived: paper.archived,
    updatedAt: paper.updatedAt,
  };
}

/** "2h", "3d", "just now" — short enough to sit at the end of a dense row. */
export function ago(then: Date, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - then.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.round(days / 7);
  if (weeks < 5) return `${weeks}w`;
  return `${Math.round(days / 30)}mo`;
}
