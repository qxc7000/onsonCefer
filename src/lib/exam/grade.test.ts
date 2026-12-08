import { describe, expect, it } from "vitest";
import { type AnswerSheet, gradePaper, gradePart } from "./grade";
import type {
  ChoiceQuestion,
  GapQuestion,
  MatchQuestion,
  Question,
  ReadingPaper,
  ReadingPart,
  TrueFalseQuestion,
} from "./types";
import type { ExamId } from "./spec";

/**
 * What a candidate is told they scored. Everything here is about marking
 * exactly as strictly as the real paper does — no leniency on spelling, no
 * credit for an over-long gap answer — and no stricter.
 */
function part(questions: Question[], extra: Partial<ReadingPart> = {}): ReadingPart {
  return {
    part: 1,
    instruction: "Read the text.",
    passage: { title: "A title", paragraphs: [{ text: "Body." }] },
    groups: [{ instruction: "Answer.", questions }],
    ...extra,
  };
}

function paper(parts: ReadingPart[], exam: ExamId = "ielts-academic"): ReadingPaper {
  return {
    slug: "one",
    exam,
    skill: "reading",
    title: "Paper one",
    summary: "A paper.",
    parts,
    seconds: 3600,
  };
}

const choice = (n: number, answer: number): ChoiceQuestion => ({
  kind: "choice",
  number: n,
  prompt: `Question ${n}?`,
  options: ["Alpha", "Beta", "Gamma", "Delta"],
  answer,
});

const trueFalse = (
  n: number,
  answer: TrueFalseQuestion["answer"],
  variant?: TrueFalseQuestion["variant"],
): TrueFalseQuestion => ({
  kind: "trueFalse",
  number: n,
  prompt: `Statement ${n}.`,
  answer,
  ...(variant ? { variant } : {}),
});

const match = (n: number, answer: string): MatchQuestion => ({
  kind: "match",
  number: n,
  label: `Paragraph ${n}`,
  answer,
});

const gap = (
  n: number,
  accepted: string[],
  maxWords?: number,
): GapQuestion => ({
  kind: "gap",
  number: n,
  accepted,
  ...(maxWords === undefined ? {} : { maxWords }),
});

describe("gradePart — choice", () => {
  it("marks the stored index, as a string", () => {
    const result = gradePart(paper([]), part([choice(1, 2)]), { 1: "2" });
    expect(result.score).toBe(1);
    expect(result.total).toBe(1);
  });

  it("marks a wrong index wrong", () => {
    expect(gradePart(paper([]), part([choice(1, 2)]), { 1: "0" }).score).toBe(0);
  });

  it("shows both answers as readable letters and text", () => {
    const [result] = gradePart(paper([]), part([choice(1, 2)]), {
      1: "0",
    }).results;
    expect(result.expectedLabel).toBe("C) Gamma");
    expect(result.givenLabel).toBe("A) Alpha");
  });

  it("shows nothing for an index with no option behind it", () => {
    const [result] = gradePart(paper([]), part([choice(1, 2)]), {
      1: "9",
    }).results;
    expect(result.correct).toBe(false);
    expect(result.givenLabel).toBe("");
  });
});

describe("gradePart — true/false", () => {
  it("marks each of the three values", () => {
    const questions = [
      trueFalse(1, "true"),
      trueFalse(2, "false"),
      trueFalse(3, "noInfo"),
    ];
    const sheet: AnswerSheet = { 1: "true", 2: "false", 3: "noInfo" };
    expect(gradePart(paper([]), part(questions), sheet).score).toBe(3);
  });

  it("marks a swapped answer wrong", () => {
    const sheet: AnswerSheet = { 1: "false" };
    expect(gradePart(paper([]), part([trueFalse(1, "true")]), sheet).score).toBe(
      0,
    );
  });

  it("prints the multilevel wording for a multilevel paper", () => {
    const p = paper([], "multilevel");
    const [result] = gradePart(p, part([trueFalse(1, "noInfo")]), {
      1: "noInfo",
    }).results;
    expect(result.expectedLabel).toMatch(/No Information/i);
  });

  it("prints Not Given for IELTS, and Yes/No for a views statement", () => {
    const p = paper([]);
    const information = gradePart(p, part([trueFalse(1, "noInfo")]), {}).results;
    expect(information[0].expectedLabel).toMatch(/Not Given/i);

    const views = gradePart(p, part([trueFalse(1, "true", "views")]), {
      1: "true",
    }).results;
    expect(views[0].expectedLabel).toMatch(/Yes/i);
    expect(views[0].givenLabel).toMatch(/Yes/i);
  });
});

describe("gradePart — match", () => {
  it("marks the letter", () => {
    const options = [
      { letter: "A", text: "First heading" },
      { letter: "B", text: "Second heading" },
    ];
    const result = gradePart(paper([]), part([match(1, "B")], { options }), {
      1: "B",
    });
    expect(result.score).toBe(1);
    expect(result.results[0].expectedLabel).toBe("B) Second heading");
  });

  it("is case sensitive, as the stored key is", () => {
    expect(gradePart(paper([]), part([match(1, "B")]), { 1: "b" }).score).toBe(
      0,
    );
  });

  it("falls back to the bare letter where the part has no list", () => {
    const [result] = gradePart(paper([]), part([match(1, "B")]), {
      1: "B",
    }).results;
    expect(result.expectedLabel).toBe("B");
  });
});

describe("gradePart — gap", () => {
  it("accepts any of the stored forms", () => {
    const q = part([gap(1, ["seven", "7"])]);
    expect(gradePart(paper([]), q, { 1: "seven" }).score).toBe(1);
    expect(gradePart(paper([]), q, { 1: "7" }).score).toBe(1);
    expect(gradePart(paper([]), q, { 1: "eight" }).score).toBe(0);
  });

  it("ignores case and surrounding space", () => {
    const q = part([gap(1, ["Seven"])]);
    expect(gradePart(paper([]), q, { 1: "  SEVEN  " }).score).toBe(1);
  });

  it("ignores punctuation and thousands separators", () => {
    expect(
      gradePart(paper([]), part([gap(1, ["70900"])]), { 1: "70,900" }).score,
    ).toBe(1);
    expect(
      gradePart(paper([]), part([gap(1, ["one o'clock"])]), {
        1: "one oclock",
      }).score,
    ).toBe(1);
  });

  /**
   * Normalising removes every space rather than collapsing runs of them, so
   * a compound answer marks right however it is spaced. Recorded because it
   * is more lenient than "repeated space is ignored" suggests.
   */
  it("ignores spacing inside a compound answer", () => {
    const q = part([gap(1, ["ice cream"])]);
    expect(gradePart(paper([]), q, { 1: "icecream" }).score).toBe(1);
    expect(gradePart(paper([]), q, { 1: "ice  cream" }).score).toBe(1);
  });

  // Spelling is not forgiven: a misspelt word is wrong in the real exam too.
  it("does not forgive spelling", () => {
    const q = part([gap(1, ["necessary"])]);
    expect(gradePart(paper([]), q, { 1: "neccessary" }).score).toBe(0);
  });

  it("marks an answer over the word limit wrong even when the words are right", () => {
    const q = part([gap(1, ["the red car"], 2)]);
    expect(gradePart(paper([]), q, { 1: "the red car" }).score).toBe(0);
  });

  it("allows an answer at the word limit", () => {
    const q = part([gap(1, ["red car"], 2)]);
    expect(gradePart(paper([]), q, { 1: "red car" }).score).toBe(1);
  });

  it("counts words before normalising, so extra spaces do not cost a mark", () => {
    const q = part([gap(1, ["red car"], 2)]);
    expect(gradePart(paper([]), q, { 1: "  red   car  " }).score).toBe(1);
  });

  it("shows every accepted form as the expected answer", () => {
    const [result] = gradePart(paper([]), part([gap(1, ["seven", "7"])]), {})
      .results;
    expect(result.expectedLabel).toBe("seven / 7");
  });
});

describe("blank answers", () => {
  it("marks a missing answer wrong and reports it as blank", () => {
    const [result] = gradePart(paper([]), part([choice(1, 0)]), {}).results;
    expect(result.correct).toBe(false);
    expect(result.givenLabel).toBeUndefined();
  });

  it("treats whitespace as blank", () => {
    const [result] = gradePart(paper([]), part([gap(1, ["seven"])]), {
      1: "   ",
    }).results;
    expect(result.correct).toBe(false);
    expect(result.givenLabel).toBeUndefined();
  });

  it("scores an untouched paper zero out of its question count", () => {
    const result = gradePart(
      paper([]),
      part([choice(1, 0), trueFalse(2, "true"), gap(3, ["x"])]),
      {},
    );
    expect(result.score).toBe(0);
    expect(result.total).toBe(3);
  });
});

describe("gradePaper", () => {
  const parts = [
    part([choice(1, 0), choice(2, 1)], { part: 1 }),
    part([trueFalse(3, "true"), gap(4, ["seven", "7"])], { part: 2 }),
  ];

  it("totals every part and keeps results in question order", () => {
    const result = gradePaper(paper(parts), {
      1: "0",
      2: "9",
      3: "true",
      4: "7",
    });
    expect(result.score).toBe(3);
    expect(result.total).toBe(4);
    expect(result.parts).toHaveLength(2);
    expect(result.results.map((r) => r.question.number)).toEqual([1, 2, 3, 4]);
  });

  it("keeps each part's own subtotal", () => {
    const result = gradePaper(paper(parts), { 1: "0", 2: "1", 3: "false" });
    expect(result.parts[0].score).toBe(2);
    expect(result.parts[1].score).toBe(0);
  });

  it("reads the band from the paper's own exam", () => {
    const result = gradePaper(paper(parts), {});
    expect(result.band?.label).toBe("Below 3.0");
    expect(result.bandCaveat).toBeTruthy();
  });

  it("gives a multilevel paper a multilevel band", () => {
    const result = gradePaper(paper(parts, "multilevel"), {});
    expect(result.band?.label).toBe("Below B1");
  });

  it("ignores answers to questions the paper does not contain", () => {
    const result = gradePaper(paper(parts), { 1: "0", 99: "anything" });
    expect(result.total).toBe(4);
    expect(result.score).toBe(1);
  });

  it("handles a paper with no questions at all", () => {
    const result = gradePaper(paper([part([])]), {});
    expect(result.score).toBe(0);
    expect(result.total).toBe(0);
    expect(result.results).toEqual([]);
  });
});
