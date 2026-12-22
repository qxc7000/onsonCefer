import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { getPaper } from "@/lib/db/papers";
import { mockNameOf } from "@/lib/exam/mock-name";
import { EXAM_FROM_DB } from "@/lib/db/map";
import type { ReadingPaper } from "@/lib/exam/types";
import { currentRole } from "./roles";

/**
 * Papers waiting on a teacher's eyes.
 *
 * Drafts are included on purpose — reviewing is what happens *before*
 * publishing, so a list of only live papers would be a list of things it
 * is too late to change.
 *
 * Nothing here is an attempt. No sitting is created, no score is kept,
 * and a teacher going through a paper leaves no trace in anybody's
 * results.
 */

export type ReviewPaper = {
  id: string;
  slug: string;
  /** The owner's title, "Mock 1 — Listening". */
  title: string;
  /** The mock it belongs to, which the list groups by: "Mock 1". */
  mockName: string;
  /** "Listening", capitalised: the exam's own word, in both languages. */
  skill: string;
  published: boolean;
  /** How many parts they have already said something about. */
  done: number;
  parts: number;
  /** Any part they marked "needs changes". */
  needsChanges: number;
};

/** The section names as they are printed: the exam's own words. */
const SECTION_LABEL = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
} as const;

/**
 * `studentId` is whose verdicts to count as "done" — null for the owner,
 * who reads the list to see what the teachers are looking at but whose
 * account is not a Student and so can hold no Review row.
 */
export async function forReview(studentId: string | null): Promise<ReviewPaper[]> {
  const rows = await prisma.paper.findMany({
    where: { forReview: true, archived: false },
    orderBy: [{ skill: "asc" }, { title: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      mockName: true,
      skill: true,
      published: true,
      _count: { select: { parts: true } },
      reviews: studentId ? { where: { studentId }, select: { part: true, good: true } } : false,
    },
  });

  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    mockName: mockNameOf(p),
    skill: SECTION_LABEL[p.skill],
    published: p.published,
    parts: p._count.parts,
    done: new Set((p.reviews ?? []).map((r) => r.part)).size,
    needsChanges: (p.reviews ?? []).filter((r) => !r.good).length,
  }));
}

/** The paper itself, for a teacher who is allowed to review. */
export async function paperForReview(
  id: string,
): Promise<{ paper: ReadingPaper; scripts: Record<number, string> } | null> {
  // Any teacher may review; reviewing is reading, not marking, so it is
  // not tied to the section they mark. The owner may read it too — they
  // cannot leave a verdict, which the page says on the page.
  const staff = await currentStaff();
  if (!staff) {
    const studentId = await currentStudentId();
    if (!studentId) return null;
    if (!(await currentRole())) return null;
  }

  const row = await prisma.paper.findFirst({
    where: { id, forReview: true, archived: false },
    select: {
      slug: true,
      skill: true,
      exam: true,
      parts: { orderBy: { number: "asc" }, select: { number: true, script: true } },
    },
  });
  if (!row) return null;

  const paper = await getPaper(EXAM_FROM_DB[row.exam], SKILL_FROM_DB[row.skill], row.slug);
  if (!paper) return null;

  // Listening scripts travel beside the paper rather than inside it: the
  // runner is the candidate's screen, and a candidate must never be given
  // the words they are meant to be listening for.
  const scripts: Record<number, string> = {};
  for (const part of row.parts) if (part.script) scripts[part.number] = part.script;

  return { paper, scripts };
}
