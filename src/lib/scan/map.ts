import type { Document, Page } from "./pdf";
import { ALL_SKILLS, type SkillId } from "@/lib/exam/spec";

/** Where a marker was found, and the line that matched — so it can be checked. */
export type Mark = {
  page: number;
  line: string;
  kind: "test" | "section" | "questions" | "answers";
  /** For a test marker, its number. For a section, which section. */
  test?: number;
  skill?: SkillId;
  /** For a questions marker, the range printed on the page. */
  from?: number;
  to?: number;
};

export type Found = {
  test: number;
  skill: SkillId;
  /** First and last page of this section, by position in the file. */
  startPage: number;
  endPage: number;
  /** The line the start was recognised from, for the operator to check. */
  evidence: string;
  /** How many passages or sections were counted inside it. */
  parts: number;
  /** The highest question number printed inside it. */
  questions: number;
};

export type Map_ = {
  pages: number;
  scanned: boolean;
  marks: Mark[];
  found: Found[];
  /** Pages that look like an answer key rather than a paper. */
  answerPages: number[];
};

/* --------------------------------------------------------- patterns -- */

/* Deliberately narrow. A loose pattern that matches the word "test" inside a
   sentence produces a map that is wrong in a way nobody notices, which is
   worse than a map with gaps the operator can see and fix. */

const TEST = /^\s*(?:PRACTICE\s+)?TEST\s+(\d{1,2})\s*$/i;
const PASSAGE = /^\s*READING\s+PASSAGE\s+(\d)\b/i;
const SECTION_N = /^\s*(?:SECTION|PART)\s+(\d)\s*$/i;
const SKILL_HEAD = /^\s*(LISTENING|READING|WRITING|SPEAKING)\b/i;
const TASK = /^\s*WRITING\s+TASK\s+(\d)\b/i;
const QUESTIONS = /^\s*Questions?\s+(\d{1,2})\s*[-–—]\s*(\d{1,2})\b/i;
const ANSWERS = /^\s*(ANSWER\s+KEY|ANSWERS?|LISTENING\s+ANSWERS)\s*$/i;

/**
 * Everything the file says about its own structure.
 *
 * Nothing here guesses. It records what it saw and where, and the line it
 * saw it on, so that a boundary the operator disagrees with can be pointed
 * at rather than argued with.
 */
export function readMarks(doc: Document): Mark[] {
  const marks: Mark[] = [];

  for (const page of doc.pages) {
    for (const raw of page.text.split("\n")) {
      const line = raw.trim();
      if (line === "" || line.length > 80) continue;

      const test = TEST.exec(line);
      if (test) {
        marks.push({ page: page.index, line, kind: "test", test: Number(test[1]) });
        continue;
      }

      const answers = ANSWERS.exec(line);
      if (answers) {
        marks.push({ page: page.index, line, kind: "answers" });
        continue;
      }

      const questions = QUESTIONS.exec(line);
      if (questions) {
        marks.push({
          page: page.index,
          line,
          kind: "questions",
          from: Number(questions[1]),
          to: Number(questions[2]),
        });
        continue;
      }

      const skill = skillOf(line);
      if (skill) marks.push({ page: page.index, line, kind: "section", skill });
    }
  }

  return marks;
}

function skillOf(line: string): SkillId | null {
  if (PASSAGE.test(line)) return "reading";
  if (TASK.test(line)) return "writing";

  const head = SKILL_HEAD.exec(line);
  if (head) {
    const word = head[1].toLowerCase();
    if (ALL_SKILLS.includes(word as SkillId)) return word as SkillId;
  }
  return null;
}

/**
 * Sections, each with the pages it covers.
 *
 * A section runs from where it was first named to the page before the next
 * section starts. The last one runs to the answer key, or to the end.
 */
export function buildMap(doc: Document): Map_ {
  const marks = readMarks(doc);
  const answerPages = marks.filter((m) => m.kind === "answers").map((m) => m.page);
  const firstAnswerPage = answerPages.length > 0 ? Math.min(...answerPages) : Infinity;

  // Which test each page belongs to, carried forward from the last TEST line.
  const testAt = new Map<number, number>();
  let current = 1;
  for (const page of doc.pages) {
    const started = marks.find((m) => m.kind === "test" && m.page === page.index);
    if (started?.test) current = started.test;
    testAt.set(page.index, current);
  }

  // The first time each section is named inside each test starts it.
  type Start = { test: number; skill: SkillId; page: number; line: string };
  const starts: Start[] = [];
  for (const mark of marks) {
    if (mark.kind !== "section" || !mark.skill) continue;
    if (mark.page >= firstAnswerPage) continue;
    const test = testAt.get(mark.page) ?? 1;
    if (starts.some((s) => s.test === test && s.skill === mark.skill)) continue;
    starts.push({ test, skill: mark.skill, page: mark.page, line: mark.line });
  }

  starts.sort((a, b) => a.page - b.page);

  const found: Found[] = starts.map((start, i) => {
    const next = starts[i + 1];
    const endPage = Math.min(
      next ? next.page - 1 : doc.pages.length,
      firstAnswerPage === Infinity ? doc.pages.length : firstAnswerPage - 1,
    );

    const inside = (m: Mark) => m.page >= start.page && m.page <= endPage;

    // A Reading section counts its passages; the others count their parts.
    const parts =
      start.skill === "reading"
        ? countLines(doc.pages, start.page, endPage, PASSAGE)
        : start.skill === "writing"
          ? countLines(doc.pages, start.page, endPage, TASK)
          : countLines(doc.pages, start.page, endPage, SECTION_N);

    const highest = marks
      .filter((m) => m.kind === "questions" && inside(m))
      .reduce((n, m) => Math.max(n, m.to ?? 0), 0);

    return {
      test: start.test,
      skill: start.skill,
      startPage: start.page,
      endPage,
      evidence: start.line,
      parts,
      questions: highest,
    };
  });

  return { pages: doc.pages.length, scanned: doc.scanned, marks, found, answerPages };
}

function countLines(
  pages: Page[],
  from: number,
  to: number,
  pattern: RegExp,
): number {
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.index < from || page.index > to) continue;
    for (const raw of page.text.split("\n")) {
      const hit = pattern.exec(raw.trim());
      if (hit) seen.add(hit[1]);
    }
  }
  return seen.size;
}
