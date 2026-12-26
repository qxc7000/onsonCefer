import { record } from "@/lib/admin/audit";
import { prisma } from "@/lib/db/client";
import { MAX_BYTES, isAllowedType, removeScreenshot, saveScreenshot, sniffImageType } from "./screenshots";
import { acceptsScreenshot, holdsSeat, type Status } from "./rules";
import { move } from "./store";

/**
 * The one way a payment screenshot gets in, from the site or the bot.
 *
 * There were two, and they disagreed about nearly everything: the site
 * trusted the browser's word for the file type, offered HEIC in the
 * picker and then refused it on the server, showed the student raw codes
 * like `not_an_image`, and never deleted the file it replaced; the bot
 * read the bytes but threw on anything over 10 MB, which reached the
 * owner as "failed to handle a message" and the student as silence.
 *
 * Every refusal here is a named reason the caller turns into a sentence
 * in the student's own language. Nothing throws.
 */

export type IntakeRefusal =
  | "no_booking"
  | "not_an_image"
  | "too_big"
  | "already_checking"
  | "already_confirmed"
  | "closed"
  /** Paid after the booking ran out. Kept, and the owner decides. */
  | "late";

export type IntakeResult =
  | { ok: true; code: string; bookingId: string }
  | { ok: false; reason: IntakeRefusal; code?: string };

export type Incoming = { bytes: Uint8Array; declaredType?: string };

/**
 * What a photo with no booking in hand belongs to.
 *
 * Returns every booking that could take it, newest first. One is the
 * usual answer; two or more means the student is asked which, rather
 * than the newest being picked silently.
 */
export async function bookingsAwaitingScreenshot(studentId: string, now = new Date()) {
  const rows = await prisma.booking.findMany({
    where: { studentId, status: { in: ["AWAITING_PAYMENT", "REJECTED"] } },
    orderBy: { createdAt: "desc" },
    include: { paper: { select: { title: true, mockName: true } } },
    take: 10,
  });
  return rows.filter((b) =>
    holdsSeat(
      { status: b.status as Status, heldFrom: b.heldFrom, decidedAt: b.decidedAt, slotStart: b.slotStart },
      now,
    ) || b.place === "ONLINE",
  );
}

/** Why there is nothing to attach a photo to, in a word the caller can translate. */
export async function whyNoBooking(studentId: string): Promise<{ reason: IntakeRefusal; code?: string }> {
  const recent = await prisma.booking.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    select: { code: true, status: true },
    take: 10,
  });
  const checking = recent.find((b) => b.status === "CHECKING");
  if (checking) return { reason: "already_checking", code: checking.code };
  const confirmed = recent.find((b) => b.status === "CONFIRMED");
  if (confirmed) return { reason: "already_confirmed", code: confirmed.code };
  const closed = recent.find((b) => b.status === "EXPIRED" || b.status === "CANCELLED");
  if (closed) return { reason: "closed", code: closed.code };
  return { reason: "no_booking" };
}

/**
 * Store a screenshot against a booking and move it to CHECKING.
 *
 * `via` is how it arrived, which the admin shows beside the picture.
 */
export async function takeScreenshot(
  bookingId: string,
  file: Incoming,
  via: "WEB" | "BOT",
  now = new Date(),
): Promise<IntakeResult> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      code: true,
      status: true,
      place: true,
      slotStart: true,
      heldFrom: true,
      decidedAt: true,
      screenshotPath: true,
      noRefundAt: true,
    },
  });
  if (!booking) return { ok: false, reason: "no_booking" };

  if (!acceptsScreenshot(booking.status as Status)) {
    const reason: IntakeRefusal =
      booking.status === "CHECKING" ? "already_checking"
      : booking.status === "CONFIRMED" ? "already_confirmed"
      : "closed";
    return { ok: false, reason, code: booking.code };
  }

  // The bytes decide, not the browser and not Telegram's header.
  const type = sniffImageType(file.bytes) ?? (file.declaredType ?? "");
  if (!isAllowedType(type)) return { ok: false, reason: "not_an_image", code: booking.code };
  if (file.bytes.byteLength > MAX_BYTES) return { ok: false, reason: "too_big", code: booking.code };

  /*
   * Paid too late.
   *
   * Between the two-hour mark and the next run of the five-minute job a
   * booking is still AWAITING_PAYMENT, so a screenshot used to move it
   * to CHECKING — taking back a seat that may already have been given
   * away. The money is real, so the picture is kept and the owner
   * decides; what does not happen is a seat appearing out of nowhere.
   */
  const stillHolding = holdsSeat(
    {
      status: booking.status as Status,
      heldFrom: booking.heldFrom,
      decidedAt: booking.decidedAt,
      slotStart: booking.slotStart,
    },
    now,
  );

  const saved = await saveScreenshot(file.bytes, type);
  const previous = booking.screenshotPath;

  if (!stillHolding) {
    await prisma.booking.update({
      where: { id: booking.id },
      data: { screenshotPath: saved.name, screenshotVia: via, sentAt: now },
    });
    if (previous) await removeScreenshot(previous);
    await record({
      userId: null,
      action: "booking.screenshot.late",
      entity: "Booking",
      entityId: booking.id,
      after: { code: booking.code, via },
    });
    return { ok: false, reason: "late", code: booking.code };
  }

  const moved = await move(booking.id, "CHECKING", "student", {
    screenshotPath: saved.name,
    screenshotVia: via,
    sentAt: now,
    // Sending the screenshot is the agreement, in the bot and on the site.
    noRefundAt: booking.noRefundAt ?? now,
  });
  if (!moved) return { ok: false, reason: "closed", code: booking.code };

  // Only once the new one is safely in place.
  if (previous) await removeScreenshot(previous);

  await record({
    userId: null,
    action: "booking.screenshot",
    entity: "Booking",
    entityId: booking.id,
    after: { code: booking.code, via },
  });

  return { ok: true, code: booking.code, bookingId: booking.id };
}
