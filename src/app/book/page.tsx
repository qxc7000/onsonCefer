import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingFlow, type CatalogTest, type Slot } from "@/components/booking/BookingFlow";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalog } from "@/lib/booking/catalog";
import { openSlots } from "@/lib/booking/store";
import { getSettings, paymentsOpen } from "@/lib/booking/settings";
import { prisma } from "@/lib/db/client";
import type { TestKind } from "@/lib/i18n/dict";
import { getT } from "@/lib/i18n/server";
import { create, sendScreenshot, status } from "./actions";

export const metadata: Metadata = {
  title: "Book a test — CeferMock",
  description: "Book a Multilevel mock exam at our centre or online.",
};

export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string; code?: string }>;
}) {
  const { test: wantedTest, code } = await searchParams;
  const t = await getT();

  const studentId = await currentStudentId();
  if (!studentId) {
    // Keep the test they picked, so logging in drops them back on it.
    const next = wantedTest ? `/book?test=${encodeURIComponent(wantedTest)}` : "/book";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const settings = await getSettings();
  const [student, items, slots] = await Promise.all([
    prisma.student.findUnique({
      where: { id: studentId },
      select: { firstName: true, lastName: true, username: true, fullName: true, phone: true },
    }),
    catalog(settings),
    openSlots(settings),
  ]);
  if (!student) redirect("/login?next=%2Fbook");

  const tests: CatalogTest[] = items.map((item) => ({
    id: item.id,
    title: item.title,
    kind: item.kind.toLowerCase() as TestKind,
    minutes: item.minutes,
    price: item.price,
  }));

  // A time is identified by the instant it happens, which is also what the
  // seat is held against — no separate id to keep in step.
  const offered: Slot[] = slots.map((s) => ({
    id: s.start.toISOString(),
    start: s.start.toISOString(),
    seatsLeft: s.seatsLeft,
  }));

  // Picking an abandoned booking back up, rather than starting a second one.
  const open = code
    ? await prisma.booking.findFirst({
        where: { code, studentId, status: { in: ["AWAITING_PAYMENT", "REJECTED"] } },
        select: { code: true, paperId: true, kind: true, place: true, slotStart: true, fullName: true, phone: true },
      })
    : null;

  const botName = process.env.TELEGRAM_BOT_USERNAME ?? "";

  if (!paymentsOpen(settings)) {
    return (
      <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-20">
          <div className="w-full rounded-xl bg-white p-7 text-center shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{t.book.title}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-zinc-500">{t.book.paymentsSoon}</p>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      {/* 5xl, not 3xl: the flow is a main column beside a 300px summary,
          and inside 3xl that left the questions themselves 380px wide. */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <BookingFlow
          tests={tests}
          initialTestId={wantedTest}
          slots={offered}
          settings={{
            card: settings.card,
            cardHolder: settings.cardHolder,
            address: settings.address,
            botPayLink: `https://t.me/${botName}?start=pay_`,
          }}
          me={{
            name: student.fullName ?? [student.firstName, student.lastName].filter(Boolean).join(" "),
            username: student.username,
            phone: student.phone,
          }}
          resume={
            open
              ? {
                  code: open.code,
                  testId: open.paperId ?? "full",
                  place: open.place === "CENTRE" ? "centre" : "online",
                  slotId: open.slotStart?.toISOString() ?? null,
                  fullName: open.fullName,
                  phone: open.phone,
                }
              : undefined
          }
          actions={{ create, sendScreenshot, status }}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
