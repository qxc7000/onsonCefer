import type { Prisma } from "@/generated/prisma";
import { scaled } from "@/lib/exam/dev-time";
import { prisma } from "@/lib/db/client";
import {
  EXAM_FROM_DB,
  EXAM_TO_DB,
  SKILL_FROM_DB,
  SKILL_TO_DB,
  partExtras,
} from "@/lib/db/map";
import type { ExamId, SkillId } from "@/lib/exam/spec";
import type {
  MatchOption,
  Paragraph,
  Question,
  QuestionGroup,
  ReadingPaper,
  ReadingPart,
} from "@/lib/exam/types";

/** Everything needed to build one domain paper, in a single query. */
const paperInclude = {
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

type PaperRow = Prisma.PaperGetPayload<{ include: typeof paperInclude }>;
type QuestionRow = PaperRow["parts"][number]["groups"][number]["questions"][number];

const TFV_FROM_DB = { INFORMATION: "information", VIEWS: "views" } as const;

const TF_FROM_DB = {
  TRUE_: "true",
  FALSE_: "false",
  NO_INFO: "noInfo",
} as const;

/**
 * Database row to domain question. Throws rather than guessing: a row that
 * cannot make a valid question is a bug worth seeing, not a question to
 * silently render wrong in front of a candidate.
 */
function toQuestion(row: QuestionRow): Question {
  switch (row.kind) {
    case "CHOICE":
      if (row.prompt === null || row.answerIndex === null) {
        throw new Error(`Question ${row.number} is CHOICE but has no prompt or answer`);
      }
      return {
        kind: "choice",
        number: row.number,
        prompt: row.prompt,
        options: row.choices,
        answer: row.answerIndex,
      };

    case "TRUE_FALSE":
      if (row.prompt === null || row.answerTf === null) {
        throw new Error(`Question ${row.number} is TRUE_FALSE but has no prompt or answer`);
      }
      return {
        kind: "trueFalse",
        number: row.number,
        prompt: row.prompt,
        answer: TF_FROM_DB[row.answerTf],
        // INFORMATION is the documented default, so it is left off rather
        // than spelled out — otherwise a paper whose author never mentioned a
        // variant would come back from the database carrying one.
        ...(row.tfVariant === "VIEWS" ? { variant: TFV_FROM_DB.VIEWS } : {}),
      };

    case "MATCH":
      if (row.label === null || row.answerLetter === null) {
        throw new Error(`Question ${row.number} is MATCH but has no label or answer`);
      }
      return {
        kind: "match",
        number: row.number,
        label: row.label,
        answer: row.answerLetter,
      };

    case "GAP":
      if (row.accepted.length === 0) {
        throw new Error(`Question ${row.number} is GAP but accepts nothing`);
      }
      return {
        kind: "gap",
        number: row.number,
        sentence: row.sentence ?? undefined,
        accepted: row.accepted,
        ...(row.maxWords !== null ? { maxWords: row.maxWords } : {}),
      };
  }
}

function toPart(row: PaperRow["parts"][number]): ReadingPart {
  const paragraphs: Paragraph[] = row.paragraphs.map((p) => ({
    label: p.label ?? undefined,
    text: p.text,
  }));

  const options: MatchOption[] = row.options.map((o) => ({
    letter: o.letter,
    text: o.text,
  }));

  const groups: QuestionGroup[] = row.groups.map((g) => ({
    instruction: g.instruction,
    questions: g.questions.map(toQuestion),
  }));

  return {
    part: row.number,
    instruction: row.instruction,
    layout: row.layout === "TEXTS" ? "texts" : "passage",
    passage: {
      title: row.title,
      intro: row.intro ?? undefined,
      paragraphs,
    },
    options: options.length > 0 ? options : undefined,
    optionsTitle: row.optionsTitle ?? undefined,
    groups,
    ...partExtras(row),
  };
}

function toPaper(row: PaperRow): ReadingPaper {
  return {
    slug: row.slug,
    exam: EXAM_FROM_DB[row.exam],
    skill: SKILL_FROM_DB[row.skill],
    title: row.title,
    ...(row.mockName ? { mockName: row.mockName } : {}),
    summary: row.summary,
    // Shortened only when DEV_TIME_SCALE is set outside production.
    seconds: scaled(row.seconds),
    ...(row.freeSample ? { sample: true } : {}),
    parts: row.parts.map(toPart),
  };
}

/** Published papers for one exam and section, newest last. */
export async function listPapers(
  exam: ExamId,
  skill: SkillId,
): Promise<ReadingPaper[]> {
  const rows = await prisma.paper.findMany({
    where: { skill: SKILL_TO_DB[skill], published: true, exam: EXAM_TO_DB[exam] },
    orderBy: { createdAt: "asc" },
    include: paperInclude,
  });
  return rows.map(toPaper);
}

/**
 * One published paper, scoped to both the exam and the section — so an IELTS
 * slug cannot be opened under /multilevel, and a Reading slug cannot be opened
 * as Listening.
 */
export async function getPaper(
  exam: ExamId,
  skill: SkillId,
  slug: string,
): Promise<ReadingPaper | null> {
  const row = await prisma.paper.findFirst({
    where: {
      slug,
      skill: SKILL_TO_DB[skill],
      published: true,
      exam: EXAM_TO_DB[exam],
    },
    include: paperInclude,
  });
  return row === null ? null : toPaper(row);
}

/** Published reading papers for one exam, newest last. */
export async function listReadingPapers(exam: ExamId): Promise<ReadingPaper[]> {
  return listPapers(exam, "reading");
}

/** One published reading paper belonging to this exam, or null. */
export async function getReadingPaper(
  exam: ExamId,
  slug: string,
): Promise<ReadingPaper | null> {
  return getPaper(exam, "reading", slug);
}

/** Counts for one exam's section boxes: published papers per skill. */
export async function countPublishedPapers(
  exam: ExamId,
): Promise<Record<string, number>> {
  const rows = await prisma.paper.groupBy({
    by: ["skill"],
    where: { published: true, exam: EXAM_TO_DB[exam] },
    _count: { _all: true },
  });
  return Object.fromEntries(
    rows.map((r) => [r.skill.toLowerCase(), r._count._all]),
  );
}
