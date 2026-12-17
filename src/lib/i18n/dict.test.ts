import { describe, expect, it } from "vitest";
import { DICTS, en, money, uz, type Lang } from "./dict";

/**
 * TypeScript already refuses a missing Uzbek key, because `uz` is typed as
 * `Dict`. This checks the two things the type cannot: that no Uzbek string
 * was left as its English original, and that the shapes really match at
 * runtime — a typo inside a nested object is easy to type-check and hard
 * to see.
 */

type Node = Record<string, unknown>;

function paths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((v, i) => paths(v, `${prefix}[${i}]`));
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Node).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k));
  }
  return [`${prefix}:${typeof value}`];
}

describe("the two dictionaries", () => {
  it("have exactly the same keys, of the same kinds", () => {
    expect(paths(uz).sort()).toEqual(paths(en).sort());
  });

  it("are both reachable by language code", () => {
    for (const lang of ["uz", "en"] as Lang[]) {
      expect(DICTS[lang]).toBeDefined();
    }
  });

  it("has no Uzbek string still sitting in English", () => {
    // A handful are the same word in both languages on purpose: the exam's
    // own section names, and the bare brand.
    const same = new Set([
      "Test",
      "Listening",
      "Reading",
      "Writing",
      "Speaking",
      "CeferMock",
      "CeferMock bot",
      "Multilevel",
      "Telegram",
    ]);
    const untranslated: string[] = [];

    const walk = (a: unknown, b: unknown, at: string) => {
      if (typeof a === "string" && typeof b === "string") {
        if (a === b && a.length > 3 && !same.has(a)) untranslated.push(`${at}: "${a}"`);
        return;
      }
      if (Array.isArray(a) && Array.isArray(b)) {
        a.forEach((v, i) => walk(v, b[i], `${at}[${i}]`));
        return;
      }
      if (a && b && typeof a === "object" && typeof b === "object") {
        for (const k of Object.keys(a as Node)) walk((a as Node)[k], (b as Node)[k], at ? `${at}.${k}` : k);
      }
    };
    walk(en, uz, "");

    expect(untranslated).toEqual([]);
  });

  it("writes Uzbek with the right apostrophes", () => {
    // oʻ and gʻ take U+02BB, not a plain quote. The wrong one is invisible
    // on screen and wrong in every search and sort.
    const wrong: string[] = [];
    const walk = (v: unknown, at: string) => {
      if (typeof v === "string") {
        if (/[oO'g G]['`’]/.test(v) || v.includes("o'") || v.includes("g'")) wrong.push(`${at}: "${v}"`);
        return;
      }
      if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}[${i}]`));
      if (v && typeof v === "object") {
        for (const k of Object.keys(v as Node)) walk((v as Node)[k], at ? `${at}.${k}` : k);
      }
    };
    walk(uz, "");
    expect(wrong).toEqual([]);
  });
});

describe("money", () => {
  it("groups so'm the way people write it here", () => {
    expect(money(80000)).toBe("80 000");
    expect(money(20000)).toBe("20 000");
    expect(money(500)).toBe("500");
  });
});
