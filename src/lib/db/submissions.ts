import { prisma } from "@/lib/db/client";
import { EXAM_TO_DB, SKILL_TO_DB } from "@/lib/db/map";
import type { ExamId, SkillId } from "@/lib/exam/spec";

/**
 * What a candidate handed in for one part. Writing fills in text and words;
 * Speaking fills in the recording's id and length.
 */
export type SubmittedResponse = {
  partNumber: number;
  text?: string;
  words?: number;
  audioId?: string;
  audioSeconds?: number;
};

/**
 * Stores one sitting. There are no student accounts yet, so a submission is
 * anonymous and its id is the only way back to it — which is why the id is
 * returned to the browser.
 */
export async function saveSubmission(
  paperId: string,
  responses: SubmittedResponse[],
): Promise<string> {
  const submission = await prisma.submission.create({
    data: {
      paperId,
      responses: {
        create: responses.map((response) => ({
          partNumber: response.partNumber,
          text: response.text ?? null,
          words: response.words ?? null,
          audioId: response.audioId ?? null,
          audioSeconds: response.audioSeconds ?? null,
        })),
      },
    },
    select: { id: true },
  });
  return submission.id;
}

/** The paper's id, if it is published under this exam and section. */
export async function publishedPaperId(
  exam: ExamId,
  skill: SkillId,
  slug: string,
): Promise<string | null> {
  const row = await prisma.paper.findFirst({
    where: {
      slug,
      skill: SKILL_TO_DB[skill],
      published: true,
      exam: EXAM_TO_DB[exam],
    },
    select: { id: true },
  });
  return row?.id ?? null;
}

export type StoredSubmission = {
  id: string;
  createdAt: Date;
  reviewedAt: Date | null;
  paper: { slug: string; title: string; skill: string; exam: string };
  responses: {
    partNumber: number;
    text: string | null;
    words: number | null;
    audioId: string | null;
    audioSeconds: number | null;
  }[];
};

export async function getSubmission(
  id: string,
): Promise<StoredSubmission | null> {
  return prisma.submission.findUnique({
    where: { id },
    select: {
      id: true,
      createdAt: true,
      reviewedAt: true,
      paper: { select: { slug: true, title: true, skill: true, exam: true } },
      responses: {
        orderBy: { partNumber: "asc" },
        select: {
          partNumber: true,
          text: true,
          words: true,
          audioId: true,
          audioSeconds: true,
        },
      },
    },
  });
}

export type SubmissionRow = {
  id: string;
  createdAt: Date;
  paperTitle: string;
  paperSlug: string;
  skill: string;
  exam: string;
  /** Parts answered out of the parts the paper has. */
  answered: number;
  parts: number;
  /** Words across every part, for Writing. */
  words: number;
  /** Seconds recorded across every part, for Speaking. */
  seconds: number;
};

/** Everything handed in, newest first, for the admin panel. */
export async function listSubmissions(limit = 100): Promise<SubmissionRow[]> {
  const rows = await prisma.submission.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      paper: {
        select: {
          title: true,
          slug: true,
          skill: true,
          exam: true,
          _count: { select: { parts: true } },
        },
      },
      responses: {
        select: { text: true, words: true, audioId: true, audioSeconds: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt,
    paperTitle: row.paper.title,
    paperSlug: row.paper.slug,
    skill: row.paper.skill,
    exam: row.paper.exam,
    // A part counts as answered if something came back for it — text that is
    // not just whitespace, or a recording.
    answered: row.responses.filter(
      (r) => (r.text !== null && r.text.trim() !== "") || r.audioId !== null,
    ).length,
    parts: row.paper._count.parts,
    words: row.responses.reduce((sum, r) => sum + (r.words ?? 0), 0),
    seconds: row.responses.reduce((sum, r) => sum + (r.audioSeconds ?? 0), 0),
  }));
}

export async function countSubmissions(): Promise<number> {
  return prisma.submission.count();
}
