"use server";

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { requireStaff } from "@/lib/admin/auth";
import { createBooking, move } from "@/lib/booking/store";
import { getSettings } from "@/lib/booking/settings";
import { prisma } from "@/lib/db/client";
import { tellStudent } from "@/lib/telegram/notify";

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

export async function confirm(id: string): Promise<void> {
  const staff = await owner();
  const moved = await move(id, "CONFIRMED", "owner", { decidedById: staff.id, decidedAt: new Date() });
  if (!moved) return;
  await record({ userId: staff.id, action: "booking.confirm", entity: "Booking", entityId: id, after: { code: moved.code } });
  await announce(id);
  revalidatePath("/admin/bookings");
}

export async function reject(id: string, reason: string): Promise<void> {
  const staff = await owner();
  const why = reason.trim().slice(0, 300);
  const moved = await move(id, "REJECTED", "owner", {
    decidedById: staff.id,
    decidedAt: new Date(),
    reason: why,
  });
  if (!moved) return;
  await record({ userId: staff.id, action: "booking.reject", entity: "Booking", entityId: id, after: { code: moved.code, reason: why } });
  await announce(id, why);
  revalidatePath("/admin/bookings");
}

/** They handed over cash. No screenshot, but the same confirmation. */
export async function paidInCash(id: string): Promise<void> {
  const staff = await owner();
  const moved = await move(id, "CONFIRMED", "owner", {
    cash: true,
    decidedById: staff.id,
    decidedAt: new Date(),
    noRefundAt: new Date(),
  });
  if (!moved) return;
  await record({ userId: staff.id, action: "booking.cash", entity: "Booking", entityId: id, after: { code: moved.code } });
  await announce(id);
  revalidatePath("/admin/bookings");
}

/**
 * Somebody paid at the desk without booking first.
 *
 * Makes the booking and confirms it in one go, through the same function
 * a student would have used, so the seat accounting is the same.
 */
export async function paidAtDesk(studentId: string, testId: string): Promise<void> {
  const staff = await owner();
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { fullName: true, firstName: true, lastName: true, phone: true },
  });
  if (!student) return;

  const made = await createBooking({
    studentId,
    testId,
    place: "CENTRE",
    // The desk is taking them now, not booking a seat for later.
    slotStart: null,
    fullName: student.fullName ?? [student.firstName, student.lastName].filter(Boolean).join(" "),
    phone: student.phone ?? "+998000000000",
  });
  if (!made.ok) return;
  await paidInCash(made.booking.id);
  await record({
    userId: staff.id,
    action: "booking.cash",
    entity: "Booking",
    entityId: made.booking.id,
    after: { code: made.booking.code, atDesk: true },
  });
}
