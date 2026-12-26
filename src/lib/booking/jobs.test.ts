import { describe, expect, it } from "vitest";
import { reminderDue } from "./rules";
import { marked } from "@/lib/exam/marked";

/**
 * The two rules the five-minute job turns on, without a database.
 *
 * Both are about not repeating yourself: a reminder that arrives twice
 * reads as a mistake by the centre, and a result that appears a section
 * at a time is the thing docs/PLAN.md §6 forbids.
 */

/** 18:00 in Tashkent is 13:00 UTC. */
const sixPM = (day: string) => new Date(`${day}T13:00:00.000Z`);
/** A seat at 10:00 Tashkent on the given day. */
const seat = (day: string) => new Date(`${day}T05:00:00.000Z`);

describe("the evening-before reminder", () => {
  it("goes out at six, for tomorrow's seat", () => {
    expect(reminderDue({ slotStart: seat("2026-12-28"), reminderSentAt: null }, sixPM("2026-12-27"))).toBe(true);
  });

  it("never goes out twice", () => {
    const sent = new Date("2026-12-27T13:00:00.000Z");
    expect(reminderDue({ slotStart: seat("2026-12-28"), reminderSentAt: sent }, sixPM("2026-12-27"))).toBe(false);
  });

  it("is quiet at every other hour, so the job may run all day", () => {
    for (const hour of [0, 6, 12, 17, 19, 23]) {
      const now = new Date(Date.UTC(2026, 11, 27, (hour - 5 + 24) % 24, 0, 0));
      expect(reminderDue({ slotStart: seat("2026-12-28"), reminderSentAt: null }, now)).toBe(false);
    }
  });

  it("ignores seats that are not tomorrow", () => {
    const now = sixPM("2026-12-27");
    expect(reminderDue({ slotStart: seat("2026-12-27"), reminderSentAt: null }, now)).toBe(false);
    expect(reminderDue({ slotStart: seat("2026-12-29"), reminderSentAt: null }, now)).toBe(false);
    expect(reminderDue({ slotStart: seat("2027-01-05"), reminderSentAt: null }, now)).toBe(false);
  });

  it("ignores a booking with no seat at all, which is every online one", () => {
    expect(reminderDue({ slotStart: null, reminderSentAt: null }, sixPM("2026-12-27"))).toBe(false);
  });

  it("uses the Tashkent day, not the server's", () => {
    // 23:30 UTC on the 27th is already 04:30 on the 28th in Tashkent, so
    // "tomorrow" there is the 29th. The hour rules this out anyway, which
    // is the point: both halves read the same clock.
    const lateUtc = new Date("2026-12-27T23:30:00.000Z");
    expect(reminderDue({ slotStart: seat("2026-12-28"), reminderSentAt: null }, lateUtc)).toBe(false);
  });
});

describe("a result is shown only when every section is marked", () => {
  const done = (n: number) => Array.from({ length: n }, () => ({ state: "DONE" }));

  it("waits while any section is still with a teacher", () => {
    expect(marked([...done(2), { state: "MARKING" }, { state: "MARKING" }])).toBe(false);
    expect(marked([...done(3), { state: "AWAITING_UPLOAD" }])).toBe(false);
    expect(marked([...done(3), { state: "IN_PROGRESS" }])).toBe(false);
  });

  it("is ready when the whole mock is in", () => {
    expect(marked(done(4))).toBe(true);
  });

  it("is ready for a single section sat on its own", () => {
    expect(marked(done(1))).toBe(true);
  });

  it("treats a sitting with no sections as waiting, never as an empty result", () => {
    expect(marked([])).toBe(false);
  });
});
