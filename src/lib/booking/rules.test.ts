import { describe, expect, it } from "vitest";
import {
  BOOKING_DAYS,
  CODE_ALPHABET,
  acceptsScreenshot,
  attemptsAllowed,
  attemptsLeft,
  canMove,
  cleanFullName,
  closesAt,
  codeFromBytes,
  generateSlots,
  holdEndsAt,
  holdsSeat,
  isCode,
  isDayKey,
  isFullName,
  isOpen,
  isPhone,
  isTime,
  normalisePhone,
  overlaps,
  rejectionRanOut,
  seatsLeft,
  slotInstant,
  stillBookable,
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
  const hold = (
    status: Status,
    ageMs = 0,
    decidedAgoMs: number | null = null,
    slotStart: Date | null = null,
  ): SeatHold => ({
    status,
    // heldFrom, not createdAt: a refused booking picked up again starts
    // holding from then, or its two hours are already spent.
    heldFrom: new Date(now.getTime() - ageMs),
    decidedAt: decidedAgoMs === null ? null : new Date(now.getTime() - decidedAgoMs),
    slotStart,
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

/**
 * The rules a seat follows, after the rewrite in the admin-and-bot job.
 *
 * Each of these was a way the centre could end up with more people than
 * chairs, or with a seat nobody could use.
 */
describe("a hold ends when the test starts", () => {
  const now = new Date("2026-12-26T09:00:00.000Z");

  it("still gives two hours when the test is far off", () => {
    const b = { status: "AWAITING_PAYMENT" as Status, heldFrom: now, decidedAt: null, slotStart: new Date("2026-12-28T05:00:00.000Z") };
    expect(holdEndsAt(b)).toBe(now.getTime() + 2 * 60 * 60_000);
  });

  it("ends at the test time when that comes first", () => {
    // Booked at 13:30 for 14:00: the hold used to run to 15:30, an hour
    // and a half after the exam it was for had started.
    const slotStart = new Date(now.getTime() + 30 * 60_000);
    const b = { status: "AWAITING_PAYMENT" as Status, heldFrom: now, decidedAt: null, slotStart };
    expect(holdEndsAt(b)).toBe(slotStart.getTime());
    expect(holdsSeat(b, new Date(slotStart.getTime() + 1))).toBe(false);
  });

  it("counts from heldFrom, so a booking picked up again gets its full time", () => {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60_000);
    const old = { status: "AWAITING_PAYMENT" as Status, heldFrom: yesterday, decidedAt: null, slotStart: null };
    const reused = { ...old, heldFrom: now };
    expect(holdsSeat(old, now)).toBe(false);
    expect(holdsSeat(reused, now)).toBe(true);
  });
});

describe("a refused booking ends", () => {
  const now = new Date("2026-12-26T09:00:00.000Z");

  it("runs out a day after the refusal", () => {
    const decidedAt = new Date(now.getTime() - 24 * 60 * 60_000);
    expect(rejectionRanOut({ decidedAt, slotStart: null }, now)).toBe(true);
    expect(rejectionRanOut({ decidedAt: new Date(now.getTime() - 60_000), slotStart: null }, now)).toBe(false);
  });

  it("runs out at the test time when that is sooner", () => {
    const decidedAt = new Date(now.getTime() - 60_000);
    const slotStart = new Date(now.getTime() - 1);
    expect(rejectionRanOut({ decidedAt, slotStart }, now)).toBe(true);
  });

  it("says nothing about a booking nobody has decided", () => {
    expect(rejectionRanOut({ decidedAt: null, slotStart: null }, now)).toBe(false);
  });
});

describe("a seat is held for the whole test", () => {
  const at = (hhmm: string) => new Date(`2026-12-28T${hhmm}:00.000Z`);

  it("sees a three-hour mock across the times it runs through", () => {
    const fullMock = { start: at("05:00"), minutes: 180 };
    expect(overlaps(fullMock, { start: at("07:00"), minutes: 60 })).toBe(true);
    expect(overlaps(fullMock, { start: at("08:00"), minutes: 60 })).toBe(false);
  });

  it("does not count a test that ends exactly as the next begins", () => {
    expect(overlaps({ start: at("05:00"), minutes: 60 }, { start: at("06:00"), minutes: 60 })).toBe(false);
  });

  it("is the same answer whichever way round it is asked", () => {
    const a = { start: at("05:00"), minutes: 180 };
    const b = { start: at("06:00"), minutes: 60 };
    expect(overlaps(a, b)).toBe(overlaps(b, a));
  });
});

describe("booking closes before the time", () => {
  const slot = new Date("2026-12-28T05:00:00.000Z");

  it("shuts an hour before, by default", () => {
    expect(closesAt(slot, 60)).toBe(slot.getTime() - 60 * 60_000);
    expect(stillBookable(slot, 60, new Date(slot.getTime() - 61 * 60_000))).toBe(true);
    expect(stillBookable(slot, 60, new Date(slot.getTime() - 59 * 60_000))).toBe(false);
  });

  it("with no notice set, closes as the time starts", () => {
    expect(stillBookable(slot, 0, new Date(slot.getTime() - 1))).toBe(true);
    expect(stillBookable(slot, 0, slot)).toBe(false);
  });

  it("keeps a time off the generated list once it has closed", () => {
    const week: string[][] = [[], [], [], [], [], [], []];
    // 2026-12-28 is a Monday.
    week[0] = ["10:00"];
    const justBefore = new Date("2026-12-28T04:30:00.000Z"); // 09:30 Tashkent
    expect(generateSlots({ week, closed: [], now: justBefore, days: 2, closeBeforeMinutes: 60 })).toHaveLength(0);
    expect(generateSlots({ week, closed: [], now: justBefore, days: 2, closeBeforeMinutes: 0 })).toHaveLength(1);
  });
});

describe("who may cancel, and when", () => {
  it("lets a student cancel only before the screenshot", () => {
    expect(canMove("AWAITING_PAYMENT", "CANCELLED", "student")).toBe(true);
    // Z3: once it is being checked, the decision is the owner's.
    expect(canMove("CHECKING", "CANCELLED", "student")).toBe(false);
    expect(canMove("CHECKING", "CANCELLED", "owner")).toBe(true);
  });
});
