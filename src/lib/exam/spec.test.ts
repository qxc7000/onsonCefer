import { describe, expect, it } from "vitest";
import {
  ALL_EXAMS,
  ALL_SKILLS,
  EXAM_SPECS,
  IELTS_ACADEMIC,
  MULTILEVEL,
  bandFor,
  isExamId,
  isSkillId,
  sectionOf,
  shapeOf,
  specFor,
  supportsViews,
  trueFalseLabels,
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
