"use server";
// The website's half of booking. The bot's half calls the same functions in
// lib/booking, so the two cannot drift into different rules.

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { currentStudentId } from "@/lib/auth/web-session";
import { bookingByCode, createBooking, move } from "@/lib/booking/store";
import {
  MAX_BYTES,
  isAllowedType,
  removeScreenshot,
  saveScreenshot,
} from "@/lib/booking/screenshots";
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
export async function sendScreenshot(form: FormData): Promise<{ ok: true } | { error: string }> {
  const studentId = await currentStudentId();
  if (!studentId) return { error: "not_logged_in" };

  const code = String(form.get("code") ?? "");
  const file = form.get("file");
  if (String(form.get("noRefund")) !== "yes") return { error: "no_refund_required" };
  if (!(file instanceof File) || file.size === 0) return { error: "no_file" };
  if (file.size > MAX_BYTES) return { error: "too_big" };
  if (!isAllowedType(file.type)) return { error: "not_an_image" };

  const booking = await bookingByCode(code, studentId);
  if (!booking) return { error: "no_such_booking" };

  const saved = await saveScreenshot(new Uint8Array(await file.arrayBuffer()), file.type);
  const previous = booking.screenshotPath;

  const moved = await move(booking.id, "CHECKING", "student", {
    screenshotPath: saved.name,
    screenshotVia: "WEB",
    sentAt: new Date(),
    noRefundAt: booking.noRefundAt ?? new Date(),
  });
  if (!moved) {
    await removeScreenshot(saved.name);
    return { error: "wrong_state" };
  }
  // Only once the new one is safely in place.
  if (previous) await removeScreenshot(previous);

  await record({
    userId: null,
    action: "booking.screenshot",
    entity: "Booking",
    entityId: booking.id,
    after: { code: booking.code, via: "WEB" },
  });

  await tellStudent(booking.student.telegramId, "gotScreenshot", booking);
  await notifyAdmin(booking);

  revalidatePath("/profile");
  return { ok: true };
}

/** Where a booking stands. Polled on the payment step, so a screenshot sent
 *  in the bot moves this page on too. Their own bookings only. */
export async function status(
  code: string,
): Promise<"awaiting" | "checking" | "confirmed" | "rejected"> {
  const studentId = await currentStudentId();
  if (!studentId) return "awaiting";
  const booking = await bookingByCode(code, studentId);
  if (!booking) return "awaiting";
  switch (booking.status) {
    case "CHECKING":
      return "checking";
    case "CONFIRMED":
      return "confirmed";
    case "REJECTED":
      return "rejected";
    default:
      return "awaiting";
  }
}
