import { describe, expect, it } from "vitest";
import { sectionAfter, sectionToShow } from "./sequence";
import type { SkillId } from "@/lib/exam/spec";

const of = (...skills: SkillId[]) => skills.map((skill) => ({ skill }));

describe("which section is being sat", () => {
  it("starts on the first one when nothing has been asked for", () => {
    expect(sectionToShow(of("listening", "reading", "writing", "speaking"), null)?.skill).toBe("listening");
  });

  it("stays on the one asked for", () => {
    expect(sectionToShow(of("reading", "writing"), "writing")?.skill).toBe("writing");
  });

  /**
   * The bug this file exists for. A student handed in Listening, the
   * server sent the list back without it, and a positional index moved
   * the student onto Writing: Reading was never shown and was marked
   * from an empty answer sheet.
   */
  it("falls to the one now due when the one asked for has been handed in", () => {
    const left = of("reading", "writing", "speaking");
    expect(sectionToShow(left, "listening")?.skill).toBe("reading");
  });

  it("has nothing to show once every section is handed in", () => {
    expect(sectionToShow(of(), "speaking")).toBeUndefined();
  });
});

describe("moving on", () => {
  it("goes in exam order", () => {
    const all = of("listening", "reading", "writing", "speaking");
    expect(sectionAfter(all, "listening")?.skill).toBe("reading");
    expect(sectionAfter(all, "reading")?.skill).toBe("writing");
    expect(sectionAfter(all, "writing")?.skill).toBe("speaking");
  });

  it("never goes back to a section already behind the student", () => {
    // The list still holds Listening - it was handed in a moment ago and
    // the server has not sent a fresh one yet.
    expect(sectionAfter(of("listening", "reading"), "listening")?.skill).toBe("reading");
  });

  it("skips sections the booking does not include", () => {
    expect(sectionAfter(of("listening", "speaking"), "listening")?.skill).toBe("speaking");
  });

  it("ends after the last one", () => {
    expect(sectionAfter(of("speaking"), "speaking")).toBeUndefined();
    expect(sectionAfter(of(), "writing")).toBeUndefined();
  });
});
