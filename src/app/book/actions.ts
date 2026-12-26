"use server";
// The website's half of booking. The bot's half calls the same functions in
// lib/booking, so the two cannot drift into different rules.

import { revalidatePath } from "next/cache";
import { currentStudentId } from "@/lib/auth/web-session";
import { record } from "@/lib/admin/audit";
import { bookingByCode, createBooking, move } from "@/lib/booking/store";
import { takeScreenshot, type IntakeRefusal } from "@/lib/booking/intake";
import { notifyAdmin, tellStudent } from "@/lib/telegram/notify";
import type { Place } from "@/lib/booking/rules";

export type BookingInput = {
  testId: string;
  place: "centre" | "online";
  slotId: string | null;
  fullName: string;
  phone: string;
};

/**
 * Make a booking, or bring back the one they already had open.
 *
 * Everything is checked here, not on the screen: a server action is one
 * POST away from anybody signed in, so the test, the place, the seat, the
 * name and the phone are all re-decided on this side.
 */
export async function create(
  input: BookingInput,
): Promise<{ code: string } | { error: "slot_full" | "invalid" }> {
  const studentId = await currentStudentId();
  if (!studentId) return { error: "invalid" };

  const result = await createBooking({
    studentId,
    testId: input.testId,
    place: (input.place === "centre" ? "CENTRE" : "ONLINE") as Place,
    // The screen identifies a time by its ISO instant, which is also what
    // the seat is held against.
    slotStart: input.slotId,
    fullName: input.fullName,
    phone: input.phone,
  });

  if (!result.ok) {
    return { error: result.error === "slot_full" ? "slot_full" : "invalid" };
  }
  revalidatePath("/profile");
  return { code: result.booking.code };
}

/**
 * The payment screenshot.
 *
 * The tick box is not a formality: `noRefundAt` is the record that they
 * were told, and without it the booking does not move. Stored privately,
 * never through /api/media, and never forwarded to the admin chat — the
 * notification says a payment arrived and links to the panel.
 */
export async function sendScreenshot(
  form: FormData,
): Promise<{ ok: true } | { error: IntakeRefusal | "not_logged_in" | "no_file" | "no_refund_required" }> {
  const studentId = await currentStudentId();
  if (!studentId) return { error: "not_logged_in" };

  const code = String(form.get("code") ?? "");
  const file = form.get("file");
  if (String(form.get("noRefund")) !== "yes") return { error: "no_refund_required" };
  if (!(file instanceof File) || file.size === 0) return { error: "no_file" };

  const booking = await bookingByCode(code, studentId);
  if (!booking) return { error: "no_booking" };

  // One intake for the site and the bot: the bytes decide the type, the
  // hold is checked, the replaced file is deleted, and every refusal is
  // a named reason the screen turns into a sentence.
  const result = await takeScreenshot(
    booking.id,
    { bytes: new Uint8Array(await file.arrayBuffer()), declaredType: file.type },
    "WEB",
  );
  if (!result.ok) {
    if (result.reason === "late") {
      // Their money is real. The picture is kept and the owner decides.
      await notifyAdmin(booking);
      revalidatePath("/profile");
    }
    return { error: result.reason };
  }

  await tellStudent(booking.student.telegramId, "gotScreenshot", booking, undefined, {
    key: `got:${booking.id}:${result.code}`,
  });
  await notifyAdmin(booking);

  revalidatePath("/profile");
  return { ok: true };
}

/** Where a booking stands. Polled on the payment step, so a screenshot sent
 *  in the bot moves this page on too. Their own bookings only. */
export type BookingStatusReport = {
  state: "awaiting" | "checking" | "confirmed" | "rejected" | "expired" | "cancelled" | "unknown";
  /** The owner's words, when it was refused. */
  reason?: string;
  /** Where to go next once it is confirmed. */
  href?: string;
};

/**
 * Where a booking stands, for every page that waits on one.
 *
 * It used to answer with four states and map EXPIRED and CANCELLED to
 * "awaiting" — so the payment step went on saying "waiting for payment"
 * about a booking that had ended two hours before, and an upload then
 * failed with a raw `wrong_state`. A refusal reached the student in
 * Telegram but never on the screen they were looking at.
 */
export async function status(code: string): Promise<BookingStatusReport> {
  const studentId = await currentStudentId();
  if (!studentId) return { state: "unknown" };
  const booking = await bookingByCode(code, studentId);
  if (!booking) return { state: "unknown" };

  switch (booking.status) {
    case "CHECKING":
      return { state: "checking" };
    case "CONFIRMED":
      return { state: "confirmed", href: `/tests/${booking.paperId ?? "full"}` };
    case "REJECTED":
      return { state: "rejected", reason: booking.reason ?? "" };
    case "EXPIRED":
      return { state: "expired" };
    case "CANCELLED":
      return { state: "cancelled" };
    default:
      return { state: "awaiting" };
  }
}

/**
 * Call off a booking that has not been paid for (Z3).
 *
 * The bot has had this since it was written; the site had no cancel at
 * all, so a student who changed their mind left a seat held for two
 * hours. After the screenshot it is the owner's decision, which is the
 * rule in `MOVES`, not a check here.
 */
export async function cancelBooking(code: string): Promise<{ ok: true } | { error: string }> {
  const studentId = await currentStudentId();
  if (!studentId) return { error: "not_logged_in" };
  const booking = await bookingByCode(code, studentId);
  if (!booking) return { error: "no_booking" };

  const moved = await move(booking.id, "CANCELLED", "student", { cancelledAt: new Date() });
  if (!moved) return { error: "cant_cancel" };

  await record({
    userId: null,
    action: "booking.cancel",
    entity: "Booking",
    entityId: booking.id,
    after: { code: booking.code, by: "student", via: "web" },
  });
  revalidatePath("/profile");
  return { ok: true };
}
