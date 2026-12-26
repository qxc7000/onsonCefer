import { describe, expect, it } from "vitest";
import {
  BOOKING_DAYS,
  acceptsScreenshot,
  CODE_ALPHABET,
  attemptsAllowed,
  attemptsLeft,
  canMove,
  cleanFullName,
  codeFromBytes,
  generateSlots,
  holdsSeat,
  isCode,
  isDayKey,
  isFullName,
  isOpen,
  isPhone,
  isTime,
  normalisePhone,
  seatsLeft,
  slotInstant,
  tashkentDayKey,
  weekdayOf,
  type SeatHold,
  type Status,
} from "./rules";

/** Monday first, so index 3 is Thursday. */
function week(day: number, times: string[]): string[][] {
  const w: string[][] = [[], [], [], [], [], [], []];
  w[day] = times;
  return w;
}

describe("Tashkent time", () => {
  it("names the day a clock in Tashkent would show", () => {
    // 23:30 UTC is already tomorrow there.
    expect(tashkentDayKey(new Date("2026-12-17T23:30:00.000Z"))).toBe("2026-12-18");
    expect(tashkentDayKey(new Date("2026-12-17T18:59:00.000Z"))).toBe("2026-12-17");
  });

  it("counts the week from Monday", () => {
    expect(weekdayOf("2026-12-14")).toBe(0); // Monday
    expect(weekdayOf("2026-12-17")).toBe(3); // Thursday
    expect(weekdayOf("2026-12-20")).toBe(6); // Sunday
  });

  it("turns a centre time into the instant it happens", () => {
    expect(slotInstant("2026-12-17", "09:00").toISOString()).toBe("2026-12-17T04:00:00.000Z");
    // Early mornings fall on the previous UTC day, which is the thing a
    // naive conversion gets wrong.
    expect(slotInstant("2026-12-17", "03:00").toISOString()).toBe("2026-12-16T22:00:00.000Z");
  });

  it("knows a real time and a real day from a wrong one", () => {
    expect(isTime("09:00")).toBe(true);
    expect(isTime("23:59")).toBe(true);
    expect(isTime("24:00")).toBe(false);
    expect(isTime("9:00")).toBe(false);
    expect(isDayKey("2026-02-28")).toBe(true);
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-13-01")).toBe(false);
  });
});

describe("which centre times can be booked", () => {
  const now = new Date("2026-12-17T03:00:00.000Z"); // 08:00 Thursday, Tashkent

  it("follows the weekly pattern", () => {
    const slots = generateSlots({ week: week(3, ["09:00", "14:00"]), closed: [], now });
    // Thursdays only: today and the 24th are the two inside fourteen days,
    // two times each.
    expect(slots).toHaveLength(4);
    expect(slots[0].toISOString()).toBe("2026-12-17T04:00:00.000Z");
  });

  it("drops times that have already gone", () => {
    const slots = generateSlots({ week: week(3, ["07:00", "09:00"]), closed: [], now });
    // 07:00 today is in the past; next Thursday's 07:00 is not.
    expect(slots.filter((s) => s.toISOString().startsWith("2026-12-17"))).toHaveLength(1);
  });

  it("treats a time happening exactly now as gone", () => {
    const slots = generateSlots({ week: week(3, ["08:00"]), closed: [], now });
    expect(slots.some((s) => s.toISOString() === "2026-12-17T03:00:00.000Z")).toBe(false);
  });

  it("skips closed days", () => {
    const open = generateSlots({ week: week(3, ["09:00"]), closed: [], now });
    const shut = generateSlots({ week: week(3, ["09:00"]), closed: ["2026-12-24"], now });
    expect(open).toHaveLength(2);
    expect(shut).toHaveLength(1);
    expect(shut.some((s) => s.toISOString().startsWith("2026-12-24"))).toBe(false);
  });

  it("stops at the end of the booking window", () => {
    const every: string[][] = Array.from({ length: 7 }, () => ["09:00"]);
    const slots = generateSlots({ week: every, closed: [], now });
    expect(slots).toHaveLength(BOOKING_DAYS);
    const last = tashkentDayKey(slots[slots.length - 1]);
    expect(last).toBe("2026-12-30");
  });

  it("offers nothing when the owner has set no hours", () => {
    expect(generateSlots({ week: [[], [], [], [], [], [], []], closed: [], now })).toHaveLength(0);
  });

  it("ignores rubbish in the pattern rather than crashing on it", () => {
    const slots = generateSlots({ week: week(3, ["09:00", "nonsense", "25:00"]), closed: [], now });
    expect(slots).toHaveLength(2);
  });
});

describe("seats left", () => {
  const now = new Date("2026-12-17T12:00:00.000Z");
  const hold = (status: Status, ageMs = 0, decidedAgoMs: number | null = null): SeatHold => ({
    status,
    createdAt: new Date(now.getTime() - ageMs),
    decidedAt: decidedAgoMs === null ? null : new Date(now.getTime() - decidedAgoMs),
  });

  it("counts a booking that is still being paid for, until its two hours are up", () => {
    expect(holdsSeat(hold("AWAITING_PAYMENT", 60 * 60_000), now)).toBe(true);
    expect(holdsSeat(hold("AWAITING_PAYMENT", 2 * 60 * 60_000), now)).toBe(false);
  });

  it("always counts one being checked or already confirmed", () => {
    expect(holdsSeat(hold("CHECKING", 99 * 60 * 60_000), now)).toBe(true);
    expect(holdsSeat(hold("CONFIRMED", 99 * 60 * 60_000), now)).toBe(true);
  });

  it("keeps a refused booking's seat for a day, so it can be sorted out", () => {
    expect(holdsSeat(hold("REJECTED", 0, 60 * 60_000), now)).toBe(true);
    expect(holdsSeat(hold("REJECTED", 0, 25 * 60 * 60_000), now)).toBe(false);
  });

  it("counts nothing for an expired or cancelled booking", () => {
    expect(holdsSeat(hold("EXPIRED"), now)).toBe(false);
    expect(holdsSeat(hold("CANCELLED"), now)).toBe(false);
  });

  it("takes the holds off the seats, and never goes below nothing", () => {
    const bookings = [hold("CONFIRMED"), hold("CHECKING"), hold("EXPIRED")];
    expect(seatsLeft(6, bookings, now)).toBe(4);
    expect(seatsLeft(1, bookings, now)).toBe(0);
  });

  it("gives a seat back the moment a hold runs out", () => {
    const bookings = [hold("AWAITING_PAYMENT", 2 * 60 * 60_000 + 1)];
    expect(seatsLeft(6, bookings, now)).toBe(6);
  });
});

describe("who may move a booking where", () => {
  it("lets a student send a screenshot but never confirm themselves", () => {
    expect(canMove("AWAITING_PAYMENT", "CHECKING", "student")).toBe(true);
    expect(canMove("AWAITING_PAYMENT", "CONFIRMED", "student")).toBe(false);
    expect(canMove("CHECKING", "CONFIRMED", "student")).toBe(false);
  });

  it("lets the owner decide, and the job expire", () => {
    expect(canMove("CHECKING", "CONFIRMED", "owner")).toBe(true);
    expect(canMove("CHECKING", "REJECTED", "owner")).toBe(true);
    expect(canMove("AWAITING_PAYMENT", "EXPIRED", "system")).toBe(true);
    expect(canMove("AWAITING_PAYMENT", "EXPIRED", "student")).toBe(false);
  });

  it("lets a refused booking be sent again", () => {
    expect(canMove("REJECTED", "CHECKING", "student")).toBe(true);
  });

  it("treats confirmed, expired and cancelled as final", () => {
    for (const to of ["CHECKING", "CONFIRMED", "REJECTED"] as Status[]) {
      for (const who of ["student", "owner", "system"] as const) {
        expect(canMove("CONFIRMED", to, who)).toBe(false);
        expect(canMove("EXPIRED", to, who)).toBe(false);
        expect(canMove("CANCELLED", to, who)).toBe(false);
      }
    }
  });

  it("lets the desk confirm a cash payment with no screenshot", () => {
    expect(canMove("AWAITING_PAYMENT", "CONFIRMED", "owner")).toBe(true);
  });
});

describe("a booking that is still open", () => {
  it("is one waiting to be paid for, or one that was refused", () => {
    // These are the two a student would otherwise book a second time,
    // ending up competing with themselves for the last seat.
    expect(isOpen("AWAITING_PAYMENT")).toBe(true);
    expect(isOpen("REJECTED")).toBe(true);
    for (const s of ["CHECKING", "CONFIRMED", "EXPIRED", "CANCELLED"] as Status[]) {
      expect(isOpen(s)).toBe(false);
    }
  });

  it("is the same two a screenshot may be sent against", () => {
    expect(acceptsScreenshot("AWAITING_PAYMENT")).toBe(true);
    expect(acceptsScreenshot("REJECTED")).toBe(true);
    // Already checking, or already decided: a new picture changes nothing.
    for (const s of ["CHECKING", "CONFIRMED", "EXPIRED", "CANCELLED"] as Status[]) {
      expect(acceptsScreenshot(s)).toBe(false);
    }
  });
});

describe("attempts", () => {
  it("is one go, plus whatever the owner handed back", () => {
    expect(attemptsAllowed(0)).toBe(1);
    expect(attemptsAllowed(2)).toBe(3);
    // A negative can only be a bug upstream; it must not grant zero goes.
    expect(attemptsAllowed(-5)).toBe(1);
  });

  it("counts down as they are used, and stops at nothing", () => {
    expect(attemptsLeft(0, 0)).toBe(1);
    expect(attemptsLeft(0, 1)).toBe(0);
    expect(attemptsLeft(1, 1)).toBe(1);
    expect(attemptsLeft(0, 9)).toBe(0);
  });
});

describe("the name and the phone", () => {
  it("wants two words in a name", () => {
    expect(isFullName("Aziz Karimov")).toBe(true);
    expect(isFullName("  Aziz   Karimov  ")).toBe(true);
    expect(isFullName("Aziz")).toBe(false);
    expect(isFullName("   ")).toBe(false);
  });

  it("tidies a name without judging it", () => {
    expect(cleanFullName("  Aziz   Karimov ")).toBe("Aziz Karimov");
  });

  it("takes a phone number however it is typed, and stores one shape", () => {
    for (const typed of ["901234567", "+998901234567", "998 90 123 45 67", "(90) 123-45-67"]) {
      expect(normalisePhone(typed)).toBe("+998901234567");
    }
  });

  it("refuses one that is the wrong length", () => {
    expect(normalisePhone("12345")).toBe(null);
    expect(normalisePhone("9012345678")).toBe(null);
    expect(normalisePhone("")).toBe(null);
    expect(isPhone("+99890123456")).toBe(false);
    expect(isPhone("+998901234567")).toBe(true);
  });
});

describe("the booking code", () => {
  it("is six characters a person can read out", () => {
    const code = codeFromBytes(new Uint8Array([0, 1, 2, 3, 4, 5]));
    expect(code).toHaveLength(6);
    expect(isCode(code)).toBe(true);
  });

  it("leaves out the characters that get misread", () => {
    for (const c of ["I", "O", "0", "1"]) expect(CODE_ALPHABET).not.toContain(c);
  });

  it("refuses anything that is not one", () => {
    expect(isCode("ABC12")).toBe(false);
    expect(isCode("ABCI23")).toBe(false);
    expect(isCode("abc123")).toBe(false);
  });
});

/**
 * A try the owner hands back has to be reachable.
 *
 * The server action that starts an attempt counts sittings against
 * `attemptsAllowed`, but the screen that offers Start was reading only
 * the last sitting: finished meant finished, whatever the owner had
 * given. The 🎁 message then opened a page that said "see my result".
 */
describe("a second attempt", () => {
  it("is not there until the owner gives one", () => {
    expect(attemptsAllowed(0)).toBe(1);
    expect(attemptsLeft(0, 1)).toBe(0);
  });

  it("appears the moment one is given, and lasts exactly one sitting", () => {
    expect(attemptsAllowed(1)).toBe(2);
    expect(attemptsLeft(1, 1)).toBe(1);
    expect(attemptsLeft(1, 2)).toBe(0);
  });

  it("stacks, because the owner may give more than one", () => {
    expect(attemptsLeft(3, 2)).toBe(2);
  });

  it("never goes below zero, whatever the counts say", () => {
    expect(attemptsLeft(0, 5)).toBe(0);
    expect(attemptsLeft(-2, 0)).toBe(1);
  });
});
