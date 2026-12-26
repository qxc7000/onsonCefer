import { record } from "@/lib/admin/audit";
import { prisma } from "@/lib/db/client";
import { HOLD_MS, REMINDER_HOUR, rejectionRanOut, tashkentDayKey, tashkentHour } from "./rules";

/**
 * The two things that have to happen without anybody pressing anything.
 *
 * Both return what should be said rather than saying it: the bot process
 * owns talking to Telegram, and a database module that sends messages is
 * a database module that cannot be run anywhere else.
 */

export type Notice = {
  bookingId: string;
  code: string;
  chatId: string;
  lang: "uz" | "en";
  testTitle: string;
  slotStart: Date | null;
};

function notice(row: {
  id: string;
  code: string;
  slotStart: Date | null;
  kind: string;
  paper: { title: string } | null;
  student: { telegramId: string; lang: "UZ" | "EN" | null };
}): Notice {
  return {
    bookingId: row.id,
    code: row.code,
    chatId: row.student.telegramId,
    lang: row.student.lang === "EN" ? "en" : "uz",
    testTitle: row.paper?.title ?? "Full mock",
    slotStart: row.slotStart,
  };
}

const INCLUDE = {
  paper: { select: { title: true } },
  student: { select: { telegramId: true, lang: true } },
} as const;

/**
 * Bookings whose two hours ran out before anybody paid.
 *
 * Expiring them is what gives the seat back. Done one at a time with the
 * old status in the where clause, so a student who pays at the same
 * moment as the job runs keeps their booking rather than losing it to a
 * race.
 */
export async function expireStale(now = new Date()): Promise<Notice[]> {
  // Two hours from when the hold started — which is not createdAt for a
  // booking that was refused and picked up again — or the test time, if
  // that comes first. A booking made at 13:30 for 14:00 used to hold its
  // seat until 15:30, an hour and a half after the exam began.
  const maybe = await prisma.booking.findMany({
    where: { status: "AWAITING_PAYMENT", heldFrom: { lt: new Date(now.getTime() - HOLD_MS) } },
    select: { id: true, code: true, slotStart: true, kind: true, heldFrom: true, ...INCLUDE },
  });
  const soon = await prisma.booking.findMany({
    where: {
      status: "AWAITING_PAYMENT",
      slotStart: { not: null, lte: now },
    },
    select: { id: true, code: true, slotStart: true, kind: true, heldFrom: true, ...INCLUDE },
  });
  const stale = [...maybe, ...soon.filter((s) => !maybe.some((m) => m.id === s.id))];

  const out: Notice[] = [];
  for (const row of stale) {
    const done = await prisma.booking.updateMany({
      where: { id: row.id, status: "AWAITING_PAYMENT" },
      data: { status: "EXPIRED" },
    });
    if (done.count === 0) continue;
    await record({
      userId: null,
      action: "booking.expire",
      entity: "Booking",
      entityId: row.id,
      after: { code: row.code },
    });
    out.push(notice(row));
  }
  return out;
}

/**
 * Refused bookings that have run out.
 *
 * A refusal used to last for ever: the seat came free after a day, but
 * the booking stayed REJECTED, so a student could still send a new
 * screenshot for a time that had already passed and the owner could
 * still confirm it — putting more people on a time than the room holds.
 * A day to sort it out, or the test time, whichever comes first.
 */
export async function expireRejected(now = new Date()): Promise<Notice[]> {
  const rows = await prisma.booking.findMany({
    where: { status: "REJECTED", decidedAt: { not: null } },
    select: { id: true, code: true, slotStart: true, kind: true, decidedAt: true, ...INCLUDE },
  });

  const out: Notice[] = [];
  for (const row of rows) {
    if (!rejectionRanOut(row, now)) continue;
    const done = await prisma.booking.updateMany({
      where: { id: row.id, status: "REJECTED" },
      data: { status: "EXPIRED" },
    });
    if (done.count === 0) continue;
    await record({
      userId: null,
      action: "booking.expire",
      entity: "Booking",
      entityId: row.id,
      after: { code: row.code, was: "REJECTED" },
    });
    out.push(notice(row));
  }
  return out;
}

/** "YYYY-MM-DD" for tomorrow in Tashkent. */
function tomorrowKey(now: Date): string {
  return tashkentDayKey(new Date(now.getTime() + 24 * 60 * 60_000));
}

/**
 * The evening-before reminder, for confirmed centre bookings.
 *
 * Sent once per booking, which the stamp guarantees: the job may run
 * every five minutes through the whole of six o'clock without anybody
 * being reminded twice. Online bookings get nothing — there is nowhere
 * for them to turn up to.
 */
export async function remindersDue(now = new Date()): Promise<Notice[]> {
  if (tashkentHour(now) !== REMINDER_HOUR) return [];

  const tomorrow = tomorrowKey(now);
  const rows = await prisma.booking.findMany({
    where: {
      status: "CONFIRMED",
      place: "CENTRE",
      reminderSentAt: null,
      slotStart: { not: null },
    },
    select: { id: true, code: true, slotStart: true, kind: true, ...INCLUDE },
  });

  const out: Notice[] = [];
  for (const row of rows) {
    if (!row.slotStart || tashkentDayKey(row.slotStart) !== tomorrow) continue;
    const done = await prisma.booking.updateMany({
      where: { id: row.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (done.count === 0) continue;
    out.push(notice(row));
  }
  return out;
}
