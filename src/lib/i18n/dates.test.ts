import { describe, expect, it } from "vitest";
import { dayChip, dayKey, fullDate, longWhen, shortWhen, tashkent, timeOf } from "./dates";

/**
 * Dates, in Tashkent time and in the student's own language.
 *
 * Written by hand rather than through `Intl` because browsers' Uzbek
 * month names are missing or wrong on many devices — which is how
 * "12 December 2026 dan beri" ended up on an Uzbek profile page.
 */

// 14:30 Tashkent on Saturday 12 December 2026. Tashkent is UTC+5 all
// year; the clock there does not move.
const SATURDAY = "2026-12-12T09:30:00.000Z";

describe("fullDate", () => {
  it("writes the Uzbek order and month name", () => {
    expect(fullDate(SATURDAY, "uz")).toBe("12-dekabr 2026");
  });

  it("writes the English one", () => {
    expect(fullDate(SATURDAY, "en")).toBe("12 December 2026");
  });

  it("takes a Date as well as a string, because that is what a row holds", () => {
    expect(fullDate(new Date(SATURDAY), "uz")).toBe(fullDate(SATURDAY, "uz"));
  });

  it("is a Tashkent date, not the server's", () => {
    // 21:00 UTC on the 12th is 02:00 on the 13th in Tashkent.
    expect(fullDate("2026-12-12T21:00:00.000Z", "en")).toBe("13 December 2026");
  });

  it("has no English month name in the Uzbek form, ever", () => {
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    for (let m = 0; m < 12; m++) {
      const iso = new Date(Date.UTC(2026, m, 15, 9, 0, 0)).toISOString();
      const uz = fullDate(iso, "uz");
      expect(months.some((name) => uz.includes(name)), uz).toBe(false);
    }
  });
});

describe("the rest of the clock", () => {
  it("reads a moment as Tashkent shows it", () => {
    const t = tashkent(SATURDAY);
    expect([t.y, t.m, t.d, t.time]).toEqual([2026, 11, 12, "14:30"]);
    expect(t.wd).toBe(5); // 0 = Monday, so 5 = Saturday
  });

  it("groups by the Tashkent day", () => {
    expect(dayKey(SATURDAY)).toBe("2026-12-12");
    expect(dayKey("2026-12-12T21:00:00.000Z")).toBe("2026-12-13");
  });

  it("writes a short and a long when, in both languages", () => {
    expect(shortWhen(SATURDAY, "en")).toBe("Sat 12 Dec, 14:30");
    expect(shortWhen(SATURDAY, "uz")).toBe("12-dek (shanba), 14:30");
    expect(longWhen(SATURDAY, "en")).toBe("Saturday 12 December, 14:30");
    expect(longWhen(SATURDAY, "uz")).toBe("12-dekabr, shanba, 14:30");
  });

  it("gives a day chip and a time on their own", () => {
    expect(dayChip(SATURDAY, "en")).toEqual({ weekday: "Sat", day: 12, month: "Dec" });
    expect(timeOf(SATURDAY)).toBe("14:30");
  });
});
