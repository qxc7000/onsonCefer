import type { Prisma } from "@/generated/prisma";
import { EXAM_TO_DB, SKILL_TO_DB } from "@/lib/db/map";
import type { Question, ReadingPaper } from "@/lib/exam/types";

/**
 * Turns a domain paper into the nested `create` a Prisma write needs.
 *
 * This existed twice — once in the seed script, once in the paste importer —
 * and the two drifted: new fields were added to one and not the other, so a
 * pasted Listening paper kept its recording and a seeded one lost it. One
 * copy now, used by both.
 */

const TF_TO_DB = {
  true: "TRUE_",
  false: "FALSE_",
  noInfo: "NO_INFO",
} as const;

function questionRow(question: Question, order: number) {
  const base = { number: question.number, order };

  switch (question.kind) {
    case "choice":
      return {
        ...base,
        kind: "CHOICE" as const,
        prompt: question.prompt,
        choices: question.options,
        answerIndex: question.answer,
      };
    case "trueFalse":
      return {
        ...base,
        kind: "TRUE_FALSE" as const,
        prompt: question.prompt,
        answerTf: TF_TO_DB[question.answer],
        tfVariant:
          question.variant === "views"
            ? ("VIEWS" as const)
            : ("INFORMATION" as const),
      };
    case "match":
      return {
        ...base,
        kind: "MATCH" as const,
        label: question.label,
        answerLetter: question.answer,
      };
    case "gap":
      return {
        ...base,
        kind: "GAP" as const,
        sentence: question.sentence ?? null,
        accepted: question.accepted,
        maxWords: question.maxWords ?? null,
      };
  }
}

/**
 * The whole paper as one nested create.
 *
 * `published` is the caller's decision: the seed publishes what it loads,
 * because those are the authored papers the site is meant to serve, while the
 * paste importer always saves a draft so nothing reaches candidates unchecked.
 */
export function paperCreateData(
  paper: ReadingPaper,
  published: boolean,
): Prisma.PaperCreateInput {
  return {
    slug: paper.slug,
    skill: SKILL_TO_DB[paper.skill],
    exam: EXAM_TO_DB[paper.exam],
    title: paper.title,
    mockName: paper.mockName ?? null,
    summary: paper.summary,
    seconds: paper.seconds,
    published,
    // Declared in the paper's own text, so a sample is a sample from the
    // moment it is imported rather than after somebody remembers to flag it.
    freeSample: paper.sample === true,
    parts: {
      create: paper.parts.map((part) => ({
        number: part.part,
        instruction: part.instruction,
        layout: part.layout === "texts" ? ("TEXTS" as const) : ("PASSAGE" as const),
        title: part.passage.title,
        intro: part.passage.intro ?? null,
        optionsTitle: part.optionsTitle ?? null,

        // The per-skill columns. A part carries at most one skill's worth;
        // validation refuses any mixture before a write gets this far.
        audioId: part.audio?.id ?? null,
        audioSeconds: part.audio?.seconds ?? null,
        wordTarget: part.writing?.wordTarget ?? null,
        imageId: part.writing?.imageId ?? null,
        prepSeconds: part.speaking?.prepSeconds ?? null,
        speakSeconds: part.speaking?.speakSeconds ?? null,
        speakingImageIds: part.speaking?.imageIds ?? [],
        argumentFor: part.speaking?.argument?.for ?? [],
        argumentAgainst: part.speaking?.argument?.against ?? [],
        script: part.script ?? null,

        paragraphs: {
          create: part.passage.paragraphs.map((paragraph, order) => ({
            label: paragraph.label ?? null,
            text: paragraph.text,
            order,
          })),
        },
        options: {
          create: (part.options ?? []).map((option, order) => ({
            letter: option.letter,
            text: option.text,
            order,
          })),
        },
        groups: {
          create: part.groups.map((group, order) => ({
            instruction: group.instruction,
            order,
            questions: {
              create: group.questions.map((question, index) =>
                questionRow(question, index),
              ),
            },
          })),
        },
      })),
    },
  };
}
