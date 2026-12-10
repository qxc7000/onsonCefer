import { describe, expect, it } from "vitest";
import {
  ALL_EXAMS,
  ALL_SKILLS,
  EXAM_SPECS,
  IELTS_ACADEMIC,
  MULTILEVEL,
  LEVELS_FROM_75,
  LR_SCORE_CAVEAT,
  SPEAKING_RAW_MAX,
  bandFor,
  hasLevel,
  hasWritingConversion,
  isExamId,
  isSkillId,
  sectionOf,
  shapeOf,
  specFor,
  levelFor75,
  listeningReadingScore75,
  speakingScore75,
  supportsViews,
  trueFalseLabels,
  wordGuidance,
  writingScore75,
} from "./spec";

/**
 * spec.ts is the only place an exam's shape may live, so these tests exist
 * to catch a number drifting — the sort of thing that used to be a constant
 * in the validator and was wrong for the other exam.
 */
describe("the specs themselves", () => {
  it("defines all four skills for both exams", () => {
    for (const spec of ALL_EXAMS) {
      expect(spec.sections.map((s) => s.id)).toEqual(ALL_SKILLS);
    }
  });

  it("holds the official multilevel shape", () => {
    expect(shapeOf(MULTILEVEL, "listening")).toMatchObject({
      parts: 6,
      questions: 35,
      seconds: 35 * 60,
      transferSeconds: 10 * 60,
      audioPlays: 2,
    });
    expect(shapeOf(MULTILEVEL, "reading")).toMatchObject({
      parts: 5,
      questions: 35,
      seconds: 60 * 60,
    });
    // Three tasks, not IELTS's two. Three tasks produce three marks.
    expect(shapeOf(MULTILEVEL, "writing")).toMatchObject({
      parts: 3,
      seconds: 60 * 60,
    });
    // Eight questions recorded one at a time, not IELTS's three parts.
    expect(shapeOf(MULTILEVEL, "speaking")).toMatchObject({ parts: 8 });
  });

  it("holds the official IELTS Academic shape", () => {
    expect(shapeOf(IELTS_ACADEMIC, "listening")).toMatchObject({
      parts: 4,
      questions: 40,
      seconds: 30 * 60,
      transferSeconds: 10 * 60,
      // IELTS plays each section once; multilevel plays it twice. Swapping
      // these would silently change how the exam is sat.
      audioPlays: 1,
    });
    expect(shapeOf(IELTS_ACADEMIC, "reading")).toMatchObject({
      parts: 3,
      questions: 40,
      seconds: 60 * 60,
    });
  });

  it("asks for production rather than answers in Writing and Speaking", () => {
    for (const spec of ALL_EXAMS) {
      for (const skill of ["writing", "speaking"] as const) {
        expect(shapeOf(spec, skill).questions).toBe(0);
      }
    }
  });

  it("adds transfer time to Listening only", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        if (section.id === "listening") {
          expect(section.transferSeconds).toBeGreaterThan(0);
        } else {
          expect(section.transferSeconds).toBe(0);
        }
      }
    }
  });

  it("plays audio in Listening only", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        if (section.id === "listening") {
          expect(section.audioPlays).toBeGreaterThan(0);
        } else {
          expect(section.audioPlays).toBe(0);
        }
      }
    }
  });

  it("gives every section a positive duration and at least one part", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        expect(section.seconds).toBeGreaterThan(0);
        expect(section.parts).toBeGreaterThan(0);
      }
    }
  });

  it("fills in every line of prose a section box prints", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        for (const field of ["name", "summary", "shape", "marking"] as const) {
          expect(section[field].trim()).not.toBe("");
        }
      }
    }
  });

  it("keys EXAM_SPECS by each spec's own id", () => {
    for (const [key, spec] of Object.entries(EXAM_SPECS)) {
      expect(spec.id).toBe(key);
    }
    expect(Object.keys(EXAM_SPECS).sort()).toEqual(
      ALL_EXAMS.map((s) => s.id).sort(),
    );
  });
});

describe("band tables", () => {
  it("prints a caveat wherever it prints a band, so no figure looks official", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        if (section.bands) {
          expect(section.bandCaveat?.trim()).toBeTruthy();
        }
      }
    }
  });

  it("covers every mark from zero to the section total, without gaps or overlap", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        if (!section.bands) continue;
        for (let mark = 0; mark <= section.questions; mark++) {
          const hits = section.bands.filter(
            (b) => mark >= b.from && mark <= b.to,
          );
          expect(hits, `${spec.id} ${section.id} mark ${mark}`).toHaveLength(1);
        }
      }
    }
  });

  it("orders bands highest first, as the type promises", () => {
    for (const spec of ALL_EXAMS) {
      for (const section of spec.sections) {
        if (!section.bands) continue;
        for (let i = 1; i < section.bands.length; i++) {
          expect(section.bands[i].to).toBeLessThan(section.bands[i - 1].from);
        }
      }
    }
  });
});

describe("bandFor", () => {
  it("finds the band a mark falls in", () => {
    const reading = shapeOf(MULTILEVEL, "reading");
    expect(bandFor(reading, 35)?.label).toBe("C1");
    expect(bandFor(reading, 28)?.label).toBe("C1");
    expect(bandFor(reading, 27)?.label).toBe("B2");
    expect(bandFor(reading, 10)?.label).toBe("B1");
    expect(bandFor(reading, 0)?.label).toBe("Below B1");
  });

  it("finds the IELTS band at each boundary", () => {
    const reading = shapeOf(IELTS_ACADEMIC, "reading");
    expect(bandFor(reading, 40)?.label).toBe("9.0");
    expect(bandFor(reading, 39)?.label).toBe("9.0");
    expect(bandFor(reading, 38)?.label).toBe("8.5");
    expect(bandFor(reading, 30)?.label).toBe("7.0");
    expect(bandFor(reading, 0)?.label).toBe("Below 3.0");
  });

  it("is null where the board publishes no conversion we can stand behind", () => {
    for (const spec of ALL_EXAMS) {
      for (const skill of ["writing", "speaking"] as const) {
        expect(bandFor(shapeOf(spec, skill), 0)).toBeNull();
      }
    }
  });

  /**
   * A mark above the top of the table falls through `find` and lands on the
   * fallback, which is the *lowest* band. No real paper can produce such a
   * mark — the grader can only count the questions that exist — but the
   * behaviour is recorded here so that if a caller ever does pass one, the
   * surprise is documented rather than discovered in a result page.
   */
  it("falls back to the lowest band for an impossible mark", () => {
    const reading = shapeOf(MULTILEVEL, "reading");
    expect(bandFor(reading, 999)?.label).toBe("Below B1");
    expect(bandFor(reading, -1)?.label).toBe("Below B1");
  });
});

describe("guards and lookups", () => {
  it("recognises exactly the two exam ids", () => {
    expect(isExamId("multilevel")).toBe(true);
    expect(isExamId("ielts-academic")).toBe(true);
    expect(isExamId("ielts_academic")).toBe(false);
    expect(isExamId("IELTS-ACADEMIC")).toBe(false);
    expect(isExamId("")).toBe(false);
  });

  it("recognises exactly the four skills", () => {
    for (const skill of ALL_SKILLS) expect(isSkillId(skill)).toBe(true);
    expect(isSkillId("Listening")).toBe(false);
    expect(isSkillId("grammar")).toBe(false);
    expect(isSkillId("")).toBe(false);
  });

  it("returns the spec for an id", () => {
    expect(specFor("multilevel")).toBe(MULTILEVEL);
    expect(specFor("ielts-academic")).toBe(IELTS_ACADEMIC);
  });

  it("sectionOf is undefined for a skill that is not there", () => {
    expect(sectionOf(MULTILEVEL, "grammar")).toBeUndefined();
  });

  // shapeOf insists, because every exam defines all four and a miss means a
  // typo rather than a gap worth handling at the call site.
  it("shapeOf throws rather than returning undefined", () => {
    // @ts-expect-error deliberately asking for a skill that does not exist
    expect(() => shapeOf(MULTILEVEL, "grammar")).toThrow(/no grammar section/);
  });
});

describe("True/False wording", () => {
  it("prints No Information on the multilevel paper, not Not Given", () => {
    const labels = trueFalseLabels(MULTILEVEL);
    expect(labels.notGiven).toMatch(/No Information/i);
    expect(supportsViews(MULTILEVEL)).toBe(false);
  });

  it("prints Not Given on the IELTS paper and offers a views variant", () => {
    expect(trueFalseLabels(IELTS_ACADEMIC).notGiven).toMatch(/Not Given/i);
    expect(supportsViews(IELTS_ACADEMIC)).toBe(true);
    expect(trueFalseLabels(IELTS_ACADEMIC, "views").notGiven).toMatch(
      /Not Given/i,
    );
  });

  it("uses Yes/No for views and True/False for information", () => {
    const information = trueFalseLabels(IELTS_ACADEMIC, "information");
    const views = trueFalseLabels(IELTS_ACADEMIC, "views");
    expect(information.true).toMatch(/True/i);
    expect(views.true).toMatch(/Yes/i);
    expect(views.false).toMatch(/No/i);
  });

  it("falls back to the information wording where no views set exists", () => {
    expect(trueFalseLabels(MULTILEVEL, "views")).toEqual(
      trueFalseLabels(MULTILEVEL, "information"),
    );
  });

  it("defaults to the information wording", () => {
    for (const spec of ALL_EXAMS) {
      expect(trueFalseLabels(spec)).toEqual(
        trueFalseLabels(spec, "information"),
      );
    }
  });

  it("gives three distinct, non-empty labels in every set", () => {
    for (const spec of ALL_EXAMS) {
      for (const variant of ["information", "views"] as const) {
        const labels = trueFalseLabels(spec, variant);
        const values = [labels.true, labels.false, labels.notGiven];
        for (const value of values) expect(value.trim()).not.toBe("");
        expect(new Set(values).size).toBe(3);
      }
    }
  });
});

/**
 * The multilevel exam's Speaking section used to carry IELTS's shape — three
 * parts — which produced three recordings where the marking scheme expects
 * eight. These tests exist so that cannot come back.
 */
describe("multilevel Speaking parts", () => {
  const section = shapeOf(MULTILEVEL, "speaking");
  const parts = section.speakingParts ?? [];
  const stages = section.speakingStages ?? [];

  it("sits eight parts, numbered one to eight in order", () => {
    expect(parts).toHaveLength(8);
    expect(parts.map((p) => p.part)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(section.parts).toBe(parts.length);
  });

  it("allows the official time for each one", () => {
    expect(parts.map((p) => [p.prepSeconds, p.speakSeconds])).toEqual([
      [0, 30],
      [0, 30],
      [0, 30],
      // Part 4 describes two pictures, so it gets longer than its neighbours.
      [0, 45],
      [0, 30],
      [0, 30],
      [60, 120],
      [60, 120],
    ]);
  });

  it("shows pictures on parts four to seven and nowhere else", () => {
    expect(parts.map((p) => p.images)).toEqual([0, 0, 0, 2, 2, 2, 1, 0]);
  });

  it("argues a motion on part eight only", () => {
    expect(parts.filter((p) => p.argument).map((p) => p.part)).toEqual([8]);
  });

  it("fits inside the section's own duration", () => {
    const spoken = parts.reduce((t, p) => t + p.prepSeconds + p.speakSeconds, 0);
    expect(spoken).toBeLessThanOrEqual(section.seconds);
  });

  it("groups the eight parts into the four official stages", () => {
    expect(stages.map((s) => s.stage)).toEqual(["1.1", "1.2", "2", "3"]);
    expect(stages.map((s) => s.parts)).toEqual([[1, 2, 3], [4, 5, 6], [7], [8]]);
  });

  it("covers every part exactly once across the stages", () => {
    const covered = stages.flatMap((s) => s.parts).sort((a, b) => a - b);
    expect(covered).toEqual(parts.map((p) => p.part));
  });

  it("gives each part the stage its own stage claims it", () => {
    for (const stage of stages) {
      for (const number of stage.parts) {
        expect(parts.find((p) => p.part === number)?.stage).toBe(stage.stage);
      }
    }
  });

  it("totals twenty-one marks across the stages", () => {
    expect(stages.reduce((t, s) => t + s.max, 0)).toBe(SPEAKING_RAW_MAX);
    expect(stages.map((s) => s.max)).toEqual([5, 5, 5, 6]);
  });
});

describe("multilevel Writing tasks", () => {
  const section = shapeOf(MULTILEVEL, "writing");
  const tasks = section.writingTasks ?? [];

  it("sets three tasks, one per part of the paper", () => {
    expect(tasks).toHaveLength(3);
    expect(tasks.map((t) => t.task)).toEqual(["1.1", "1.2", "2"]);
    expect(section.parts).toBe(tasks.length);
  });

  it("asks for the official length of each one", () => {
    expect(tasks.map((t) => [t.wordsMin, t.wordsMax])).toEqual([
      [50, 50],
      [120, 150],
      [180, 200],
    ]);
  });

  it("leaves every maximum unset, because the official criteria are not in", () => {
    // A maximum invented here would end up on a candidate's result. The
    // marking screen takes raw marks until UZBMB's criteria are supplied.
    expect(tasks.map((t) => t.max)).toEqual([null, null, null]);
  });

  it("names each task and asks for a sane length", () => {
    for (const task of tasks) {
      expect(task.name.trim()).not.toBe("");
      expect(task.wordsMin).toBeGreaterThan(0);
      expect(task.wordsMax).toBeGreaterThanOrEqual(task.wordsMin);
    }
  });
});

describe("wordGuidance", () => {
  it("names one figure where the task names one", () => {
    expect(wordGuidance({ task: "1.1", name: "x", wordsMin: 50, wordsMax: 50, max: null }))
      .toBe("about 50 words");
  });

  it("prints a range where the task sets one", () => {
    expect(wordGuidance({ task: "1.2", name: "x", wordsMin: 120, wordsMax: 150, max: null }))
      .toBe("120–150 words");
  });
});

/**
 * UZBMB's published table. It is not linear and does not pass through the
 * origin in a straight line — half a mark is already 10 out of 75 — so the
 * danger is someone replacing it with a formula.
 */
describe("speakingScore75", () => {
  it("maps the ends of the scale as published", () => {
    expect(speakingScore75(21)).toBe(75);
    expect(speakingScore75(0)).toBe(0);
  });

  it("jumps to 10 for the very first half mark", () => {
    // The step a formula through the origin would get wrong.
    expect(speakingScore75(0.5)).toBe(10);
  });

  it("covers every half mark from zero to twenty-one", () => {
    for (let raw = 0; raw <= SPEAKING_RAW_MAX; raw += 0.5) {
      expect(speakingScore75(raw), `raw ${raw}`).not.toBeNull();
    }
  });

  it("never falls as the raw mark rises", () => {
    let previous = -1;
    for (let raw = 0; raw <= SPEAKING_RAW_MAX; raw += 0.5) {
      const score = speakingScore75(raw) as number;
      expect(score, `raw ${raw}`).toBeGreaterThanOrEqual(previous);
      previous = score;
    }
  });

  it("matches the published figures at a few points inside the table", () => {
    expect(speakingScore75(18)).toBe(64);
    expect(speakingScore75(13.5)).toBe(50);
    expect(speakingScore75(8)).toBe(35);
    expect(speakingScore75(3.5)).toBe(21);
  });

  it("is null for a mark the table does not cover, rather than rounding", () => {
    // A quarter mark is not a mark this exam gives, and rounding it would
    // report a figure UZBMB never published.
    expect(speakingScore75(10.25)).toBeNull();
    expect(speakingScore75(21.5)).toBeNull();
    expect(speakingScore75(-1)).toBeNull();
  });
});

describe("listeningReadingScore75", () => {
  it("maps the ends of the scale", () => {
    expect(listeningReadingScore75(0)).toBe(0);
    expect(listeningReadingScore75(35)).toBe(75);
  });

  it("meets UZBMB's band edges exactly", () => {
    expect(listeningReadingScore75(9)).toBe(37);
    expect(listeningReadingScore75(10)).toBe(38);
    expect(listeningReadingScore75(17)).toBe(50);
    expect(listeningReadingScore75(18)).toBe(51);
    expect(listeningReadingScore75(27)).toBe(64);
    expect(listeningReadingScore75(28)).toBe(65);
  });

  it("never falls as the count of right answers rises", () => {
    let previous = -1;
    for (let correct = 0; correct <= 35; correct++) {
      const score = listeningReadingScore75(correct);
      expect(score, `${correct} correct`).toBeGreaterThanOrEqual(previous);
      previous = score;
    }
  });

  it("agrees with the level the same count would be given", () => {
    // The /75 conversion and the CEFR band table are two statements of one
    // scheme, so they must not disagree.
    const section = shapeOf(MULTILEVEL, "reading");
    for (let correct = 0; correct <= 35; correct++) {
      const band = bandFor(section, correct);
      expect(levelFor75(listeningReadingScore75(correct)), `${correct} correct`)
        .toBe(band?.label);
    }
  });

  it("clamps a count outside the paper rather than extrapolating", () => {
    expect(listeningReadingScore75(40)).toBe(75);
    expect(listeningReadingScore75(-5)).toBe(0);
  });

  it("carries a caveat saying it is approximate", () => {
    expect(LR_SCORE_CAVEAT).toMatch(/approximate/i);
    expect(LR_SCORE_CAVEAT).toMatch(/Rasch/);
  });
});

describe("writingScore75", () => {
  it("is null everywhere, because no official conversion has been supplied", () => {
    // The point of the test: if this ever starts returning numbers, it must
    // be because UZBMB's criteria went into spec.ts, not because someone
    // estimated. See docs/marking.md.
    for (const raw of [0, 1, 7.5, 13, 15, 100]) {
      expect(writingScore75(raw), `raw ${raw}`).toBeNull();
    }
  });

  it("says plainly that no conversion is set", () => {
    expect(hasWritingConversion()).toBe(false);
  });
});

describe("levelFor75", () => {
  it("reports the level at each boundary", () => {
    expect(levelFor75(75)).toBe("C1");
    expect(levelFor75(65)).toBe("C1");
    expect(levelFor75(64)).toBe("B2");
    expect(levelFor75(51)).toBe("B2");
    expect(levelFor75(50)).toBe("B1");
    expect(levelFor75(38)).toBe("B1");
    expect(levelFor75(37)).toBe("Below B1");
    expect(levelFor75(0)).toBe("Below B1");
  });

  it("covers every score from zero to 75 without a gap", () => {
    for (let score = 0; score <= 75; score++) {
      expect(levelFor75(score), `score ${score}`).toBeTruthy();
    }
  });

  it("orders the levels highest first, without gaps or overlap", () => {
    for (let i = 1; i < LEVELS_FROM_75.length; i++) {
      expect(LEVELS_FROM_75[i].to).toBe(LEVELS_FROM_75[i - 1].from - 1);
    }
    expect(LEVELS_FROM_75[0].to).toBe(75);
    expect(LEVELS_FROM_75[LEVELS_FROM_75.length - 1].from).toBe(0);
  });

  it("awards no level below 38", () => {
    expect(hasLevel(38)).toBe(true);
    expect(hasLevel(37)).toBe(false);
    for (let score = 0; score <= 75; score++) {
      expect(hasLevel(score), `score ${score}`).toBe(levelFor75(score) !== "Below B1");
    }
  });
});

describe("IELTS keeps its own shape", () => {
  it("still sits three Speaking parts and two Writing tasks", () => {
    // The multilevel fix must not have leaked across. IELTS gets no new
    // screens in this work and no new shape either.
    expect(shapeOf(IELTS_ACADEMIC, "speaking").parts).toBe(3);
    expect(shapeOf(IELTS_ACADEMIC, "writing").parts).toBe(2);
  });

  it("publishes no per-part Speaking shape or task list", () => {
    expect(shapeOf(IELTS_ACADEMIC, "speaking").speakingParts).toBeUndefined();
    expect(shapeOf(IELTS_ACADEMIC, "speaking").speakingStages).toBeUndefined();
    expect(shapeOf(IELTS_ACADEMIC, "writing").writingTasks).toBeUndefined();
  });
});
