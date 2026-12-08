import { describe, expect, it } from "vitest";
import { countWords, isUnderTarget } from "./words";

/**
 * The browser shows a live count and the server stores the count it marked
 * against. A disagreement here is a candidate watching the counter pass 250
 * and still being recorded as short, so the rules are pinned down.
 */
describe("countWords", () => {
  it("counts whitespace-separated words", () => {
    expect(countWords("one two three")).toBe(3);
  });

  it("ignores leading, trailing and repeated whitespace", () => {
    expect(countWords("   one    two  \n three \t ")).toBe(3);
  });

  it("is zero for empty and whitespace-only text", () => {
    expect(countWords("")).toBe(0);
    expect(countWords(" \n\t ")).toBe(0);
  });

  it("treats a hyphenated compound as one word", () => {
    expect(countWords("well-known")).toBe(1);
    expect(countWords("a well-known fact")).toBe(3);
  });

  it("counts a number as one word", () => {
    expect(countWords("in 1999 it rose")).toBe(4);
    expect(countWords("70,900")).toBe(1);
  });

  it("does not count a token of pure punctuation", () => {
    expect(countWords("one — two")).toBe(2);
    expect(countWords("... ??? !!!")).toBe(0);
  });

  it("counts a word attached to punctuation once", () => {
    expect(countWords("Yes, really.")).toBe(2);
  });

  it("counts non-Latin scripts", () => {
    expect(countWords("salom dunyo")).toBe(2);
    expect(countWords("привет мир")).toBe(2);
    expect(countWords("مرحبا بالعالم")).toBe(2);
  });
});

describe("isUnderTarget", () => {
  it("is true below the target", () => {
    expect(isUnderTarget(149, 150)).toBe(true);
  });

  it("is false at the target", () => {
    expect(isUnderTarget(150, 150)).toBe(false);
  });

  it("is false above the target", () => {
    expect(isUnderTarget(300, 250)).toBe(false);
  });
});
