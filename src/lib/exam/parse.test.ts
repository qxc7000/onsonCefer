import { describe, expect, it } from "vitest";
import { parseReadingPaper } from "./parse";
import { serialiseReadingPaper } from "./serialise";
import type { ReadingPaper } from "./types";

/**
 * `parse.ts` reads the paper format and `serialise.ts` writes it. They are
 * tested together because the pair has one job between them: a paper must
 * survive being written out, edited as text, and read back unchanged. A
 * round trip that loses a field is a paper that quietly changes on export.
 */
const ok = (source: string) => {
  const result = parseReadingPaper(source);
  expect(result.problems).toEqual([]);
  expect(result.paper).not.toBeNull();
  return result.paper!;
};

const messages = (source: string) =>
  parseReadingPaper(source).problems.map((p) => p.message);

function roundTrip(paper: ReadingPaper): ReadingPaper {
  return ok(serialiseReadingPaper(paper));
}

describe("the header", () => {
  const header = [
    "TITLE Reading Paper 2",
    "SLUG reading-paper-2",
    "EXAM ielts-academic",
    "SKILL reading",
    "SUMMARY Leaves and a noticeboard",
    "MINUTES 60",
    "",
    "=== PART 1",
    "INSTRUCTION Read the text.",
    "TITLE THE COLOUR BENEATH THE GREEN",
    "",
    "A maple leaf is green.",
  ].join("\n");

  it("reads every field", () => {
    const paper = ok(header);
    expect(paper.title).toBe("Reading Paper 2");
    expect(paper.slug).toBe("reading-paper-2");
    expect(paper.exam).toBe("ielts-academic");
    expect(paper.skill).toBe("reading");
    expect(paper.summary).toBe("Leaves and a noticeboard");
    expect(paper.seconds).toBe(3600);
  });

  it("turns MINUTES into seconds", () => {
    expect(ok(header.replace("MINUTES 60", "MINUTES 30")).seconds).toBe(1800);
  });

  it("reports a missing TITLE", () => {
    expect(messages(header.replace("TITLE Reading Paper 2\n", ""))).toContain(
      "No TITLE for the paper.",
    );
  });

  it("reports an unknown directive in the header, with its line", () => {
    const result = parseReadingPaper(
      header.replace("SUMMARY", "SUMMERY"),
    );
    expect(result.problems[0].message).toMatch(/Expected TITLE, SLUG/);
    expect(result.problems[0].line).toBe(5);
  });

  it("ignores blank lines in the header", () => {
    expect(ok(header.replace("MINUTES 60", "\n\nMINUTES 60\n\n"))).toBeTruthy();
  });
});

describe("question forms from the documented grammar", () => {
  const wrap = (body: string) =>
    [
      "TITLE Paper",
      "SLUG paper",
      "EXAM ielts-academic",
      "SKILL reading",
      "SUMMARY A paper",
      "MINUTES 60",
      "",
      "=== PART 1",
      "INSTRUCTION Read it.",
      "TITLE A TITLE",
      "",
      "The pigment sits in the leaf. The trip measured kilometres.",
      "",
      "QUESTIONS",
      body,
    ].join("\n");

  it("reads a GAP with alternatives separated by a slash", () => {
    const paper = ok(wrap(["30 GAP The trip measured about {30} km.", "= 70900 / 70,900"].join("\n")));
    expect(paper.parts[0].groups[0].questions[0]).toEqual({
      kind: "gap",
      number: 30,
      sentence: "The trip measured about {30} km.",
      accepted: ["70900", "70,900"],
    });
  });

  it("reads a GAP with no sentence as one that sits in the passage", () => {
    const paper = ok(wrap(["1 GAP", "= pigment"].join("\n")));
    const question = paper.parts[0].groups[0].questions[0];
    expect(question).toMatchObject({ kind: "gap", accepted: ["pigment"] });
    expect("sentence" in question && question.sentence).toBeFalsy();
  });

  it("reads a CHOICE and takes the star as the answer", () => {
    const paper = ok(
      wrap(
        [
          "21 CHOICE The Laufmaschine differed in that it …",
          "- had wheels of unequal size.",
          "* had no pedals.",
          "- was made of iron.",
        ].join("\n"),
      ),
    );
    expect(paper.parts[0].groups[0].questions[0]).toEqual({
      kind: "choice",
      number: 21,
      prompt: "The Laufmaschine differed in that it …",
      options: [
        "had wheels of unequal size.",
        "had no pedals.",
        "was made of iron.",
      ],
      answer: 1,
    });
  });

  it("reads TF with TRUE, FALSE and NI", () => {
    for (const [written, stored] of [
      ["TRUE", "true"],
      ["FALSE", "false"],
      ["NI", "noInfo"],
    ] as const) {
      const paper = ok(wrap([`25 TF A statement.`, `= ${written}`].join("\n")));
      expect(paper.parts[0].groups[0].questions[0]).toMatchObject({
        kind: "trueFalse",
        answer: stored,
      });
    }
  });

  it("reads YN as the views variant, with YES, NO and NG", () => {
    for (const [written, stored] of [
      ["YES", "true"],
      ["NO", "false"],
      ["NG", "noInfo"],
    ] as const) {
      const paper = ok(wrap([`26 YN The writer believes it.`, `= ${written}`].join("\n")));
      expect(paper.parts[0].groups[0].questions[0]).toMatchObject({
        kind: "trueFalse",
        answer: stored,
        variant: "views",
      });
    }
  });

  it("reads a MATCH and its letter", () => {
    const paper = ok(
      [
        "TITLE Paper",
        "SLUG paper",
        "EXAM ielts-academic",
        "SKILL reading",
        "SUMMARY A paper",
        "MINUTES 60",
        "",
        "=== PART 1",
        "INSTRUCTION Choose a heading.",
        "TITLE BORROWING THE DRILL",
        "OPTIONS-TITLE List of headings:",
        "OPTIONS",
        "A More than money saved",
        "B A quieter way to shop",
        "E Something else",
        "",
        "I | What the shelves hold instead is objects.",
        "",
        "QUESTIONS",
        "15 MATCH Paragraph I",
        "= E",
      ].join("\n"),
    );
    const part = paper.parts[0];
    expect(part.optionsTitle).toBe("List of headings:");
    expect(part.options).toEqual([
      { letter: "A", text: "More than money saved" },
      { letter: "B", text: "A quieter way to shop" },
      { letter: "E", text: "Something else" },
    ]);
    expect(part.passage.paragraphs[0]).toEqual({
      label: "I",
      text: "What the shelves hold instead is objects.",
    });
    expect(part.groups[0].questions[0]).toEqual({
      kind: "match",
      number: 15,
      label: "Paragraph I",
      answer: "E",
    });
  });
});

describe("round trip", () => {
  /** One paper carrying every field the format can express. */
  const everything: ReadingPaper = {
    slug: "everything",
    exam: "ielts-academic",
    skill: "reading",
    title: "Everything",
    summary: "A paper with every feature",
    seconds: 3600,
    parts: [
      {
        part: 1,
        instruction: "Read the text and fill the gaps.",
        // The parser states the default; see "normalises layout" below.
        layout: "passage",
        passage: {
          title: "THE COLOUR BENEATH THE GREEN",
          intro: "An unnumbered lead-in.",
          paragraphs: [
            { text: "A maple leaf holds a {1} beneath the green." },
            { label: "II", text: "A second paragraph, labelled." },
          ],
        },
        groups: [
          {
            instruction: "",
            questions: [
              { kind: "gap", number: 1, accepted: ["pigment"], maxWords: 2 },
              {
                kind: "gap",
                number: 2,
                sentence: "The trip measured {2} kilometres.",
                accepted: ["70900", "70,900"],
                maxWords: 2,
              },
            ],
          },
          {
            instruction: "Choose the best answer.",
            questions: [
              {
                kind: "choice",
                number: 3,
                prompt: "Which is true?",
                options: ["First", "Second", "Third"],
                answer: 2,
              },
              {
                kind: "trueFalse",
                number: 4,
                prompt: "A factual statement.",
                answer: "noInfo",
              },
              {
                kind: "trueFalse",
                number: 5,
                prompt: "A statement about the writer's views.",
                answer: "false",
                variant: "views",
              },
            ],
          },
        ],
      },
      {
        part: 2,
        instruction: "Match the headings.",
        layout: "texts",
        optionsTitle: "List of headings:",
        options: [
          { letter: "A", text: "First heading" },
          { letter: "B", text: "Second heading" },
          { letter: "C", text: "Third heading" },
        ],
        passage: {
          title: "BORROWING THE DRILL",
          paragraphs: [{ label: "I", text: "What the shelves hold." }],
        },
        groups: [
          {
            instruction: "",
            questions: [
              { kind: "match", number: 6, label: "Paragraph I", answer: "B" },
            ],
          },
        ],
      },
    ],
  };

  it("survives a paper carrying every field", () => {
    expect(roundTrip(everything)).toEqual(everything);
  });

  it("survives a Listening paper with its recording", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "listening",
      seconds: 1800,
      parts: [
        {
          part: 1,
          instruction: "Listen and answer.",
          layout: "passage",
          passage: { title: "SECTION ONE", paragraphs: [] },
          audio: { id: "abcdefgh.mp3", seconds: 300 },
          groups: [
            { instruction: "", questions: [{ kind: "gap", number: 1, accepted: ["x"] }] },
          ],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("survives a Writing paper with its target and chart", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "writing",
      seconds: 3600,
      parts: [
        {
          part: 1,
          instruction: "Describe the chart.",
          layout: "passage",
          passage: { title: "TASK ONE", paragraphs: [{ text: "The chart shows." }] },
          writing: { wordTarget: 150, imageId: "abcdefgh.png" },
          groups: [],
        },
        {
          part: 2,
          instruction: "Write an essay.",
          layout: "passage",
          passage: { title: "TASK TWO", paragraphs: [{ text: "Some people say." }] },
          writing: { wordTarget: 250 },
          groups: [],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("survives a Speaking paper with its timings", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "speaking",
      seconds: 840,
      parts: [
        {
          part: 1,
          instruction: "Answer the questions.",
          layout: "passage",
          passage: { title: "PART ONE", paragraphs: [{ text: "Where do you live?" }] },
          speaking: { prepSeconds: 0, speakSeconds: 120 },
          groups: [],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("survives a Speaking paper with its pictures", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "speaking",
      seconds: 900,
      parts: [
        {
          part: 4,
          instruction: "Describe what you can see.",
          layout: "passage",
          passage: { title: "PART 1.2", paragraphs: [{ text: "Look at the pictures." }] },
          // Parts 4, 5 and 6 share one pair, so the same two ids repeat
          // across three parts rather than the parts referring to each other.
          speaking: {
            prepSeconds: 0,
            speakSeconds: 45,
            imageIds: ["abcdefgh.png", "ijklmnop.jpg"],
          },
          groups: [],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("survives a Speaking paper with a motion and its two lists", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "speaking",
      seconds: 900,
      parts: [
        {
          part: 8,
          instruction: "Argue for or against.",
          layout: "passage",
          passage: {
            title: "PART 3",
            paragraphs: [{ text: "Students should study online rather than in classrooms." }],
          },
          speaking: {
            prepSeconds: 60,
            speakSeconds: 120,
            argument: {
              for: ["Saves travel time", "Learn at your own pace"],
              against: ["Less contact with teachers", "Harder to stay focused"],
            },
          },
          groups: [],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("keeps the two lists in the order they were written", () => {
    const paper = roundTrip({
      ...everything,
      skill: "speaking",
      seconds: 900,
      parts: [
        {
          part: 8,
          instruction: "Argue it.",
          layout: "passage",
          passage: { title: "PART 3", paragraphs: [{ text: "A motion." }] },
          speaking: {
            prepSeconds: 60,
            speakSeconds: 120,
            argument: { for: ["First", "Second", "Third"], against: ["Only one"] },
          },
          groups: [],
        },
      ],
    });
    expect(paper.parts[0].speaking?.argument?.for).toEqual(["First", "Second", "Third"]);
    expect(paper.parts[0].speaking?.argument?.against).toEqual(["Only one"]);
  });

  it("keeps a motion and its pictures on the same part", () => {
    const paper: ReadingPaper = {
      ...everything,
      skill: "speaking",
      seconds: 900,
      parts: [
        {
          part: 7,
          instruction: "Talk about the topic.",
          layout: "passage",
          passage: { title: "PART 2", paragraphs: [{ text: "Working from home." }] },
          speaking: {
            prepSeconds: 60,
            speakSeconds: 120,
            imageIds: ["abcdefgh.png"],
            argument: { for: ["Quieter"], against: ["Lonelier"] },
          },
          groups: [],
        },
      ],
    };
    // The validator decides whether a part may carry both. The format must
    // round-trip whatever it is handed, or an invalid paper cannot be opened
    // in the editor to be fixed.
    expect(roundTrip(paper)).toEqual(paper);
  });

  it("keeps a per-group instruction, and the empty first one", () => {
    const paper = roundTrip(everything);
    expect(paper.parts[0].groups[0].instruction).toBe("");
    expect(paper.parts[0].groups[1].instruction).toBe("Choose the best answer.");
  });

  it("keeps a shared MAXWORDS", () => {
    const paper: ReadingPaper = {
      ...everything,
      parts: [
        {
          ...everything.parts[0],
          passage: {
            title: "T",
            paragraphs: [{ text: "Body with {1} and {2}." }],
          },
          groups: [
            {
              instruction: "",
              questions: [
                { kind: "gap", number: 1, accepted: ["a"], maxWords: 3 },
                { kind: "gap", number: 2, accepted: ["b"], maxWords: 3 },
              ],
            },
          ],
        },
      ],
    };
    expect(roundTrip(paper)).toEqual(paper);
  });

  /**
   * MAXWORDS applies to the gaps that follow it, so it is written whenever
   * the limit changes. It used to be written once per group, which silently
   * dropped every limit when a group did not share one — and a word limit is
   * a marking rule, so a dropped one marks an over-long answer right.
   *
   * MAXWORDS 0 lifts the limit, which is how a limited gap can be followed
   * by an unlimited one inside the same group.
   */
  describe("MAXWORDS survives however the limits are arranged", () => {
    const withGaps = (
      a: { maxWords?: number },
      b: { maxWords?: number },
    ): ReadingPaper => ({
      ...everything,
      parts: [
        {
          ...everything.parts[0],
          passage: {
            title: "T",
            paragraphs: [{ text: "Body with {1} and {2}." }],
          },
          groups: [
            {
              instruction: "",
              questions: [
                { kind: "gap", number: 1, accepted: ["a"], ...a },
                { kind: "gap", number: 2, accepted: ["b"], ...b },
              ],
            },
          ],
        },
      ],
    });

    it("writes one shared limit once", () => {
      const paper = withGaps({ maxWords: 3 }, { maxWords: 3 });
      expect(serialiseReadingPaper(paper).match(/^MAXWORDS /gm)).toHaveLength(1);
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("keeps two different limits in one group", () => {
      const paper = withGaps({ maxWords: 2 }, { maxWords: 3 });
      expect(serialiseReadingPaper(paper)).toMatch(/^MAXWORDS 3$/m);
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("keeps a limited gap followed by an unlimited one", () => {
      const paper = withGaps({ maxWords: 2 }, {});
      expect(serialiseReadingPaper(paper)).toMatch(/^MAXWORDS 0$/m);
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("keeps an unlimited gap followed by a limited one", () => {
      const paper = withGaps({}, { maxWords: 2 });
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("writes nothing when no gap in the group has a limit", () => {
      const paper = withGaps({}, {});
      expect(serialiseReadingPaper(paper)).not.toMatch(/MAXWORDS/);
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("still keeps limits when the gaps sit in separate groups", () => {
      const paper: ReadingPaper = {
        ...everything,
        parts: [
          {
            ...everything.parts[0],
            passage: {
              title: "T",
              paragraphs: [{ text: "Body with {1} and {2}." }],
            },
            groups: [
              {
                instruction: "",
                questions: [{ kind: "gap", number: 1, accepted: ["a"], maxWords: 2 }],
              },
              {
                instruction: "Now in three words.",
                questions: [{ kind: "gap", number: 2, accepted: ["b"], maxWords: 3 }],
              },
            ],
          },
        ],
      };
      expect(roundTrip(paper)).toEqual(paper);
    });

    it("rejects a negative limit", () => {
      const source = serialiseReadingPaper(withGaps({ maxWords: 2 }, {})).replace(
        "MAXWORDS 2",
        "MAXWORDS -1",
      );
      expect(messages(source).join(" ")).toMatch(
        /MAXWORDS must be a whole number/,
      );
    });
  });

  it("survives a second round trip unchanged", () => {
    const once = serialiseReadingPaper(everything);
    const twice = serialiseReadingPaper(ok(once));
    expect(twice).toBe(once);
  });
});

describe("what the parser refuses", () => {
  const minimal = [
    "TITLE Paper",
    "SLUG paper",
    "EXAM ielts-academic",
    "SKILL reading",
    "SUMMARY A paper",
    "MINUTES 60",
  ].join("\n");

  it("reports problems with a line number", () => {
    for (const problem of parseReadingPaper(`${minimal}\nNONSENSE here`).problems) {
      expect(problem.line).toBeGreaterThan(0);
      expect(problem.message.trim()).not.toBe("");
    }
  });

  it("returns no paper when it could not read one", () => {
    const result = parseReadingPaper("complete nonsense");
    expect(result.problems.length).toBeGreaterThan(0);
    expect(result.paper).toBeNull();
  });

  it("does not throw on an empty source", () => {
    expect(() => parseReadingPaper("")).not.toThrow();
    expect(parseReadingPaper("").paper).toBeNull();
  });

  it("does not throw on anything thrown at it", () => {
    const nasty = [
      "=== PART",
      "=== PART abc",
      "QUESTIONS",
      "1 CHOICE",
      "= ",
      "* orphan option",
      "1 UNKNOWNKIND x",
      "A | ",
      "\u0000",
      "=".repeat(500),
    ];
    for (const source of nasty) {
      expect(() => parseReadingPaper(source), source).not.toThrow();
      expect(() => parseReadingPaper(`${minimal}\n${source}`), source).not.toThrow();
    }
  });

  it("handles CRLF line endings", () => {
    const source = serialiseReadingPaper({
      slug: "crlf",
      exam: "ielts-academic",
      skill: "reading",
      title: "CRLF",
      summary: "s",
      seconds: 3600,
      parts: [
        {
          part: 1,
          instruction: "Read.",
          passage: { title: "T", paragraphs: [{ text: "Body." }] },
          groups: [],
        },
      ],
    });
    expect(ok(source.replace(/\n/g, "\r\n")).title).toBe("CRLF");
  });
});

describe("what the parser refuses about a speaking part", () => {
  const head = [
    "TITLE Speaking Paper",
    "SLUG speaking-paper",
    "EXAM multilevel",
    "SKILL speaking",
    "SUMMARY A paper",
    "MINUTES 15",
  ].join("\n");

  const part = (lines: string[]) =>
    [head, "", "=== PART 1", "INSTRUCTION Answer.", "TITLE PART 1", ...lines, "", "A question?"].join("\n");

  it("refuses a picture that is not an image id", () => {
    expect(messages(part(["PREP 0", "SPEAK 30", "IMAGES not-an-id"])).join(" ")).toMatch(
      /IMAGES must be image file ids/,
    );
  });

  it("names the offending id when one of several is wrong", () => {
    expect(
      messages(part(["PREP 0", "SPEAK 45", "IMAGES abcdefgh.png broken"])).join(" "),
    ).toMatch(/got "broken"/);
  });

  it("refuses a picture id that climbs out of the media folder", () => {
    expect(
      messages(part(["PREP 0", "SPEAK 45", "IMAGES ../secret.png"])).join(" "),
    ).toMatch(/IMAGES must be image file ids/);
  });

  it("refuses pictures on a part that is not a speaking part", () => {
    expect(messages(part(["IMAGES abcdefgh.png"])).join(" ")).toMatch(
      /IMAGES belongs to a speaking part, but this part has no SPEAK/,
    );
  });

  it("refuses an argument on a part that is not a speaking part", () => {
    expect(messages(part(["FOR Cheaper", "AGAINST Lonelier"])).join(" ")).toMatch(
      /FOR and AGAINST belong to a speaking part, but this part has no SPEAK/,
    );
  });

  it("refuses a FOR line with nothing on it", () => {
    expect(messages(part(["PREP 60", "SPEAK 120", "FOR"])).join(" ")).toMatch(
      /FOR needs the point it is listing/,
    );
  });

  it("refuses an AGAINST line with nothing on it", () => {
    expect(messages(part(["PREP 60", "SPEAK 120", "AGAINST"])).join(" ")).toMatch(
      /AGAINST needs the point it is listing/,
    );
  });

  it("reads several pictures from one line", () => {
    const paper = ok(part(["PREP 0", "SPEAK 45", "IMAGES abcdefgh.png ijklmnop.jpg"]));
    expect(paper.parts[0].speaking?.imageIds).toEqual(["abcdefgh.png", "ijklmnop.jpg"]);
  });

  it("leaves pictures and the argument absent where none were written", () => {
    // Not empty arrays: an absent field and an empty one must not round-trip
    // into each other, or every paper grows fields it never had.
    const paper = ok(part(["PREP 0", "SPEAK 30"]));
    expect(paper.parts[0].speaking).toEqual({ prepSeconds: 0, speakSeconds: 30 });
  });
});

describe("the Listening script", () => {
  const listening = (script: string) => `TITLE Test
SLUG script-test
EXAM multilevel
SKILL listening
SUMMARY A paper with a script.
MINUTES 35

== PART 1
AUDIO abcdefgh.mp3
SECONDS 120
INSTRUCTION Listen and answer.

SCRIPT
${script}

QUESTIONS
1 GAP The answer is {1}.
= seven
`;

  it("keeps the script, line breaks and all", () => {
    const { paper } = parseReadingPaper(listening("MAN: Good morning.\nWOMAN: Good morning to you."));
    expect(paper?.parts[0].script).toBe("MAN: Good morning.\nWOMAN: Good morning to you.");
  });

  it("does not read speech as instructions", () => {
    // Every one of these would be a directive anywhere else in a part.
    const speech = "MAN: FOR the first time, we agree.\nWOMAN: AUDIO is my subject.\nMAN: TITLE deeds, she said.";
    const { paper, problems } = parseReadingPaper(listening(speech));
    expect(problems).toEqual([]);
    expect(paper?.parts[0].script).toBe(speech);
    // None of it leaked into the part's own fields.
    expect(paper?.parts[0].speaking).toBeUndefined();
    expect(paper?.parts[0].passage.title).toBe("");
  });

  it("ends at QUESTIONS, so the questions still parse", () => {
    const { paper } = parseReadingPaper(listening("MAN: Seven."));
    expect(paper?.parts[0].groups[0].questions).toHaveLength(1);
  });

  it("is absent when the part has none", () => {
    const { paper } = parseReadingPaper(`TITLE Test
SLUG no-script
EXAM multilevel
SKILL reading
SUMMARY No script here.
MINUTES 60

== PART 1
INSTRUCTION Read it.

A paragraph.

QUESTIONS
1 GAP The answer is {1}.
= seven
`);
    expect(paper?.parts[0].script).toBeUndefined();
  });
});
