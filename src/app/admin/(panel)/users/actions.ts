"use server";

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db/client";
import { tellStudent } from "@/lib/telegram/notify";
import { failed, ok, type ActionResult } from "@/lib/admin/result";

/**
 * Give somebody one more go at a test they have already used.
 *
 * Deliberately only here, and deliberately not mentioned anywhere a
 * student can see: it exists for the cases the rules get wrong — a
 * machine that died mid-exam, a section that would not record — and a
 * button students know about is a button students ask for.
 */
export async function giveRetry(bookingId: string): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const exists = await prisma.booking.findUnique({ where: { id: bookingId }, select: { id: true } });
  if (!exists) return failed("That booking is no longer here.");
  const booking = await prisma.booking.update({
    where: { id: bookingId },
    data: { extraTries: { increment: 1 } },
    include: { student: true, paper: { select: { title: true } } },
  });

  await record({
    userId: staff.id,
    action: "booking.retry",
    entity: "Booking",
    entityId: bookingId,
    after: { code: booking.code, extraTries: booking.extraTries },
  });
  await tellStudent(booking.student.telegramId, "retryGiven", booking);
  revalidatePath(`/admin/users/${booking.studentId}`);
  return ok();
}
