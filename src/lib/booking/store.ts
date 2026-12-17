import { randomBytes } from "node:crypto";
import type { Booking, BookingStatus, Prisma } from "@/generated/prisma";
import { record } from "@/lib/admin/audit";
import { prisma } from "@/lib/db/client";
import { catalogItem, paperIdOf, type CatalogTest } from "./catalog";
import {
  CODE_LENGTH,
  canMove,
  cleanFullName,
  codeFromBytes,
  generateSlots,
  holdsSeat,
  isFullName,
  normalisePhone,
  seatsLeft,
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

export type CreateResult =
  | { ok: true; booking: Booking; test: CatalogTest }
  | { ok: false; error: "invalid" | "slot_full" | "no_such_test" | "payments_closed" };

/** A code nobody has. Six characters collide rarely; retry if they do. */
async function freeCode(tx: Prisma.TransactionClient): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = codeFromBytes(new Uint8Array(randomBytes(CODE_LENGTH)));
    const taken = await tx.booking.findUnique({ where: { code }, select: { code: true } });
    if (!taken) return code;
  }
  throw new Error("Could not make a booking code.");
}

/** The centre times still open, with how many seats each has left. */
export async function openSlots(
  settings: Settings,
  now = new Date(),
): Promise<{ start: Date; seatsLeft: number }[]> {
  const times = generateSlots({ week: settings.week, closed: settings.closed, now });
  if (times.length === 0) return [];

  const held = await prisma.booking.findMany({
    where: {
      place: "CENTRE",
      slotStart: { in: times },
      status: { in: ["AWAITING_PAYMENT", "CHECKING", "CONFIRMED", "REJECTED"] },
    },
    select: { slotStart: true, status: true, createdAt: true, decidedAt: true },
  });

  return times
    .map((start) => {
      const mine = held.filter((h) => h.slotStart?.getTime() === start.getTime());
      return {
        start,
        seatsLeft: seatsLeft(settings.seatsPerTime, mine.map((m) => ({ ...m, status: m.status as Status })), now),
      };
    })
    .filter((s) => s.seatsLeft > 0);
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
      // The seat count is read and taken inside one transaction. Read it
      // outside and two people can both see the last seat.
      if (slotStart) {
        const held = await tx.booking.findMany({
          where: {
            place: "CENTRE",
            slotStart,
            status: { in: ["AWAITING_PAYMENT", "CHECKING", "CONFIRMED", "REJECTED"] },
            NOT: { studentId: input.studentId },
          },
          select: { status: true, createdAt: true, decidedAt: true },
        });
        const taken = held.filter((h) => holdsSeat({ ...h, status: h.status as Status }, now)).length;
        if (taken >= settings.seatsPerTime) throw new SlotFull();
      }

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
    throw e;
  }
}

class SlotFull extends Error {}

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
