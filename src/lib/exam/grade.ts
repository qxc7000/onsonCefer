import { type ScoreBand, bandFor, shapeOf, specFor, trueFalseLabels } from "./spec";
import {
  LETTERS,
  type Question,
  type TrueFalseQuestion,
  type ReadingPaper,
  type ReadingPart,
  questionsOfPart,
} from "./types";

/** What the candidate wrote or selected, keyed by question number. */
export type AnswerSheet = Record<number, string | undefined>;

export type QuestionResult = {
  question: Question;
  correct: boolean;
  /** The correct answer, as a label the candidate can read. */
  expectedLabel: string;
  /** What they gave, as a readable label. Undefined if left blank. */
  givenLabel: string | undefined;
};

export type PartResult = {
  part: ReadingPart;
  results: QuestionResult[];
  score: number;
  total: number;
};

export type PaperResult = {
  parts: PartResult[];
  /** Flat, in question order. */
  results: QuestionResult[];
  score: number;
  total: number;
  /**
   * The band the raw mark falls in, per the exam's own approximate guide, or
   * null where the board publishes no conversion for this section. Null means
   * show the raw mark and say that no band can be given — never a guess.
   */
  band: ScoreBand | null;
  /** Printed with the band so it is never passed off as an official score. */
  bandCaveat?: string;
};

/**
 * Reads the wording from the paper's own exam and the question's own variant,
 * so an IELTS "views of the writer" statement prints Yes/No/Not Given while a
 * factual one prints True/False/Not Given.
 */
function trueFalseLabel(
  paper: ReadingPaper,
  question: TrueFalseQuestion,
  value: string,
): string {
  const labels = trueFalseLabels(specFor(paper.exam), question.variant);
  return value === "true"
    ? labels.true
    : value === "false"
      ? labels.false
      : value === "noInfo"
        ? labels.notGiven
        : "";
}

/**
 * Typed answers are compared loosely: case, surrounding space, repeated space
 * and punctuation are all ignored. Spelling is not — a misspelt word is wrong
 * in the real exam too. Thousands separators are stripped so that "70,900"
 * and "70900" are the same number.
 */
function normalise(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?"'’]/g, "")
    .replace(/\s/g, "");
}

function isCorrect(question: Question, given: string | undefined): boolean {
  if (given === undefined) return false;

  switch (question.kind) {
    case "choice":
      return given === String(question.answer);
    case "trueFalse":
    case "match":
      return given === question.answer;
    case "gap": {
      // "NO MORE THAN THREE WORDS" is a marking rule, not a hint — an answer
      // over the limit is wrong even if the words themselves are right.
      if (question.maxWords !== undefined) {
        const words = given.trim().split(/\s+/).filter((w) => w !== "").length;
        if (words > question.maxWords) return false;
      }
      return question.accepted.some(
        (accepted) => normalise(accepted) === normalise(given),
      );
    }
  }
}

/** A value rendered as something the candidate can read back. */
function label(
  paper: ReadingPaper,
  part: ReadingPart,
  question: Question,
  value: string | undefined,
): string {
  if (value === undefined || value === "") return "";

  switch (question.kind) {
    case "choice": {
      const index = Number(value);
      const option = question.options[index];
      return option === undefined ? "" : `${LETTERS[index]}) ${option}`;
    }
    case "match": {
      const option = part.options?.find((o) => o.letter === value);
      return option === undefined ? value : `${option.letter}) ${option.text}`;
    }
    case "trueFalse":
      return trueFalseLabel(paper, question, value);
    case "gap":
      return value;
  }
}

/** The correct answer, rendered for display. Gaps show every accepted form. */
function expectedLabel(
  paper: ReadingPaper,
  part: ReadingPart,
  question: Question,
): string {
  if (question.kind === "gap") return question.accepted.join(" / ");
  const stored =
    question.kind === "choice" ? String(question.answer) : question.answer;
  return label(paper, part, question, stored);
}

export function gradePart(
  paper: ReadingPaper,
  part: ReadingPart,
  sheet: AnswerSheet,
): PartResult {
  const results = questionsOfPart(part).map((question) => {
    const given = sheet[question.number];
    const blank = given === undefined || given.trim() === "";
    return {
      question,
      correct: isCorrect(question, given),
      expectedLabel: expectedLabel(paper, part, question),
      givenLabel: blank ? undefined : label(paper, part, question, given),
    };
  });

  return {
    part,
    results,
    score: results.filter((r) => r.correct).length,
    total: results.length,
  };
}

export function gradePaper(
  paper: ReadingPaper,
  sheet: AnswerSheet,
): PaperResult {
  const section = shapeOf(specFor(paper.exam), paper.skill);
  const parts = paper.parts.map((part) => gradePart(paper, part, sheet));
  const results = parts.flatMap((p) => p.results);
  const score = results.filter((r) => r.correct).length;

  return {
    parts,
    results,
    score,
    total: results.length,
    band: bandFor(section, score),
    bandCaveat: section.bandCaveat,
  };
}
