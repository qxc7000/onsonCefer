import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { afterFailure } from "./outbox-rules";

/**
 * The queue every message to a student goes through.
 *
 * `say()` writes a row — in the same transaction as the change it
 * announces, when the caller has one — and the bot process sends it. A
 * message is never lost to a bad second on the network, and `dedupeKey`
 * means pressing Confirm twice cannot send two.
 *
 * The conversation's own replies do not come through here: a student
 * waiting on a button press needs an answer now, not in fifteen seconds.
 */

export type Queued = {
  studentId: string;
  chatId: string;
  /** Which message to build when it is sent. */
  kind: string;
  payload: Prisma.InputJsonValue;
  /** One per thing that happened: "confirm:<bookingId>". */
  dedupeKey: string;
};

/**
 * Queue a message. Writing the same key twice changes nothing.
 *
 * Pass `tx` to put the row in the same transaction as the change: either
 * both land or neither does, so there is no "confirmed but never told"
 * and no "told but not confirmed".
 */
export async function say(message: Queued, tx?: Prisma.TransactionClient): Promise<void> {
  const db = tx ?? prisma;
  await db.outbox.createMany({ data: [message], skipDuplicates: true });
}

/** Rows that are due, oldest first. */
export async function due(now = new Date(), limit = 20) {
  return prisma.outbox.findMany({
    where: { status: "PENDING", nextTryAt: { lte: now } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
}

/** Mark one sent. */
export async function markSent(id: string, now = new Date()): Promise<void> {
  await prisma.outbox.update({
    where: { id },
    data: { status: "SENT", sentAt: now, lastError: null },
  });
}

/**
 * Mark one failed, and decide whether it is worth another go.
 *
 * Returns true when the student has blocked the bot, so the caller can
 * tell the owner once rather than silently giving up.
 */
export async function markFailed(
  id: string,
  attempts: number,
  error: unknown,
  now = new Date(),
): Promise<{ blocked: boolean }> {
  const decision = afterFailure(attempts + 1, error, now);
  await prisma.outbox.update({
    where: { id },
    data: {
      status: decision.status,
      attempts: attempts + 1,
      lastError: (error instanceof Error ? error.message : String(error)).slice(0, 300),
      ...(decision.nextTryAt ? { nextTryAt: decision.nextTryAt } : {}),
    },
  });
  return { blocked: decision.status === "BLOCKED" };
}

/** Put a row back in the queue, for the admin's Resend button. */
export async function retry(id: string, now = new Date()): Promise<void> {
  await prisma.outbox.update({
    where: { id },
    data: { status: "PENDING", nextTryAt: now, attempts: 0, lastError: null },
  });
}

/** What the admin screens show beside a booking or a sitting. */
export async function deliveryOf(dedupeKeys: string[]) {
  if (dedupeKeys.length === 0) return new Map<string, { status: string; lastError: string | null; id: string }>();
  const rows = await prisma.outbox.findMany({
    where: { dedupeKey: { in: dedupeKeys } },
    select: { id: true, dedupeKey: true, status: true, lastError: true },
  });
  return new Map(rows.map((r) => [r.dedupeKey, { id: r.id, status: r.status, lastError: r.lastError }]));
}
