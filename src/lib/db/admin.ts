import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { EXAM_FROM_DB, SKILL_FROM_DB, partExtras } from "@/lib/db/map";
import { type Problem, validateReadingPaper } from "@/lib/exam/validate";
import type { ReadingPaper } from "@/lib/exam/types";
import type { ExamId } from "@/lib/exam/spec";

/** The slug stem each exam's papers are named from. */
export const SLUG_PREFIX: Record<ExamId, string> = {
  multilevel: "multilevel",
  "ielts-academic": "ielts",
};

export type PaperSummary = {
  id: string;
  slug: string;
  /** The owner's name for it: "Mock 1 — Listening". */
  title: string;
  /** What a student is shown instead: "Mock 1". Null on older papers. */
  mockName: string | null;
  summary: string;
  skill: string;
  exam: string;
  seconds: number;
  published: boolean;
  inUse: boolean;
  /** Offered free to anyone, and measured against itself rather than the exam. */
  freeSample: boolean;
  parts: number;
  questions: number;
  /** Parts with anything in them, for the sections that have no questions. */
  started: number;
  updatedAt: Date;
  problems: Problem[];
};

const fullInclude = {
  parts: {
    orderBy: { number: "asc" },
    include: {
      paragraphs: { orderBy: { order: "asc" } },
      options: { orderBy: { order: "asc" } },
      groups: {
        orderBy: { order: "asc" },
        include: { questions: { orderBy: { order: "asc" } } },
      },
    },
  },
} satisfies Prisma.PaperInclude;

type FullPaper = Prisma.PaperGetPayload<{ include: typeof fullInclude }>;

const TF_FROM_DB = { TRUE_: "true", FALSE_: "false", NO_INFO: "noInfo" } as const;
const TFV_FROM_DB = { INFORMATION: "information", VIEWS: "views" } as const;

/** Database rows to the domain paper, tolerantly: a half-written question
 *  becomes an obviously-invalid one so validation can report it, rather than
 *  throwing and leaving the author with a blank screen. */
export function toDomainPaper(row: FullPaper): ReadingPaper {
  return {
    slug: row.slug,
    exam: EXAM_FROM_DB[row.exam],
    skill: SKILL_FROM_DB[row.skill],
    title: row.title,
    ...(row.mockName ? { mockName: row.mockName } : {}),
    summary: row.summary,
    seconds: row.seconds,
    parts: row.parts.map((part) => ({
      part: part.number,
      instruction: part.instruction,
      layout: part.layout === "TEXTS" ? "texts" : "passage",
      ...(part.script ? { script: part.script } : {}),
      ...partExtras(part),
      passage: {
        title: part.title,
        intro: part.intro ?? undefined,
        paragraphs: part.paragraphs.map((p) => ({
          label: p.label ?? undefined,
          text: p.text,
        })),
      },
      options:
        part.options.length > 0
          ? part.options.map((o) => ({ letter: o.letter, text: o.text }))
          : undefined,
      optionsTitle: part.optionsTitle ?? undefined,
      groups: part.groups.map((group) => ({
        instruction: group.instruction,
        questions: group.questions.map((q) => {
          switch (q.kind) {
            case "CHOICE":
              return {
                kind: "choice" as const,
                number: q.number,
                prompt: q.prompt ?? "",
                options: q.choices,
                answer: q.answerIndex ?? -1,
              };
            case "TRUE_FALSE":
              return {
                kind: "trueFalse" as const,
                number: q.number,
                prompt: q.prompt ?? "",
                answer: q.answerTf ? TF_FROM_DB[q.answerTf] : "true",
                // INFORMATION is the default, so it is left off — see the
                // same note in src/lib/db/papers.ts.
                ...(q.tfVariant === "VIEWS" ? { variant: TFV_FROM_DB.VIEWS } : {}),
              };
            case "MATCH":
              return {
                kind: "match" as const,
                number: q.number,
                label: q.label ?? "",
                answer: q.answerLetter ?? "",
              };
            case "GAP":
              return {
                kind: "gap" as const,
                number: q.number,
                sentence: q.sentence ?? undefined,
                accepted: q.accepted,
                ...(q.maxWords !== null ? { maxWords: q.maxWords } : {}),
              };
          }
        }),
      })),
    })),
  };
}

export async function listAllPapers(): Promise<PaperSummary[]> {
  // Most recently touched first: the library is a place to pick work back
  // up, not a catalogue to browse.
  const rows = await prisma.paper.findMany({
    orderBy: { updatedAt: "desc" },
    include: fullInclude,
  });

  return rows.map((row) => {
    const domain = toDomainPaper(row);
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      mockName: row.mockName,
      summary: row.summary,
      skill: SKILL_FROM_DB[row.skill],
      exam: EXAM_FROM_DB[row.exam],
      seconds: row.seconds,
      published: row.published,
      inUse: row.inUse,
      freeSample: row.freeSample,
      parts: row.parts.length,
      questions: row.parts.reduce(
        (total, part) =>
          total + part.groups.reduce((n, g) => n + g.questions.length, 0),
        0,
      ),
      started: row.parts.filter(
        (part) =>
          part.title.trim() !== "" ||
          part.instruction.trim() !== "" ||
          part.paragraphs.length > 0,
      ).length,
      updatedAt: row.updatedAt,
      problems: validateReadingPaper(domain),
    };
  });
}

/** One paper with its database ids intact, for editing. */
export async function getPaperForEdit(id: string) {
  const row = await prisma.paper.findUnique({ where: { id }, include: fullInclude });
  if (!row) return null;
  return { row, domain: toDomainPaper(row), problems: validateReadingPaper(toDomainPaper(row)) };
}

export async function getPartForEdit(partId: string) {
  const part = await prisma.part.findUnique({
    where: { id: partId },
    include: {
      paper: true,
      paragraphs: { orderBy: { order: "asc" } },
      options: { orderBy: { order: "asc" } },
      groups: {
        orderBy: { order: "asc" },
        include: { questions: { orderBy: { order: "asc" } } },
      },
    },
  });
  return part;
}

/* ------------------------------------------------------------- dashboard -- */

export type Coverage = {
  exam: string;
  examName: string;
  skill: string;
  skillName: string;
  published: number;
  drafts: number;
  questions: number;
};

export type Dashboard = {
  papers: number;
  published: number;
  drafts: number;
  questions: number;
  /** Papers that cannot be published until their errors are fixed. */
  withErrors: number;
  /** Papers that are fine but carry warnings. */
  withWarnings: number;
  /** One row per exam × section, so gaps are visible. */
  coverage: Coverage[];
  /** The most recently touched papers, for picking work back up. */
  recent: { id: string; title: string; exam: string; published: boolean; updatedAt: string }[];
  /** Writing and Speaking papers handed in. Nothing is marked yet. */
  submissions: number;
  /** Uploaded recordings and images, and how many no paper refers to. */
  media: { files: number; unused: number };
};

/**
 * Everything the dashboard shows, counted from the database. Nothing here is
 * estimated or hardcoded — if a number cannot be derived from stored data, it
 * is not on the dashboard.
 */
export async function getDashboard(): Promise<Dashboard> {
  const { ALL_EXAMS } = await import("@/lib/exam/spec");
  const { listMedia } = await import("@/lib/media");
  const [rows, submissions, files] = await Promise.all([
    prisma.paper.findMany({ orderBy: { updatedAt: "desc" }, include: fullInclude }),
    prisma.submission.count(),
    listMedia(),
  ]);

  // A file nothing points at is either waiting to be used or was forgotten;
  // either way it is worth seeing, since each one is megabytes on disk.
  const used = new Set<string>();
  for (const row of rows) {
    for (const part of row.parts) {
      if (part.audioId) used.add(part.audioId);
      if (part.imageId) used.add(part.imageId);
    }
  }

  let questions = 0;
  let withErrors = 0;
  let withWarnings = 0;

  for (const row of rows) {
    const domain = toDomainPaper(row);
    const problems = validateReadingPaper(domain);
    if (problems.some((p) => p.level === "error")) withErrors++;
    else if (problems.some((p) => p.level === "warning")) withWarnings++;
    questions += row.parts.reduce(
      (total, part) =>
        total + part.groups.reduce((n, g) => n + g.questions.length, 0),
      0,
    );
  }

  const coverage: Coverage[] = [];
  for (const exam of ALL_EXAMS) {
    for (const section of exam.sections) {
      const mine = rows.filter(
        (r) =>
          r.exam === (exam.id === "ielts-academic" ? "IELTS_ACADEMIC" : "MULTILEVEL") &&
          r.skill === section.id.toUpperCase(),
      );
      coverage.push({
        exam: exam.id,
        examName: exam.name,
        skill: section.id,
        skillName: section.name,
        published: mine.filter((r) => r.published).length,
        drafts: mine.filter((r) => !r.published).length,
        questions: mine.reduce(
          (total, r) =>
            total +
            r.parts.reduce(
              (n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0),
              0,
            ),
          0,
        ),
      });
    }
  }

  return {
    papers: rows.length,
    published: rows.filter((r) => r.published).length,
    drafts: rows.filter((r) => !r.published).length,
    questions,
    withErrors,
    withWarnings,
    coverage,
    recent: rows.slice(0, 5).map((r) => ({
      id: r.id,
      title: r.title,
      exam: r.exam,
      published: r.published,
      updatedAt: r.updatedAt.toISOString(),
    })),
    submissions,
    media: {
      files: files.length,
      unused: files.filter((file) => !used.has(file.id)).length,
    },
  };
}
