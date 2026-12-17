"use server";

import { redirect } from "next/navigation";
import { record } from "@/lib/admin/audit";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalogItem } from "@/lib/booking/catalog";
import { attemptsAllowed } from "@/lib/booking/rules";
import { getSettings } from "@/lib/booking/settings";
import { prisma } from "@/lib/db/client";
import { SKILL_TO_DB } from "@/lib/db/map";
import type { SkillId } from "@/lib/exam/spec";

/**
 * Start an online test.
 *
 * This is the moment the booking is used, and the only one. Opening the
 * page before it, reloading it, or coming back to it later costs nothing
 * — which is the whole reason the Start screen exists rather than the
 * test beginning when the page loads.
 *
 * The attempt is created with the allowance checked in the same
 * transaction that creates it, so two taps on Start cannot spend two
 * attempts.
 */
export async function start(testId: string): Promise<void> {
  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/tests/${testId}/start`)}`);

  const settings = await getSettings();
  const item = await catalogItem(settings, testId);
  if (!item) redirect("/tests");

  const sections: SkillId[] =
    item.kind === "FULL"
      ? ["listening", "reading", "writing", "speaking"]
      : [item.kind.toLowerCase() as SkillId];

  await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: {
        studentId,
        status: "CONFIRMED",
        place: "ONLINE",
        kind: item.kind,
        paperId: item.kind === "FULL" ? null : item.id,
      },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { sittings: true } } },
    });
    if (!booking) throw new Error("not_booked");
    if (booking._count.sittings >= attemptsAllowed(booking.extraTries)) {
      throw new Error("no_attempts_left");
    }

    // The paper in use on the day, exactly as the centre does it.
    const inUse = await tx.paper.findMany({
      where: { exam: "MULTILEVEL", inUse: true, published: true },
      select: { id: true, skill: true },
    });

    await tx.sitting.create({
      data: {
        studentId,
        bookingId: booking.id,
        kind: item.kind === "FULL" ? "FULL" : "SINGLE",
        sections: {
          create: sections.map((skill) => ({
            skill: SKILL_TO_DB[skill],
            paperId:
              item.kind === "FULL"
                ? (inUse.find((p) => p.skill === SKILL_TO_DB[skill])?.id ?? null)
                : item.id,
            state: "IN_PROGRESS" as const,
          })),
        },
      },
    });

    await record(
      {
        userId: null,
        action: "sitting.start",
        entity: "Booking",
        entityId: booking.id,
        after: { code: booking.code, online: true },
      },
      tx,
    );
  });

  redirect(`/tests/${testId}/sit`);
}
