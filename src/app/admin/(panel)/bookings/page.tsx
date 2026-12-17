import { BookingsView, type BookingRow, type DeskOptions } from "@/components/admin/BookingsView";
import { catalog } from "@/lib/booking/catalog";
import { getSettings } from "@/lib/booking/settings";
import { prisma } from "@/lib/db/client";
import { money } from "@/lib/i18n/dict";
import { longWhen, shortWhen } from "@/lib/i18n/dates";
import { confirm, paidAtDesk, paidInCash, reject } from "./actions";

export const dynamic = "force-dynamic";

const STATUS = {
  CHECKING: "checking",
  AWAITING_PAYMENT: "awaiting",
  CONFIRMED: "confirmed",
  REJECTED: "rejected",
} as const;

/**
 * Payments, newest first, with the ones waiting on the owner at the top.
 *
 * The screenshot is a link to a route that checks who is asking; it is
 * never a public file and never goes to the Telegram chat.
 */
export default async function BookingsPage() {
  const settings = await getSettings();
  const rows = await prisma.booking.findMany({
    where: { status: { in: ["CHECKING", "AWAITING_PAYMENT", "CONFIRMED", "REJECTED"] } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      paper: { select: { title: true } },
      student: { select: { id: true, firstName: true, lastName: true, username: true, phone: true, fullName: true } },
      decidedBy: { select: { name: true } },
    },
  });

  const items = await catalog(settings);
  const view: BookingRow[] = rows.map((b) => ({
    id: b.id,
    code: b.code,
    student: {
      id: b.student.id,
      name: b.fullName || b.student.fullName || [b.student.firstName, b.student.lastName].filter(Boolean).join(" "),
      username: b.student.username,
      phone: b.phone,
    },
    test: b.paper?.title ?? items.find((i) => i.id === "full")?.title ?? "Full mock",
    place: b.place === "CENTRE" ? "centre" : "online",
    slot: b.slotStart ? longWhen(b.slotStart.toISOString(), "en") : null,
    price: `${money(b.price)} so'm`,
    sentAt: b.sentAt ? shortWhen(b.sentAt.toISOString(), "en") : null,
    via: b.cash ? "cash" : b.screenshotVia ? b.screenshotVia.toLowerCase() : null,
    screenshotUrl: b.screenshotPath ? `/api/admin/screenshot/${b.id}` : null,
    status: STATUS[b.status as keyof typeof STATUS],
    reason: b.reason ?? undefined,
    decided: b.decidedAt ? `${b.decidedBy?.name ?? "—"} · ${shortWhen(b.decidedAt.toISOString(), "en")}` : undefined,
  }));

  // For "paid at the desk": somebody standing in front of the owner.
  const students = await prisma.student.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, firstName: true, lastName: true, username: true, fullName: true },
  });
  const desk: DeskOptions = {
    students: students.map((s) => ({
      id: s.id,
      name: s.fullName ?? [s.firstName, s.lastName].filter(Boolean).join(" "),
      username: s.username,
    })),
    tests: items.map((i) => ({ id: i.id, title: i.title, price: `${money(i.price)} so'm` })),
  };

  return <BookingsView rows={view} actions={{ confirm, reject, paidInCash, paidAtDesk }} desk={desk} />;
}
