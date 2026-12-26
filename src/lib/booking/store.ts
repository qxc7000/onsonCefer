import { randomBytes } from "node:crypto";
import type { Booking, BookingStatus, Prisma } from "@/generated/prisma";
import { record } from "@/lib/admin/audit";
import { prisma } from "@/lib/db/client";
import { catalog, catalogItem, fullMockMinutes, paperIdOf, type CatalogTest } from "./catalog";
import {
  overlaps,
  CODE_LENGTH,
  canMove,
  cleanFullName,
  codeFromBytes,
  generateSlots,
  holdsSeat,
  isFullName,
  normalisePhone,
  seatsLeft,
  stillBookable,
  type Mover,
  type Place,
  type Status,
} from "./rules";
import { getSettings, type Settings } from "./settings";

/**
 * Making and moving bookings.
 *
 * The website and the bot both come through here. That is the point: two
 * booking paths with two sets of checks is two sets of rules, and the one
 * that matters — is this seat still free — has to be decided in the same
 * transaction that takes it, or two people get the same chair.
 */

export type CreateInput = {
  studentId: string;
  testId: string;
  place: Place;
  /** ISO instant of the centre time. Null for an online test. */
  slotStart: string | null;
  fullName: string;
  phone: string;
};

export type CreateError =
  | "invalid"
  | "slot_full"
  | "no_such_test"
  | "payments_closed"
  /** They already hold a seat at this time (C10). */
  | "already_booked_at_time"
  /** Booking has closed for this time (Z4). */
  | "too_late"
  /** They have already paid for this test and not sat it (03 §1.3). */
  | "already_have";

export type CreateResult =
  | { ok: true; booking: Booking; test: CatalogTest }
  | { ok: false; error: CreateError; code?: string };

/** A code nobody has. Six characters collide rarely; retry if they do. */
async function freeCode(tx: Prisma.TransactionClient): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = codeFromBytes(new Uint8Array(randomBytes(CODE_LENGTH)));
    const taken = await tx.booking.findUnique({ where: { code }, select: { code: true } });
    if (!taken) return code;
  }
  throw new Error("Could not make a booking code.");
}

/**
 * The centre times on offer, with how many seats each has left.
 *
 * Three things changed here, and each was a bug a student could meet:
 *
 * - **A full time is still on the list**, with `seatsLeft: 0`. Dropping
 *   it made a busy day disappear, and a student could not tell "full"
 *   from "not open yet" (SC2).
 * - **A seat is held for the whole test**, not just its start time. Six
 *   seats at 10:00 and six at 12:00 put twelve people in a six-seat room
 *   from 12:00, because a full mock runs three hours (SC3).
 * - **Booking closes before the time**, by the notice in Settings (SC4).
 *
 * `minutes` is the length of the test being booked, so a Reading student
 * sees 10:00–11:00 where a full mock sees 10:00–13:00.
 */
export async function openSlots(
  settings: Settings,
  now = new Date(),
  minutes = fullMockMinutes(),
): Promise<{ start: Date; seatsLeft: number; endsAt: Date }[]> {
  const times = generateSlots({
    week: settings.week,
    closed: settings.closed,
    now,
    closeBeforeMinutes: settings.closeBeforeMinutes,
  });
  if (times.length === 0) return [];

  // Everything that could overlap, not just bookings that start here.
  const first = times[0];
  const last = times[times.length - 1];
  const held = await prisma.booking.findMany({
    where: {
      place: "CENTRE",
      slotStart: {
        gte: new Date(first.getTime() - fullMockMinutes() * 60_000),
        lte: new Date(last.getTime() + fullMockMinutes() * 60_000),
      },
      status: { in: ["AWAITING_PAYMENT", "CHECKING", "CONFIRMED", "REJECTED"] },
    },
    select: { slotStart: true, status: true, heldFrom: true, decidedAt: true, kind: true, paperId: true },
  });

  const lengths = await testLengths(settings);

  return times
    .map((start) => {
      const against = { start, minutes };
      const clashing = held.filter(
        (h) =>
          h.slotStart !== null &&
          overlaps(against, { start: h.slotStart, minutes: lengths.get(keyOf(h)) ?? minutes }),
      );
      return {
        start,
        endsAt: new Date(start.getTime() + minutes * 60_000),
        seatsLeft: seatsLeft(
          settings.seatsPerTime,
          clashing.map((m) => ({
            status: m.status as Status,
            heldFrom: m.heldFrom,
            decidedAt: m.decidedAt,
            slotStart: m.slotStart,
          })),
          now,
        ),
      };
    })
    // A day with no free seat at all is left out by the caller; a single
    // full time stays, so the student sees "no seats" rather than nothing.
    .filter((s) => s.seatsLeft >= 0);
}

/** The key a booking's length is stored under: its kind, or its paper. */
function keyOf(b: { kind: string; paperId: string | null }): string {
  return b.kind === "FULL" ? "FULL" : (b.paperId ?? b.kind);
}

/** How long each test on sale lasts, in minutes, from spec.ts through catalog. */
async function testLengths(settings: Settings): Promise<Map<string, number>> {
  const items = await catalog(settings);
  const out = new Map<string, number>();
  for (const item of items) out.set(item.kind === "FULL" ? "FULL" : item.id, item.minutes);
  return out;
}



/**
 * Make a booking, or bring back the one they already have.
 *
 * A student who starts booking the same test twice does not want two
 * bookings; they want the one they abandoned. Reusing it also means the
 * seat they were holding is the seat they end up with, rather than
 * competing with themselves for the last one.
 */
export async function createBooking(input: CreateInput, now = new Date()): Promise<CreateResult> {
  const settings = await getSettings();
  const test = await catalogItem(settings, input.testId);
  if (!test) return { ok: false, error: "no_such_test" };

  const fullName = cleanFullName(input.fullName);
  const phone = normalisePhone(input.phone);
  if (!isFullName(fullName) || !phone) return { ok: false, error: "invalid" };
  if (input.place !== "CENTRE" && input.place !== "ONLINE") return { ok: false, error: "invalid" };

  // A centre booking must name a time that is really on offer. Checked
  // against the generated list rather than the string we were handed, so
  // a made-up time cannot become a seat.
  let slotStart: Date | null = null;
  if (input.place === "CENTRE") {
    if (!input.slotStart) return { ok: false, error: "invalid" };
    const wanted = new Date(input.slotStart);
    if (Number.isNaN(wanted.getTime())) return { ok: false, error: "invalid" };
    const offered = generateSlots({ week: settings.week, closed: settings.closed, now });
    if (!offered.some((s) => s.getTime() === wanted.getTime())) return { ok: false, error: "invalid" };
    slotStart = wanted;
  }

  const paperId = paperIdOf(test);

  try {
    const booking = await prisma.$transaction(async (tx) => {
      /*
       * One booker at a time, per time.
       *
       * A transaction was not enough on its own: Postgres runs READ
       * COMMITTED by default, so two of these at once both read "five of
       * six taken" and both insert. The advisory lock is held until this
       * transaction ends, so the second waits and then counts again.
       */
      if (slotStart) {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`slot:${slotStart.toISOString()}`}))`;
      }

      // The seat count is read and taken inside one transaction. Read it
      // outside and two people can both see the last seat.
      if (slotStart) {
        const held = await tx.booking.findMany({
          where: {
            place: "CENTRE",
            slotStart,
            status: { in: ["AWAITING_PAYMENT", "CHECKING", "CONFIRMED", "REJECTED"] },
          },
          select: { studentId: true, status: true, heldFrom: true, decidedAt: true, slotStart: true },
        });
        const live = held.filter((h) => holdsSeat({ ...h, status: h.status as Status }, now));

        // One booking per student per time. The count used to exclude
        // their own, so three bookings at 10:00 by one person counted as
        // zero against themselves — and one body cannot sit three.
        const already = live.find((h) => h.studentId === input.studentId);
        if (already) throw new AlreadyBooked();

        if (live.length >= settings.seatsPerTime) throw new SlotFull();

        // A seat a minute before the exam starts is a seat nobody can
        // reach. Checked again here, not only in the list the student saw.
        if (!stillBookable(slotStart, settings.closeBeforeMinutes, now)) throw new TooLate();
      }

      // Already paid for this test and not sat it? Selling it twice is
      // taking money for something they already hold.
      const paidFor = await tx.booking.findFirst({
        where: {
          studentId: input.studentId,
          kind: test.kind,
          paperId,
          status: { in: ["CHECKING", "CONFIRMED"] },
          sittings: { none: {} },
        },
        select: { id: true, code: true },
      });
      if (paidFor) throw new AlreadyHave(paidFor.code);

      const open = await tx.booking.findFirst({
        where: {
          studentId: input.studentId,
          kind: test.kind,
          paperId,
          status: { in: ["AWAITING_PAYMENT", "REJECTED"] },
        },
        orderBy: { createdAt: "desc" },
      });

      await tx.student.update({
        where: { id: input.studentId },
        data: { fullName, phone },
      });

      if (open) {
        return tx.booking.update({
          where: { id: open.id },
          data: {
            place: input.place,
            slotStart,
            fullName,
            phone,
            // Re-priced on reuse: they are agreeing to it again now.
            price: test.price,
            status: "AWAITING_PAYMENT",
            // The hold starts again now. Counting from the original
            // createdAt gave a student who came back the next day a
            // booking that had already run out.
            heldFrom: now,
            cancelledAt: null,
            // The old decision no longer applies to this booking.
            reason: null,
            decidedAt: null,
            decidedById: null,
            screenshotPath: null,
            screenshotVia: null,
            sentAt: null,
          },
        });
      }

      return tx.booking.create({
        data: {
          code: await freeCode(tx),
          studentId: input.studentId,
          paperId,
          kind: test.kind,
          place: input.place,
          slotStart,
          fullName,
          phone,
          price: test.price,
          heldFrom: now,
        },
      });
    });

    await record({
      userId: null,
      action: "booking.create",
      entity: "Booking",
      entityId: booking.id,
      after: { code: booking.code, kind: booking.kind, place: booking.place, price: booking.price },
    });
    return { ok: true, booking, test };
  } catch (e) {
    if (e instanceof SlotFull) return { ok: false, error: "slot_full" };
    if (e instanceof AlreadyBooked) return { ok: false, error: "already_booked_at_time" };
    if (e instanceof TooLate) return { ok: false, error: "too_late" };
    if (e instanceof AlreadyHave) return { ok: false, error: "already_have", code: e.code };
    throw e;
  }
}

class SlotFull extends Error {}
/** This student already holds a seat at this time. */
class AlreadyBooked extends Error {}
/** Booking has closed for this time. */
class TooLate extends Error {}
/** They have already paid for this test and not sat it. */
class AlreadyHave extends Error {
  constructor(readonly code: string) {
    super("already_have");
  }
}

/**
 * Move a booking, with the rules about who may do it applied here rather
 * than at each call site. Returns null when the move is not allowed —
 * which happens honestly, when two admins press Confirm at once.
 */
export async function move(
  id: string,
  to: Status,
  who: Mover,
  /**
   * Scalars only. The move is an updateMany with the old status in its
   * where clause — that is what makes it happen once when two admins
   * press Confirm together — and updateMany cannot connect a relation.
   * "Unchecked" is Prisma's word for writing the foreign key itself,
   * which is what a bulk update has to do.
   */
  extra: Prisma.BookingUncheckedUpdateManyInput = {},
): Promise<Booking | null> {
  const current = await prisma.booking.findUnique({ where: { id }, select: { status: true } });
  if (!current || !canMove(current.status as Status, to, who)) return null;

  // The old status is in the where clause, so the move happens once even
  // if two requests arrive together.
  const done = await prisma.booking.updateMany({
    where: { id, status: current.status as BookingStatus },
    data: { status: to as BookingStatus, ...extra },
  });
  if (done.count === 0) return null;
  return prisma.booking.findUnique({ where: { id } });
}

/** This student's booking, by the code they were given. */
export async function bookingByCode(code: string, studentId?: string) {
  const row = await prisma.booking.findUnique({
    where: { code },
    include: { paper: { select: { id: true, title: true } }, student: true },
  });
  if (!row) return null;
  if (studentId && row.studentId !== studentId) return null;
  return row;
}

/** The booking a student still has open for a test, if any. */
export async function openBookingFor(studentId: string, testId: string) {
  const settings = await getSettings();
  const test = await catalogItem(settings, testId);
  if (!test) return null;
  return prisma.booking.findFirst({
    where: {
      studentId,
      kind: test.kind,
      paperId: paperIdOf(test),
      status: { in: ["AWAITING_PAYMENT", "REJECTED"] },
    },
    orderBy: { createdAt: "desc" },
  });
}
