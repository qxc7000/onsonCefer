import { prisma } from "@/lib/db/client";
import { getPaper } from "@/lib/db/papers";
import { type SkillId } from "@/lib/exam/spec";
import { limitSeconds, type ResumeState, type SectionProgress } from "./progress";

export type { ResumeState } from "./progress";

import type { ReadingPaper } from "@/lib/exam/types";

/**
 * Picking an interrupted sitting back up.
 *
 * A centre PC can be reloaded, crash, or be closed by a candidate who
 * meant to press something else. None of that may cost an attempt, so
 * everything needed to carry on lives on the server: when the section
 * started, and what has been done since.
 *
 * The clock is always `limit − (now − startedAt)`. It is never read from
 * the browser, because a reload would reset it and a clever candidate
 * could reload their way to unlimited time.
 */

const DB_TO_SKILL: Record<string, SkillId> = {
  LISTENING: "listening",
  READING: "reading",
  WRITING: "writing",
  SPEAKING: "speaking",
};

/**
 * The section this student is in the middle of, if any.
 *
 * Only ever one: a sitting runs its sections in order, so the oldest
 * unfinished one is the one they were on.
 */
export async function resumeFor(studentId: string): Promise<ResumeState | null> {
  const section = await prisma.sittingSection.findFirst({
    where: { state: "IN_PROGRESS", sitting: { studentId } },
    // Nulls last: a section already under way is the one they were on.
    orderBy: [{ startedAt: { sort: "asc", nulls: "first" } }],
    select: {
      sittingId: true,
      skill: true,
      paperId: true,
      startedAt: true,
      progress: true,
    },
  });
  if (!section || !section.paperId) return null;

  const skill = DB_TO_SKILL[section.skill];
  if (!skill) return null;

  // By id, not by "in use": the candidate must get back the paper they
  // started, even if the centre has since put a different one in use.
  const row = await prisma.paper.findUnique({
    where: { id: section.paperId },
    select: { slug: true },
  });
  // Unpublished or deleted under them. Nothing can be resumed, and
  // pretending otherwise would show an empty exam.
  if (!row) return null;
  const paper = await getPaper("multilevel", skill, row.slug);
  if (!paper) return null;

  const total = limitSeconds(skill);
  // Null means they never got into this section — the sitting was created
  // and then interrupted before this one began. Full time, nothing lost.
  const gone = section.startedAt
    ? Math.floor((Date.now() - section.startedAt.getTime()) / 1000)
    : 0;
  const left = Math.max(0, total - gone);

  return {
    sittingId: section.sittingId,
    skill,
    paper,
    secondsLeft: left,
    totalSeconds: total,
    progress: (section.progress as SectionProgress | null) ?? {},
    expired: left === 0 && section.startedAt !== null,
  };
}
