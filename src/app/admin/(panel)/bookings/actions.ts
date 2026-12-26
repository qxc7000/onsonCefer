"use server";

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { requireStaff } from "@/lib/admin/auth";
import { createBooking, move } from "@/lib/booking/store";
import { getSettings } from "@/lib/booking/settings";
import { prisma } from "@/lib/db/client";
import { tellStudent } from "@/lib/telegram/notify";
import { failed, ok, type ActionResult } from "@/lib/admin/result";

/**
 * Deciding a payment.
 *
 * Every one of these writes an audit line and makes the bot say so. The
 * owner's rule is that nobody at the centre writes to a student: a press
 * here is the message.
 */

const WITH_STUDENT = {
  student: true,
  paper: { select: { title: true } },
} as const;

async function owner() {
  // Super admin only. The middleware turned teachers away already; this
  // is the server saying it again, where it can see the database.
  return requireStaff("admin");
}

async function announce(bookingId: string, reason?: string): Promise<void> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: WITH_STUDENT });
  if (!booking) return;
  const settings = await getSettings();

  if (booking.status === "CONFIRMED") {
    if (booking.place === "ONLINE") {
      await tellStudent(booking.student.telegramId, "confirmedOnline", booking);
    } else {
      await tellStudent(booking.student.telegramId, "confirmedCentre", booking, settings.address);
    }
    return;
  }
  if (booking.status === "REJECTED") {
    await tellStudent(booking.student.telegramId, "rejected", booking, reason ?? "");
  }
}

/**
 * Why a move was refused, in words the owner can act on.
 *
 * The rules decide; this reads the booking back and says what it is now,
 * because "nothing happened" with a success toast is worse than an
 * error.
 */
async function whyNot(id: string, what: string): Promise<string> {
  const booking = await prisma.booking.findUnique({ where: { id }, select: { status: true, code: true } });
  if (!booking) return "That booking is no longer here.";
  const was: Record<string, string> = {
    CONFIRMED: "is already confirmed",
    REJECTED: "was already refused",
    EXPIRED: "has expired",
    CANCELLED: "was cancelled",
    AWAITING_PAYMENT: "has no screenshot yet",
    CHECKING: "is waiting to be checked",
  };
  return `Could not ${what} ${booking.code}: it ${was[booking.status] ?? "has moved on"}. Reload to see where it is now.`;
}

/** What createBooking refused, in a sentence. */
function bookingError(error: string): string {
  const words: Record<string, string> = {
    slot_full: "That time is full.",
    no_slot: "A centre booking needs a time.",
    bad_name: "That name needs a first name and a surname.",
    bad_phone: "That phone number is not a +998 number.",
    unknown_test: "That test is not for sale.",
  };
  return words[error] ?? `The booking could not be made (${error}).`;
}

export async function confirm(id: string): Promise<ActionResult> {
  const staff = await owner();
  const moved = await move(id, "CONFIRMED", "owner", { decidedById: staff.id, decidedAt: new Date() });
  // A refused move used to return silently, and the screen still said
  // "Confirmed. The student was told." while nothing had happened.
  if (!moved) return failed(await whyNot(id, "confirm"));
  await record({ userId: staff.id, action: "booking.confirm", entity: "Booking", entityId: id, after: { code: moved.code } });
  await announce(id);
  revalidatePath("/admin/bookings");
  return ok();
}

export async function reject(id: string, reason: string): Promise<ActionResult> {
  const staff = await owner();
  const why = reason.trim().slice(0, 300);
  const moved = await move(id, "REJECTED", "owner", {
    decidedById: staff.id,
    decidedAt: new Date(),
    reason: why,
  });
  if (!moved) return failed(await whyNot(id, "reject"));
  await record({ userId: staff.id, action: "booking.reject", entity: "Booking", entityId: id, after: { code: moved.code, reason: why } });
  await announce(id, why);
  revalidatePath("/admin/bookings");
  return ok();
}

/** They handed over cash. No screenshot, but the same confirmation. */
export async function paidInCash(id: string): Promise<ActionResult> {
  const staff = await owner();
  const moved = await move(id, "CONFIRMED", "owner", {
    cash: true,
    decidedById: staff.id,
    decidedAt: new Date(),
    noRefundAt: new Date(),
  });
  if (!moved) return failed(await whyNot(id, "mark as paid"));
  await record({ userId: staff.id, action: "booking.cash", entity: "Booking", entityId: id, after: { code: moved.code } });
  await announce(id);
  revalidatePath("/admin/bookings");
  return ok();
}

/**
 * Somebody paid at the desk without booking first.
 *
 * Makes the booking and confirms it in one go, through the same function
 * a student would have used, so the seat accounting is the same.
 */
export async function paidAtDesk(studentId: string, testId: string): Promise<ActionResult> {
  const staff = await owner();
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { fullName: true, firstName: true, lastName: true, phone: true },
  });
  if (!student) return failed("That student is no longer here.");

  const made = await createBooking({
    studentId,
    testId,
    place: "CENTRE",
    // The desk is taking them now, not booking a seat for later.
    slotStart: null,
    fullName: student.fullName ?? [student.firstName, student.lastName].filter(Boolean).join(" "),
    phone: student.phone ?? "+998000000000",
  });
  if (!made.ok) return failed(bookingError(made.error));
  const paid = await paidInCash(made.booking.id);
  if (!paid.ok) return paid;
  await record({
    userId: staff.id,
    action: "booking.cash",
    entity: "Booking",
    entityId: made.booking.id,
    after: { code: made.booking.code, atDesk: true },
  });
  return ok();
}
