import { describe, expect, it } from "vitest";
import { type Problem, hasErrors, validateReadingPaper } from "./validate";
import { IELTS_ACADEMIC, MULTILEVEL, shapeOf } from "./spec";
import type {
  Question,
  ReadingPaper,
  ReadingPart,
  SpeakingTask,
  WritingTask,
} from "./types";
import type { ExamId, SkillId } from "./spec";

/**
 * This is the only thing that decides whether a paper may be published, so
 * the test that matters most is that a correct paper comes back clean — a
 * validator that rejects everything is as useless as one that accepts
 * everything.
 */

const AUDIO = "abcdefgh.mp3";
const IMAGE = "abcdefgh.png";

function choices(from: number, count: number): Question[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: "choice" as const,
    number: from + i,
    prompt: `Question ${from + i}?`,
    options: ["Alpha", "Beta", "Gamma", "Delta"],
    answer: 1,
  }));
}

function bodyPart(questions: Question[], part: number): ReadingPart {
  return {
    part,
    instruction: `Read the text for questions.`,
    passage: {
      title: `Passage ${part}`,
      paragraphs: [{ text: "Some passage text about trees and weather." }],
    },
    groups: [{ instruction: "Choose the best answer.", questions }],
  };
}

/** A paper that must come back clean. Split evenly across the real shape. */
function validPaper(
  exam: ExamId = "ielts-academic",
  skill: SkillId = "reading",
): ReadingPaper {
  const spec = exam === "multilevel" ? MULTILEVEL : IELTS_ACADEMIC;
  const section = shapeOf(spec, skill);

  const per = Math.floor(section.questions / section.parts);
  const parts: ReadingPart[] = [];
  let next = 1;

  for (let i = 0; i < section.parts; i++) {
    const last = i === section.parts - 1;
    const count = last ? section.questions - (next - 1) : per;
    const questions = skill === "listening" || skill === "reading"
      ? choices(next, count)
      : [];
    next += questions.length;

    const part = bodyPart(questions, i + 1);
    if (skill === "listening") part.audio = { id: AUDIO, seconds: 300 };
    if (skill === "writing") {
      // Where the exam publishes its tasks, the target has to be one that
      // task actually asks for. IELTS publishes none, so 150 then 250.
      const task = section.writingTasks?.[i];
      part.writing = { wordTarget: task ? task.wordsMin : i === 0 ? 150 : 250 };
    }
    if (skill === "speaking") {
      const shape = section.speakingParts?.[i];
      part.speaking = shape
        ? {
            prepSeconds: shape.prepSeconds,
            speakSeconds: shape.speakSeconds,
            ...(shape.images > 0
              ? { imageIds: Array.from({ length: shape.images }, () => IMAGE) }
              : {}),
            ...(shape.argument
              ? { argument: { for: ["Cheaper"], against: ["Lonelier"] } }
              : {}),
          }
        : { prepSeconds: 60, speakSeconds: 120 };
    }
    parts.push(part);
  }

  return {
    slug: "paper-one",
    exam,
    skill,
    title: "Paper one",
    summary: "A paper.",
    parts,
    seconds: section.seconds,
  };
}

const errors = (paper: ReadingPaper): string[] =>
  validateReadingPaper(paper)
    .filter((p) => p.level === "error")
    .map((p) => p.message);

const warnings = (paper: ReadingPaper): string[] =>
  validateReadingPaper(paper)
    .filter((p) => p.level === "warning")
    .map((p) => p.message);

describe("a correct paper", () => {
  it("passes for every exam and skill", () => {
    for (const exam of ["multilevel", "ielts-academic"] as const) {
      for (const skill of [
        "listening",
        "reading",
        "writing",
        "speaking",
      ] as const) {
        const problems = validateReadingPaper(validPaper(exam, skill));
        expect(problems, `${exam} ${skill}`).toEqual([]);
        expect(hasErrors(problems)).toBe(false);
      }
    }
  });
});

describe("paper-level rules", () => {
  it("requires a title", () => {
    const paper = { ...validPaper(), title: "  " };
    expect(errors(paper)).toContain("No title.");
  });

  it("warns, but does not block, on a missing summary", () => {
    const paper = { ...validPaper(), summary: "" };
    expect(hasErrors(validateReadingPaper(paper))).toBe(false);
    expect(warnings(paper)).toContain("No summary for the list of papers.");
  });

  it("requires a time limit", () => {
    expect(errors({ ...validPaper(), seconds: 0 })).toContain("No time limit.");
    expect(errors({ ...validPaper(), seconds: -1 })).toContain("No time limit.");
  });

  it("accepts a slug of lowercase words joined by single hyphens", () => {
    for (const slug of ["one", "paper-one", "ielts-2026-a"]) {
      expect(errors({ ...validPaper(), slug })).not.toContain(
        "The web address may only use lowercase letters, numbers and hyphens.",
      );
    }
  });

  it("rejects a slug with capitals, spaces, underscores or stray hyphens", () => {
    for (const slug of ["Paper", "paper one", "paper_one", "-paper", "paper-", "paper--one", ""]) {
      expect(
        errors({ ...validPaper(), slug }),
        slug,
      ).toContain(
        "The web address may only use lowercase letters, numbers and hyphens.",
      );
    }
  });
});

describe("part and question counts", () => {
  it("counts parts against the exam's own shape, and names it", () => {
    const paper = validPaper();
    const short = { ...paper, parts: paper.parts.slice(0, 2) };
    // "an IELTS" but "a Multilevel" — the message is read by the author.
    expect(errors(short).join(" ")).toMatch(/2 parts — an IELTS Reading paper has 3/);

    const multilevel = validPaper("multilevel", "reading");
    expect(
      errors({ ...multilevel, parts: multilevel.parts.slice(0, 2) }).join(" "),
    ).toMatch(/2 parts — a Multilevel Reading paper has 5/);
  });

  it("counts questions against the exam's own shape", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions.pop();
    expect(errors({ ...paper, parts }).join(" ")).toMatch(/39 questions/);
  });

  // The multilevel Reading paper is 5 parts and 35 questions; IELTS is 3 and
  // 40. These numbers used to be constants in this file and were wrong for
  // the other exam.
  it("holds each exam to its own numbers, not the other's", () => {
    const multilevel = validPaper("multilevel", "reading");
    expect(validateReadingPaper(multilevel)).toEqual([]);
    expect(multilevel.parts).toHaveLength(5);

    const ielts = validPaper("ielts-academic", "reading");
    expect(validateReadingPaper(ielts)).toEqual([]);
    expect(ielts.parts).toHaveLength(3);
  });

  it("rejects two parts sharing a number", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[1].part = parts[0].part;
    expect(errors({ ...paper, parts })).toContain("Two parts share a number.");
  });
});

describe("question numbering", () => {
  it("rejects a duplicate number", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[1].number = 1;
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /Question 1 appears more than once/,
    );
  });

  it("rejects a gap in the numbering", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[5].number = 99;
    expect(errors({ ...paper, parts }).join(" ")).toMatch(/Numbering jumps/);
  });

  it("rejects numbering that does not start at 1", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    for (const part of parts) {
      for (const question of part.groups[0].questions) question.number += 10;
    }
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /Numbering starts at 11 rather than 1/,
    );
  });

  it("requires numbering to run straight through, across parts", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    // Restart part 2 at 1 rather than continuing.
    parts[1].groups[0].questions.forEach((q, i) => {
      q.number = i + 1;
    });
    expect(errors({ ...paper, parts }).join(" ")).toMatch(/Numbering jumps/);
  });
});

describe("a part's own shape", () => {
  const mutate = (fn: (part: ReadingPart) => void): ReadingPaper => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    fn(parts[0]);
    return { ...paper, parts };
  };

  it("requires an instruction", () => {
    expect(errors(mutate((p) => (p.instruction = " ")))).toContain(
      "No instruction.",
    );
  });

  it("requires a passage title", () => {
    expect(errors(mutate((p) => (p.passage.title = "")))).toContain(
      "No passage title.",
    );
  });

  it("requires passage text where the candidate reads something", () => {
    expect(errors(mutate((p) => (p.passage.paragraphs = [])))).toContain(
      "No passage text.",
    );
  });

  // Listening Part 1 of the official paper is a page of options and no text
  // at all, so an empty passage is allowed there.
  it("allows an empty passage in Listening", () => {
    const paper = validPaper("ielts-academic", "listening");
    const parts = structuredClone(paper.parts);
    parts[0].passage.paragraphs = [];
    expect(validateReadingPaper({ ...paper, parts })).toEqual([]);
  });

  it("requires questions where the section is marked by counting them", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups = [];
    expect(errors({ ...paper, parts })).toContain("No questions.");
  });

  it("refuses questions in a section marked on what the candidate produces", () => {
    const paper = validPaper("ielts-academic", "writing");
    const parts = structuredClone(paper.parts);
    parts[0].groups = [{ instruction: "x", questions: choices(1, 1) }];
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /marked on what the candidate produces, so a part cannot carry questions/,
    );
  });
});

describe("gaps written into the passage", () => {
  /** A Reading paper of 40 inline gaps whose answers are all in the text. */
  function gapPaper(): ReadingPaper {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    let next = 1;
    for (const part of parts) {
      const count = part.groups[0].questions.length;
      const numbers = Array.from({ length: count }, () => next++);
      part.passage.paragraphs = [
        { text: `Trees grow. ${numbers.map((n) => `{${n}}`).join(" ")} rain` },
      ];
      part.groups[0].questions = numbers.map((n) => ({
        kind: "gap" as const,
        number: n,
        accepted: ["rain"],
      }));
    }
    return { ...paper, parts };
  }

  it("accepts a gap whose answer appears elsewhere in the passage", () => {
    expect(validateReadingPaper(gapPaper())).toEqual([]);
  });

  it("rejects a marker in the passage with no question behind it", () => {
    const paper = gapPaper();
    const parts = structuredClone(paper.parts);
    parts[0].passage.paragraphs[0].text += " {99}";
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /gap \{99\} with no question 99 behind it/,
    );
  });

  it("rejects an inline gap the passage has no marker for", () => {
    const paper = gapPaper();
    const parts = structuredClone(paper.parts);
    parts[0].passage.paragraphs[0].text =
      parts[0].passage.paragraphs[0].text.replace("{1}", "");
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /the passage has no \{1\}/,
    );
  });

  it("rejects the same gap number twice in the passage", () => {
    const paper = gapPaper();
    const parts = structuredClone(paper.parts);
    parts[0].passage.paragraphs[0].text += " {1}";
    expect(errors({ ...paper, parts })).toContain(
      "The same gap number appears twice in the passage.",
    );
  });

  /**
   * Reading Part 1's task rule: the instruction promises the answer is a word
   * taken from elsewhere in the text, so an answer that is not there makes
   * the question unanswerable as set.
   */
  it("rejects a Reading answer that is nowhere in the passage", () => {
    const paper = gapPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "gap",
      number: 1,
      accepted: ["aardvark"],
    };
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /"aardvark" does not appear anywhere else in the passage/,
    );
  });

  // Listening's gaps look identical but are the opposite case: the answer
  // comes from the recording, and printing it in the notes would give it away.
  it("does not apply that rule to Listening", () => {
    const paper = validPaper("ielts-academic", "listening");
    const parts = structuredClone(paper.parts);
    let next = 1;
    for (const part of parts) {
      const count = part.groups[0].questions.length;
      const numbers = Array.from({ length: count }, () => next++);
      part.passage.paragraphs = [
        { text: numbers.map((n) => `{${n}}`).join(" ") },
      ];
      part.groups[0].questions = numbers.map((n) => ({
        kind: "gap" as const,
        number: n,
        accepted: ["aardvark"],
      }));
    }
    expect(validateReadingPaper({ ...paper, parts })).toEqual([]);
  });

  it("requires a sentence gap to mark where the gap goes", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "gap",
      number: 1,
      sentence: "The weather was ____.",
      accepted: ["rain"],
    };
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /The sentence has no \{1\} to mark where the gap goes/,
    );
  });

  it("accepts a sentence gap carrying its own marker", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "gap",
      number: 1,
      sentence: "The weather was {1}.",
      accepted: ["rain"],
    };
    expect(validateReadingPaper({ ...paper, parts })).toEqual([]);
  });

  it("requires at least one accepted answer", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    for (const accepted of [[], [""], ["  "]]) {
      parts[0].groups[0].questions[0] = {
        kind: "gap",
        number: 1,
        sentence: "x {1}",
        accepted,
      };
      expect(errors({ ...paper, parts })).toContain("No accepted answer.");
    }
  });

  it("rejects an accepted answer that is longer than its own word limit", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "gap",
      number: 1,
      sentence: "x {1}",
      accepted: ["the heavy rain"],
      maxWords: 2,
    };
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /longer than the 2-word limit, so it could never be marked right/,
    );
  });
});

describe("the lettered list", () => {
  function matchPaper(count = 4, optionCount = 6): ReadingPaper {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    const questions = paper.parts[0].groups[0].questions;
    const kept = questions.slice(count);
    parts[0].options = Array.from({ length: optionCount }, (_, i) => ({
      letter: String.fromCharCode(65 + i),
      text: `Heading ${i + 1}`,
    }));
    parts[0].groups[0].questions = [
      ...questions.slice(0, count).map((q, i) => ({
        kind: "match" as const,
        number: q.number,
        label: `Paragraph ${i + 1}`,
        answer: String.fromCharCode(65 + i),
      })),
      ...kept,
    ];
    return { ...paper, parts };
  }

  it("accepts matching questions with spare options", () => {
    expect(validateReadingPaper(matchPaper(4, 6))).toEqual([]);
  });

  it("requires a list when there are matching questions", () => {
    const paper = matchPaper();
    const parts = structuredClone(paper.parts);
    delete parts[0].options;
    expect(errors({ ...paper, parts })).toContain(
      "Has matching questions but no list to choose from.",
    );
  });

  // The paper always supplies more letters than questions, so exactly as many
  // is an error, not merely tight.
  it("insists on at least one spare option", () => {
    expect(errors(matchPaper(4, 4)).join(" ")).toMatch(
      /4 options for 4 questions — the paper always supplies spare options/,
    );
    expect(errors(matchPaper(4, 3)).join(" ")).toMatch(/3 options for 4/);
    expect(errors(matchPaper(4, 5))).toEqual([]);
  });

  it("rejects one option answering two questions", () => {
    const paper = matchPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[1] = {
      kind: "match",
      number: 2,
      label: "Paragraph 2",
      answer: "A",
    };
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /Option A is the answer to questions 1 and 2 — each may be used only once/,
    );
  });

  it("rejects an answer that is not one of this part's letters", () => {
    const paper = matchPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "match",
      number: 1,
      label: "Paragraph 1",
      answer: "Z",
    };
    expect(errors({ ...paper, parts }).join(" ")).toMatch(
      /Answer "Z" is not one of the options in this part/,
    );
  });

  it("requires a label", () => {
    const paper = matchPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      kind: "match",
      number: 1,
      label: " ",
      answer: "A",
    };
    expect(errors({ ...paper, parts })).toContain("No label.");
  });

  it("warns about a list nothing uses", () => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].options = [{ letter: "A", text: "Unused" }];
    expect(hasErrors(validateReadingPaper({ ...paper, parts }))).toBe(false);
    expect(warnings({ ...paper, parts })).toContain(
      "Has a lettered list but no questions using it.",
    );
  });
});

describe("multiple choice", () => {
  const withChoice = (patch: Record<string, unknown>): ReadingPaper => {
    const paper = validPaper();
    const parts = structuredClone(paper.parts);
    parts[0].groups[0].questions[0] = {
      ...parts[0].groups[0].questions[0],
      ...patch,
    } as Question;
    return { ...paper, parts };
  };

  it("requires a prompt", () => {
    expect(errors(withChoice({ prompt: "  " }))).toContain("No prompt.");
  });

  it("requires at least two options", () => {
    expect(errors(withChoice({ options: ["Only"], answer: 0 }))).toContain(
      "Fewer than two options.",
    );
  });

  it("rejects an empty option", () => {
    expect(
      errors(withChoice({ options: ["Alpha", "  "], answer: 0 })),
    ).toContain("An option is empty.");
  });

  it("rejects two identical options", () => {
    expect(
      errors(withChoice({ options: ["Alpha", "Alpha"], answer: 0 })),
    ).toContain("Two options are identical.");
  });

  it("rejects an answer index outside the options", () => {
    for (const answer of [-1, 4, 99]) {
      expect(errors(withChoice({ answer })), String(answer)).toContain(
        "The correct answer does not point at one of the options.",
      );
    }
  });

  it("accepts the first and last index", () => {
    expect(validateReadingPaper(withChoice({ answer: 0 }))).toEqual([]);
    expect(validateReadingPaper(withChoice({ answer: 3 }))).toEqual([]);
  });
});

describe("true/false", () => {
  const withTrueFalse = (
    exam: ExamId,
    patch: Record<string, unknown>,
  ): ReadingPaper => {
    const paper = validPaper(exam, "reading");
    const parts = structuredClone(paper.parts);
    const number = parts[0].groups[0].questions[0].number;
    parts[0].groups[0].questions[0] = {
      kind: "trueFalse",
      number,
      prompt: "A statement.",
      answer: "true",
      ...patch,
    } as Question;
    return { ...paper, parts };
  };

  it("requires a statement", () => {
    expect(errors(withTrueFalse("ielts-academic", { prompt: " " }))).toContain(
      "No statement.",
    );
  });

  it("allows the views variant on IELTS", () => {
    expect(
      validateReadingPaper(withTrueFalse("ielts-academic", { variant: "views" })),
    ).toEqual([]);
  });

  // The multilevel paper has only True/False/No Information.
  it("rejects the views variant on multilevel", () => {
    expect(
      errors(withTrueFalse("multilevel", { variant: "views" })).join(" "),
    ).toMatch(/has no Yes\/No\/Not Given variant — use TF rather than YN/);
  });
});

describe("per-skill fields", () => {
  const swap = (
    skill: SkillId,
    fn: (part: ReadingPart) => void,
  ): ReadingPaper => {
    const paper = validPaper("ielts-academic", skill);
    const parts = structuredClone(paper.parts);
    fn(parts[0]);
    return { ...paper, parts };
  };

  describe("listening", () => {
    it("requires a recording", () => {
      expect(
        errors(swap("listening", (p) => delete p.audio)),
      ).toContain("No recording. Add one at the top of this part.");
    });

    it("rejects an id that is not an audio file", () => {
      expect(
        errors(swap("listening", (p) => (p.audio = { id: IMAGE }))).join(" "),
      ).toMatch(/is not an audio file id/);
      expect(
        errors(swap("listening", (p) => (p.audio = { id: "../x.mp3" }))).join(
          " ",
        ),
      ).toMatch(/is not an audio file id/);
    });

    it("warns when the recording's length is unknown", () => {
      const paper = swap("listening", (p) => (p.audio = { id: AUDIO }));
      expect(hasErrors(validateReadingPaper(paper))).toBe(false);
      expect(warnings(paper).join(" ")).toMatch(/length is unknown/);
    });
  });

  describe("writing", () => {
    it("requires a word count", () => {
      expect(errors(swap("writing", (p) => delete p.writing))).toContain(
        "No word count. Set WORDS to what the task asks for.",
      );
    });

    it("warns about a target that looks wrong", () => {
      const paper = swap(
        "writing",
        (p) => (p.writing = { wordTarget: 5 } as WritingTask),
      );
      expect(hasErrors(validateReadingPaper(paper))).toBe(false);
      expect(warnings(paper).join(" ")).toMatch(/A target of 5 words looks wrong/);
    });

    it("rejects a chart that is not an image id", () => {
      expect(
        errors(
          swap(
            "writing",
            (p) => (p.writing = { wordTarget: 150, imageId: AUDIO }),
          ),
        ).join(" "),
      ).toMatch(/is not an image file id/);
    });

    it("accepts a chart that is an image id", () => {
      expect(
        validateReadingPaper(
          swap(
            "writing",
            (p) => (p.writing = { wordTarget: 150, imageId: IMAGE }),
          ),
        ),
      ).toEqual([]);
    });
  });

  describe("speaking", () => {
    it("requires timings", () => {
      expect(errors(swap("speaking", (p) => delete p.speaking))).toContain(
        "No timings. Set SPEAK to how long they talk for, and PREP to their thinking time.",
      );
    });

    it("requires a speaking time above zero", () => {
      for (const speakSeconds of [0, -1]) {
        expect(
          errors(
            swap(
              "speaking",
              (p) =>
                (p.speaking = { prepSeconds: 0, speakSeconds } as SpeakingTask),
            ),
          ),
        ).toContain(
          "SPEAK must be more than zero — there is nothing to record otherwise.",
        );
      }
    });

    it("allows no thinking time", () => {
      expect(
        validateReadingPaper(
          swap(
            "speaking",
            (p) => (p.speaking = { prepSeconds: 0, speakSeconds: 60 }),
          ),
        ),
      ).toEqual([]);
    });
  });

  /**
   * A part must not carry another section's fields. This is how a paper
   * pasted in under the wrong SKILL shows up, which is the mistake it was
   * written to catch.
   */
  describe("a field from the wrong section", () => {
    it("rejects AUDIO outside Listening", () => {
      for (const skill of ["reading", "writing", "speaking"] as const) {
        expect(
          errors(swap(skill, (p) => (p.audio = { id: AUDIO }))).join(" "),
          skill,
        ).toMatch(/AUDIO belongs to a different section/);
      }
    });

    it("rejects WORDS outside Writing", () => {
      for (const skill of ["reading", "listening", "speaking"] as const) {
        expect(
          errors(swap(skill, (p) => (p.writing = { wordTarget: 150 }))).join(" "),
          skill,
        ).toMatch(/WORDS belongs to a different section/);
      }
    });

    it("rejects PREP/SPEAK outside Speaking", () => {
      for (const skill of ["reading", "listening", "writing"] as const) {
        expect(
          errors(
            swap(
              skill,
              (p) => (p.speaking = { prepSeconds: 0, speakSeconds: 60 }),
            ),
          ).join(" "),
          skill,
        ).toMatch(/PREP\/SPEAK belongs to a different section/);
      }
    });

    it("says which section the paper actually is, with the right article", () => {
      expect(
        errors(swap("reading", (p) => (p.audio = { id: AUDIO }))).join(" "),
      ).toMatch(/this is a Reading paper/);
      expect(
        errors(swap("listening", (p) => (p.writing = { wordTarget: 150 }))).join(
          " ",
        ),
      ).toMatch(/this is a Listening paper/);
    });
  });
});

describe("hasErrors", () => {
  const problem = (level: Problem["level"]): Problem => ({
    level,
    where: "Paper",
    message: "x",
  });

  it("is false for nothing and for warnings alone", () => {
    expect(hasErrors([])).toBe(false);
    expect(hasErrors([problem("warning"), problem("warning")])).toBe(false);
  });

  it("is true as soon as one error is present", () => {
    expect(hasErrors([problem("warning"), problem("error")])).toBe(true);
  });
});

/**
 * The multilevel Speaking shape — eight parts, fixed times, pictures on four
 * of them, one motion argued — is held in spec.ts, and the validator is the
 * only thing that stops a paper being published against it. One block per
 * way of getting it wrong.
 */
describe("a multilevel Speaking part against the published shape", () => {
  /** A correct multilevel paper for one skill, with one part altered. */
  const bend = (
    skill: SkillId,
    partIndex: number,
    fn: (part: ReadingPart) => void,
  ): ReadingPaper => {
    const paper = validPaper("multilevel", skill);
    const parts = structuredClone(paper.parts);
    fn(parts[partIndex]);
    return { ...paper, parts };
  };

  it("accepts the correct paper, so these tests mean something", () => {
    expect(validateReadingPaper(validPaper("multilevel", "speaking"))).toEqual([]);
  });

  it("rejects thinking time where the exam allows none", () => {
    // Part 1 gets no preparation. Giving it 60 seconds makes the mock easier
    // than the exam it rehearses.
    expect(
      errors(bend("speaking", 0, (p) => (p.speaking!.prepSeconds = 60))).join(" "),
    ).toMatch(/PREP is 60s, but part 1 of the exam allows 0s/);
  });

  it("rejects missing thinking time where the exam allows it", () => {
    expect(
      errors(bend("speaking", 6, (p) => (p.speaking!.prepSeconds = 0))).join(" "),
    ).toMatch(/PREP is 0s, but part 7 of the exam allows 60s/);
  });

  it("rejects the wrong speaking time", () => {
    expect(
      errors(bend("speaking", 3, (p) => (p.speaking!.speakSeconds = 30))).join(" "),
    ).toMatch(/SPEAK is 30s, but part 4 of the exam allows 45s/);
  });

  it("rejects a part with no pictures where the exam shows two", () => {
    expect(
      errors(bend("speaking", 3, (p) => delete p.speaking!.imageIds)).join(" "),
    ).toMatch(/Part 4 shows 2 pictures, but 0 are set/);
  });

  it("rejects one picture where the exam shows two", () => {
    expect(
      errors(bend("speaking", 4, (p) => (p.speaking!.imageIds = [IMAGE]))).join(" "),
    ).toMatch(/Part 5 shows 2 pictures, but 1 is set/);
  });

  it("rejects pictures on a part that shows none", () => {
    expect(
      errors(bend("speaking", 0, (p) => (p.speaking!.imageIds = [IMAGE]))).join(" "),
    ).toMatch(/Part 1 shows no pictures, but 1 is set/);
  });

  it("accepts the one picture part seven shows", () => {
    expect(
      validateReadingPaper(
        bend("speaking", 6, (p) => (p.speaking!.imageIds = [IMAGE])),
      ),
    ).toEqual([]);
  });

  it("rejects a picture that is not an image id", () => {
    expect(
      errors(bend("speaking", 3, (p) => (p.speaking!.imageIds = [IMAGE, AUDIO]))).join(" "),
    ).toMatch(/is not an image file id/);
  });

  it("rejects a picture id that climbs out of the media folder", () => {
    expect(
      errors(bend("speaking", 6, (p) => (p.speaking!.imageIds = ["../x.png"]))).join(" "),
    ).toMatch(/is not an image file id/);
  });

  it("rejects the motion part with no lists to argue it from", () => {
    expect(
      errors(bend("speaking", 7, (p) => delete p.speaking!.argument)).join(" "),
    ).toMatch(/Part 8 argues a motion\. Add the FOR and AGAINST lines/);
  });

  it("rejects an argument on a part that asks a question", () => {
    expect(
      errors(
        bend("speaking", 2, (p) => (p.speaking!.argument = { for: ["a"], against: ["b"] })),
      ).join(" "),
    ).toMatch(/Part 3 asks a question rather than arguing a motion/);
  });

  it("rejects an argument with only one side", () => {
    for (const argument of [
      { for: ["Cheaper"], against: [] },
      { for: [], against: ["Lonelier"] },
      { for: [], against: [] },
    ]) {
      expect(
        errors(bend("speaking", 7, (p) => (p.speaking!.argument = argument))).join(" "),
      ).toMatch(/An argument needs points on both sides/);
    }
  });

  it("still sits eight parts", () => {
    const paper = validPaper("multilevel", "speaking");
    expect(paper.parts).toHaveLength(8);
    expect(errors({ ...paper, parts: paper.parts.slice(0, 3) }).join(" ")).toMatch(
      /3 parts — a Multilevel Speaking paper has 8/,
    );
  });
});

describe("a multilevel Writing task against the published lengths", () => {
  const bend = (partIndex: number, wordTarget: number): ReadingPaper => {
    const paper = validPaper("multilevel", "writing");
    const parts = structuredClone(paper.parts);
    parts[partIndex].writing = { wordTarget };
    return { ...paper, parts };
  };

  it("accepts the length each task asks for", () => {
    for (const [index, target] of [[0, 50], [1, 135], [2, 190]] as const) {
      expect(validateReadingPaper(bend(index, target)), `part ${index + 1}`).toEqual([]);
    }
  });

  it("accepts both ends of a task's range", () => {
    expect(validateReadingPaper(bend(1, 120))).toEqual([]);
    expect(validateReadingPaper(bend(1, 150))).toEqual([]);
  });

  it("rejects a target the task does not ask for", () => {
    // 150 words is IELTS Task 1. On this paper it is task 1.1, which asks
    // for about 50 — the old warning would have let this through.
    expect(errors(bend(0, 150)).join(" ")).toMatch(
      /WORDS is 150, but task 1\.1 asks for about 50 words/,
    );
    expect(errors(bend(1, 250)).join(" ")).toMatch(
      /WORDS is 250, but task 1\.2 asks for 120–150 words/,
    );
    expect(errors(bend(2, 100)).join(" ")).toMatch(
      /WORDS is 100, but task 2 asks for 180–200 words/,
    );
  });

  it("still sets three tasks", () => {
    const paper = validPaper("multilevel", "writing");
    expect(paper.parts).toHaveLength(3);
    expect(errors({ ...paper, parts: paper.parts.slice(0, 2) }).join(" ")).toMatch(
      /2 parts — a Multilevel Writing paper has 3/,
    );
  });
});

/** A valid Listening paper with every recording stripped off. */
function listeningPaperWithoutAudio() {
  const paper = validPaper("multilevel", "listening");
  for (const part of paper.parts) delete part.audio;
  return paper;
}

describe("a Listening paper with no recordings", () => {
  it("is still an error, so it can never be published", () => {
    // The import stores it anyway — the script is written long before the
    // audio exists — but publishing reads this list and refuses.
    const paper = listeningPaperWithoutAudio();
    const problems = validateReadingPaper(paper);
    const noAudio = problems.filter((p) => p.code === "NO_AUDIO");
    expect(noAudio).toHaveLength(paper.parts.length);
    expect(noAudio.every((p) => p.level === "error")).toBe(true);
    expect(hasErrors(problems)).toBe(true);
  });

  it("marks every missing recording, so none is quietly forgotten", () => {
    const paper = listeningPaperWithoutAudio();
    const where = validateReadingPaper(paper)
      .filter((p) => p.code === "NO_AUDIO")
      .map((p) => p.where);
    expect(new Set(where).size).toBe(paper.parts.length);
  });
});

describe("a free sample", () => {
  /*
   * A sample is one short part, deliberately. Before this was carried
   * through from the database, the validator held it to the full exam's
   * part and question counts, so every sample failed the publish gate and
   * /sample was a 404 on every machine.
   */
  const sample = (skill: SkillId = "reading"): ReadingPaper => {
    const full = validPaper("multilevel", skill);
    return { ...full, sample: true, parts: full.parts.slice(0, 1) };
  };

  it("is not held to the exam's part count", () => {
    expect(errors(sample())).not.toContainEqual(expect.stringContaining("parts —"));
  });

  it("is not held to the exam's question count", () => {
    expect(errors(sample())).not.toContainEqual(expect.stringContaining("questions —"));
  });

  it("publishes clean, for every section", () => {
    for (const skill of ["listening", "reading", "writing", "speaking"] as SkillId[]) {
      expect(errors(sample(skill))).toEqual([]);
    }
  });

  it("is still held to everything else", () => {
    // The counts are the only exemption. A sample with no title is still
    // a broken paper.
    expect(errors({ ...sample(), title: "  " })).toContain("No title.");
  });

  it("without the flag, a short paper is still refused", () => {
    const short = { ...validPaper("multilevel", "reading"), parts: validPaper("multilevel", "reading").parts.slice(0, 1) };
    expect(errors(short).some((m) => m.includes("parts —"))).toBe(true);
  });
});
