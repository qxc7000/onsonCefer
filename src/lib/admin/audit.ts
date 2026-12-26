import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";

/**
 * The audit trail. Append-only by construction: this module writes rows and
 * offers no way to change or remove one, because a history that can be edited
 * is not a history. A band disputed six months after the sitting needs to
 * show what the mark was, who gave it, and what it was before anyone touched
 * it.
 *
 * It exists from the first result rather than being added later, since
 * results entered before the trail existed would have no history at all.
 */

/** What was done. A stable verb, so the log can be grepped years later. */
export type AuditAction =
  | "user.create"
  | "user.deactivate"
  | "user.password-reset"
  | "user.sign-in"
  | "mark.submit"
  | "mark.reopen"
  | "page.upload"
  | "page.remove"
  | "pages.reorder"
  | "pages.send"
  | "result.send"
  | "result.resend"
  | "paper.in-use"
  | "paper.archive"
  | "paper.unarchive"
  | "paper.unpublish"
  | "student.sign-in"
  /** The same, on the public website rather than a centre PC. The two
      sessions are separate, so the two are recorded separately. */
  | "student.web-sign-in"
  /** The phone scanned the code. Distinct from student.sign-in, which is
      the centre PC taking the session a moment later. */
  | "student.confirm"
  | "sitting.start"
  /* ---- booking and payment ---- */
  | "booking.create"
  | "booking.screenshot"
  /** A screenshot that arrived after the booking had run out. Kept; the
      owner decides whether the seat can still be given. */
  | "booking.screenshot.late"
  /** The student called it off, before the screenshot. */
  | "booking.cancel"
  | "booking.confirm"
  | "booking.reject"
  | "booking.cash"
  | "booking.expire"
  | "booking.cancel"
  | "booking.retry"
  | "settings.save"
  /** The owner ticking off the two BotFather pictures on the checklist. */
  | "settings.bot-pictures"
  | "teacher.set"
  | "teacher.remove";

export type AuditEntry = {
  /** Null where the system acted rather than a person — seeding, say. */
  userId: string | null;
  action: AuditAction;
  /** The kind of thing acted on: "User", "SittingSection". */
  entity: string;
  entityId: string;
  /** Null where there was no before (a creation) or no after (a deletion). */
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
};

/**
 * Writes one row. Takes an optional transaction client so a mark and its log
 * entry commit together — a mark stored without its log entry is exactly the
 * hole the trail exists to prevent.
 */
export async function record(
  entry: AuditEntry,
  tx: Prisma.TransactionClient = prisma,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      before: entry.before ?? Prisma.DbNull,
      after: entry.after ?? Prisma.DbNull,
    },
  });
}

/** The history of one thing, newest first, with who did each change. */
export async function historyOf(entity: string, entityId: string) {
  return prisma.auditLog.findMany({
    where: { entity, entityId },
    orderBy: { at: "desc" },
    include: { user: { select: { name: true, login: true, role: true } } },
  });
}
