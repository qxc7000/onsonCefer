/**
 * The rules a booking follows, with nothing attached to them.
 *
 * Kept apart from the modules that talk to the database so these can be
 * tested the way the rest of this project's logic is: no database, no DOM,
 * no clock of their own — every function that cares about time is handed
 * the time. Both the website and the bot book through one function that
 * reads these, so the two surfaces cannot drift into different rules.
 */

/** Statuses, mirroring BookingStatus in the schema. */
export type Status =
  | "AWAITING_PAYMENT"
  | "CHECKING"
  | "CONFIRMED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELLED";

export type Place = "CENTRE" | "ONLINE";
export type Kind = "FULL" | "LISTENING" | "READING" | "WRITING" | "SPEAKING";

/**
 * Uzbekistan is UTC+5 and has had no summer time since 1995, so one
 * number is the whole conversion. Written down rather than asked of the
 * platform because a centre time must mean the same thing on the server,
 * in the bot and on a phone in another country.
 */
export const TASHKENT_OFFSET_MINUTES = 5 * 60;

/** How long a booking may sit unpaid before it lets its seat go. */
export const HOLD_MS = 2 * 60 * 60 * 1000;

/** How long a refused booking keeps its seat, so it can be sorted out. */
export const REJECTED_GRACE_MS = 24 * 60 * 60 * 1000;

/** How far ahead the centre takes bookings. */
export const BOOKING_DAYS = 14;

/* --------------------------------------------------------------- times -- */

/** "2026-12-19" for an instant, as a clock in Tashkent would read it. */
export function tashkentDayKey(at: Date): string {
  const local = new Date(at.getTime() + TASHKENT_OFFSET_MINUTES * 60_000);
  return local.toISOString().slice(0, 10);
}

/** 0 = Monday, for a "YYYY-MM-DD" day in Tashkent. */
export function weekdayOf(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  // getUTCDay is 0 = Sunday; the week here starts on Monday, as the
  // owner's opening hours are written.
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** The instant a centre time happens, from its Tashkent day and "HH:MM". */
export function slotInstant(dayKey: string, hhmm: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  const [hh, mi] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mi) - TASHKENT_OFFSET_MINUTES * 60_000);
}

/** True for "HH:MM" with a real hour and minute in it. */
export function isTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** True for "YYYY-MM-DD" that names a real day. */
export function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
}

/**
 * Every centre time that can still be booked.
 *
 * The next fourteen days from the weekly pattern, minus the days the
 * centre is shut and minus anything that has already happened. A time
 * exactly now is gone: a seat somebody cannot physically reach is not a
 * seat.
 */
export function generateSlots({
  week,
  closed,
  now,
  days = BOOKING_DAYS,
}: {
  /** Seven lists of "HH:MM", Monday first. */
  week: string[][];
  /** "YYYY-MM-DD" days the centre is shut. */
  closed: string[];
  now: Date;
  days?: number;
}): Date[] {
  const shut = new Set(closed);
  const out: Date[] = [];
  const today = tashkentDayKey(now);
  const [y, m, d] = today.split("-").map(Number);

  for (let i = 0; i < days; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    if (shut.has(day)) continue;
    for (const hhmm of week[weekdayOf(day)] ?? []) {
      if (!isTime(hhmm)) continue;
      const at = slotInstant(day, hhmm);
      if (at.getTime() <= now.getTime()) continue;
      out.push(at);
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

/** The hour the evening-before reminder goes out, on a Tashkent clock. */
export const REMINDER_HOUR = 18;

/** The hour in Tashkent, as a clock there would read it. */
export function tashkentHour(at: Date): number {
  return new Date(at.getTime() + TASHKENT_OFFSET_MINUTES * 60_000).getUTCHours();
}

/**
 * Whether a centre booking should be reminded at this moment.
 *
 * Three things have to be true, and the third is what keeps it to one
 * message: the clock in Tashkent reads six in the evening, the seat is
 * tomorrow, and nothing has been sent yet. The job runs every five
 * minutes, so without that stamp one evening would send twelve.
 */
export function reminderDue(
  booking: { slotStart: Date | null; reminderSentAt: Date | null },
  now: Date,
): boolean {
  if (tashkentHour(now) !== REMINDER_HOUR) return false;
  if (booking.reminderSentAt !== null) return false;
  if (!booking.slotStart) return false;
  const tomorrow = tashkentDayKey(new Date(now.getTime() + 24 * 60 * 60_000));
  return tashkentDayKey(booking.slotStart) === tomorrow;
}

/* --------------------------------------------------------------- seats -- */

/** The part of a booking that decides whether it is still holding a seat. */
export type SeatHold = {
  status: Status;
  createdAt: Date;
  decidedAt: Date | null;
};

/**
 * Whether this booking is still occupying its seat.
 *
 * An unpaid booking holds one for two hours, which is long enough to go
 * and pay and short enough that a seat is not lost to somebody who
 * changed their mind. A refused one holds its seat for a day, so a
 * student who sent the wrong picture still has somewhere to sit when it
 * is sorted out.
 */
export function holdsSeat(b: SeatHold, now: Date): boolean {
  switch (b.status) {
    case "AWAITING_PAYMENT":
      return now.getTime() - b.createdAt.getTime() < HOLD_MS;
    case "CHECKING":
    case "CONFIRMED":
      return true;
    case "REJECTED":
      return b.decidedAt !== null && now.getTime() - b.decidedAt.getTime() < REJECTED_GRACE_MS;
    case "EXPIRED":
    case "CANCELLED":
      return false;
  }
}

export function seatsLeft(seatsPerTime: number, bookings: SeatHold[], now: Date): number {
  return Math.max(0, seatsPerTime - bookings.filter((b) => holdsSeat(b, now)).length);
}

/* -------------------------------------------------------------- states -- */

/**
 * Which moves are allowed, and by whom.
 *
 * "student" is anything a student can cause, on the site or in the bot.
 * "owner" is the admin screens. "system" is the five-minute job. Nobody
 * else may move a booking at all — in particular a student cannot confirm
 * their own, which is the whole point of the screenshot.
 */
export type Mover = "student" | "owner" | "system";

const MOVES: Record<Status, Partial<Record<Status, Mover[]>>> = {
  AWAITING_PAYMENT: {
    CHECKING: ["student"],
    CANCELLED: ["student"],
    EXPIRED: ["system"],
    // The desk can take cash without a screenshot ever existing.
    CONFIRMED: ["owner"],
  },
  CHECKING: {
    CONFIRMED: ["owner"],
    REJECTED: ["owner"],
    CANCELLED: ["student"],
  },
  // A refused booking is not dead: they send a better picture.
  REJECTED: {
    CHECKING: ["student"],
    CONFIRMED: ["owner"],
    CANCELLED: ["student"],
  },
  // The three below are final. A new booking is made instead.
  CONFIRMED: {},
  EXPIRED: {},
  CANCELLED: {},
};

export function canMove(from: Status, to: Status, who: Mover): boolean {
  return MOVES[from][to]?.includes(who) ?? false;
}

/** The statuses a student may send a screenshot against. */
export function acceptsScreenshot(status: Status): boolean {
  return status === "AWAITING_PAYMENT" || status === "REJECTED";
}

/**
 * Whether a booking is still open, in the sense that offering a second
 * one for the same test would be a mistake. The booking is reused instead.
 */
export function isOpen(status: Status): boolean {
  return status === "AWAITING_PAYMENT" || status === "REJECTED";
}

/* ------------------------------------------------------------ attempts -- */

/** One go, plus whatever the owner has handed back. */
export function attemptsAllowed(extraTries: number): number {
  return 1 + Math.max(0, extraTries);
}

export function attemptsLeft(extraTries: number, used: number): number {
  return Math.max(0, attemptsAllowed(extraTries) - used);
}

/* ----------------------------------------------------- name and phone -- */

/**
 * Two words at least.
 *
 * The centre reads this off a list to find somebody in the room, and a
 * first name on its own does not do that. Anything beyond "there are two
 * words" is not ours to judge: people's names are their own business.
 */
export function isFullName(value: string): boolean {
  return value.trim().split(/\s+/).filter((w) => w.length > 0).length >= 2;
}

export function cleanFullName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 120);
}

/**
 * Uzbek mobile numbers: +998 and nine digits.
 *
 * Accepts what people actually type — spaces, brackets, a leading 998, a
 * bare nine digits — and stores one shape, so two bookings by the same
 * person do not look like two people.
 */
export function normalisePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const nine = digits.startsWith("998") ? digits.slice(3) : digits;
  return nine.length === 9 ? `+998${nine}` : null;
}

export function isPhone(value: string): boolean {
  return /^\+998\d{9}$/.test(value);
}

/* ---------------------------------------------------------------- code -- */

/**
 * The alphabet a booking code is drawn from.
 *
 * No I, O, 0 or 1: the code gets read down a phone line and written on a
 * sheet at the desk, and those four are the ones that come back wrong.
 */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

/** Build a code from bytes. The caller supplies them, so this stays pure. */
export function codeFromBytes(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function isCode(value: string): boolean {
  return value.length === CODE_LENGTH && [...value].every((c) => CODE_ALPHABET.includes(c));
}
