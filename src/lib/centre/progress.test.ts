import { describe, expect, it } from "vitest";
import { MULTILEVEL } from "@/lib/exam/spec";
import { limitSeconds, newest, shouldReplace, weight } from "./progress";

/**
 * The rules that stop a reload costing a candidate their attempt. Pure
 * logic only — resumeFor itself needs a database, like everything else
 * under db/.
 */

describe("limitSeconds", () => {
  it("includes the transfer phase, so Listening's clock is not short", () => {
    // Listening is the only section with transfer minutes. Leaving them out
    // would hand the paper in while the candidate was still copying answers.
    const listening = MULTILEVEL.sections.find((s) => s.id === "listening")!;
    expect(listening.transferSeconds).toBeGreaterThan(0);
    expect(limitSeconds("listening")).toBe(listening.seconds + listening.transferSeconds!);
  });

  it("is just the section's own time where there is no transfer phase", () => {
    const reading = MULTILEVEL.sections.find((s) => s.id === "reading")!;
    expect(limitSeconds("reading")).toBe(reading.seconds);
  });

  it("gives every section a limit", () => {
    for (const skill of ["listening", "reading", "writing", "speaking"] as const) {
      expect(limitSeconds(skill)).toBeGreaterThan(0);
    }
  });
});

describe("weight", () => {
  it("counts answers and stored recordings", () => {
    expect(weight({})).toBe(0);
    expect(weight({ sheet: { "1": "a", "2": "b" } })).toBe(2);
    expect(weight({ recorded: [1, 2, 3] })).toBe(3);
    expect(weight({ sheet: { "1": "a" }, recorded: [1] })).toBe(2);
  });
});

describe("shouldReplace", () => {
  it("accepts a save that adds work", () => {
    expect(shouldReplace({ sheet: { "1": "a", "2": "b" } }, { sheet: { "1": "a" } })).toBe(true);
  });

  it("accepts a save of the same size, so edits to existing answers land", () => {
    expect(shouldReplace({ sheet: { "1": "b" } }, { sheet: { "1": "a" } })).toBe(true);
  });

  it("refuses a blank save over real work — the bug that lost five answers", () => {
    // A runner that mounts empty on reload reports {} for one render. Before
    // this guard, that overwrote the saved sheet with nothing.
    expect(shouldReplace({ sheet: {} }, { sheet: { "1": "a", "2": "b" } })).toBe(false);
    expect(shouldReplace({}, { sheet: { "1": "a" } })).toBe(false);
  });

  it("refuses a save that drops a recording", () => {
    expect(shouldReplace({ recorded: [1] }, { recorded: [1, 2] })).toBe(false);
  });

  it("accepts anything over an empty store", () => {
    expect(shouldReplace({}, {})).toBe(true);
    expect(shouldReplace({ sheet: { "1": "a" } }, {})).toBe(true);
  });
});

describe("newest", () => {
  it("takes the copy written last", () => {
    const older = { sheet: { "1": "a" }, savedAt: 100 };
    const later = { sheet: { "1": "b" }, savedAt: 200 };
    expect(newest(older, later)).toBe(later);
    expect(newest(later, older)).toBe(later);
  });

  it("prefers the first when the two are the same age", () => {
    // The browser's copy is passed first, and it is the one written on every
    // keystroke rather than every thirty seconds.
    const local = { sheet: { "1": "a" }, savedAt: 100 };
    const server = { sheet: {}, savedAt: 100 };
    expect(newest(local, server)).toBe(local);
  });

  it("copes with either side missing", () => {
    const only = { sheet: { "1": "a" }, savedAt: 1 };
    expect(newest(null, only)).toBe(only);
    expect(newest(only, null)).toBe(only);
    expect(newest(null, null)).toEqual({});
  });

  it("treats a copy with no timestamp as the oldest", () => {
    const stamped = { sheet: { "1": "a" }, savedAt: 1 };
    expect(newest({ sheet: {} }, stamped)).toBe(stamped);
  });
});
