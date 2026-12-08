import { describe, expect, it } from "vitest";
import { paperPath, paperPathFromRow, sectionPath } from "./paths";
import { ALL_EXAMS, ALL_SKILLS } from "./spec";

/**
 * These URLs changed twice, and each time a hand-written link was left
 * pointing at a page that no longer existed. That is why they are built in
 * one place, and why the database enums are checked against the URL forms.
 */
describe("sectionPath", () => {
  it("is /test/<exam>/<skill>", () => {
    expect(sectionPath("ielts-academic", "reading")).toBe(
      "/test/ielts-academic/reading",
    );
  });

  it("builds a path for every exam and skill the spec defines", () => {
    for (const spec of ALL_EXAMS) {
      for (const skill of ALL_SKILLS) {
        expect(sectionPath(spec.id, skill)).toBe(`/test/${spec.id}/${skill}`);
      }
    }
  });
});

describe("paperPath", () => {
  it("hangs the slug off the section path", () => {
    expect(paperPath("multilevel", "listening", "one")).toBe(
      "/test/multilevel/listening/one",
    );
  });
});

describe("paperPathFromRow", () => {
  it("lowercases a database enum", () => {
    expect(paperPathFromRow("MULTILEVEL", "READING", "one")).toBe(
      "/test/multilevel/reading/one",
    );
  });

  // The one enum whose lowercase form is not its URL form: an underscore
  // would 404.
  it("maps IELTS_ACADEMIC to ielts-academic, not ielts_academic", () => {
    expect(paperPathFromRow("IELTS_ACADEMIC", "WRITING", "two")).toBe(
      "/test/ielts-academic/writing/two",
    );
  });

  it("agrees with paperPath for every exam and skill", () => {
    const enumOf = (id: string) => id.toUpperCase().replace(/-/g, "_");
    for (const spec of ALL_EXAMS) {
      for (const skill of ALL_SKILLS) {
        expect(
          paperPathFromRow(enumOf(spec.id), skill.toUpperCase(), "s"),
        ).toBe(paperPath(spec.id, skill, "s"));
      }
    }
  });
});
