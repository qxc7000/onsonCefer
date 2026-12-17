import type { MyTestRow } from "@/components/online/MyTests";
import type { TestStatus } from "@/components/online/TestList";
import { prisma } from "@/lib/db/client";
import { shortWhen } from "@/lib/i18n/dates";
import { getLang } from "@/lib/i18n/server";
import type { TestKind } from "@/lib/i18n/dict";
import { catalog } from "./catalog";
import { getSettings } from "./settings";

/**
 * A student's own bookings, as the profile list wants them.
 *
 * The state shown is the booking's, carried forward into the attempt once
 * there is one: a confirmed booking that has been sat is "being marked",
 * not "booked". Each row carries the one place its button should go, so
 * the screen never has to work that out.
 */

function stateOf(
  status: string,
  sitting: { sections: { state: string }[] } | null,
): TestStatus {
  switch (status) {
    case "AWAITING_PAYMENT":
      return "awaiting";
    case "CHECKING":
      return "checking";
    case "REJECTED":
      return "rejected";
    case "CONFIRMED":
      break;
    default:
      return "none";
  }
  if (!sitting) return "booked";
  if (sitting.sections.every((s) => s.state === "DONE")) return "done";
  if (sitting.sections.some((s) => s.state === "IN_PROGRESS")) return "in_progress";
  return "marking";
}

export async function myBookings(studentId: string): Promise<MyTestRow[]> {
  const lang = await getLang();
  const settings = await getSettings();
  const items = await catalog(settings);

  const rows = await prisma.booking.findMany({
    where: { studentId, status: { notIn: ["EXPIRED", "CANCELLED"] } },
    orderBy: { createdAt: "desc" },
    include: {
      paper: { select: { id: true, title: true } },
      sittings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, sections: { select: { state: true } } },
      },
    },
  });

  return rows.map((b) => {
    const testId = b.paperId ?? "full";
    const item = items.find((i) => i.id === testId);
    const status = stateOf(b.status, b.sittings[0] ?? null);
    return {
      id: b.id,
      kind: b.kind.toLowerCase() as TestKind,
      title: b.paper?.title ?? item?.title ?? "Full mock",
      count: item?.count ?? 0,
      unit: item?.unit ?? "parts",
      minutes: item?.minutes ?? 0,
      price: b.price,
      status,
      when: shortWhen(b.createdAt.toISOString(), lang),
      // One next step per row. Payment goes back into the booking flow on
      // the booking it belongs to; everything else goes to the test.
      href:
        status === "awaiting" || status === "rejected"
          ? `/book?code=${b.code}`
          : `/tests/${testId}`,
      resultHref: `/tests/${testId}`,
    };
  });
}
