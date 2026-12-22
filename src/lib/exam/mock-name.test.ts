import { describe, expect, it } from "vitest";
import { mockNameOf } from "./mock-name";

/**
 * What a student is shown a test called.
 *
 * The fallback is the part that has to keep working: every paper written
 * before `mockName` existed has null in that column, and a list that
 * said "null" or "Mock 1 — Listening · Listening" would be worse than
 * the repetition this field was added to end.
 */
describe("mockNameOf", () => {
  it("uses the stored name when there is one", () => {
    expect(mockNameOf({ mockName: "Mock 2", title: "Mock 1 — Listening" })).toBe("Mock 2");
  });

  it("falls back to the title up to the dash", () => {
    expect(mockNameOf({ mockName: null, title: "Mock 1 — Listening" })).toBe("Mock 1");
    expect(mockNameOf({ mockName: null, title: "Free sample — Speaking" })).toBe("Free sample");
  });

  it("takes the whole title when there is no dash", () => {
    expect(mockNameOf({ mockName: null, title: "Multilevel Reading Paper 1" })).toBe("Multilevel Reading Paper 1");
  });

  it("treats an empty or blank stored name as absent", () => {
    expect(mockNameOf({ mockName: "", title: "Mock 1 — Reading" })).toBe("Mock 1");
    expect(mockNameOf({ mockName: "   ", title: "Mock 1 — Reading" })).toBe("Mock 1");
  });

  it("trims what it stores and what it derives", () => {
    expect(mockNameOf({ mockName: "  Mock 3  ", title: "x" })).toBe("Mock 3");
    expect(mockNameOf({ mockName: null, title: "  Mock 4   —   Writing" })).toBe("Mock 4");
  });

  it("never returns an empty string", () => {
    // A title that is only a dash would otherwise give "".
    expect(mockNameOf({ mockName: null, title: "— Listening" })).toBe("— Listening");
  });

  it("works where mockName is absent rather than null", () => {
    expect(mockNameOf({ title: "Mock 1 — Writing" })).toBe("Mock 1");
  });
});
