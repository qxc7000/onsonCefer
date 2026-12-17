import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TestPage } from "@/components/online/TestPage";
import type { OnlineTestItem } from "@/components/online/TestList";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalogItem } from "@/lib/booking/catalog";
import { stateOfTest } from "@/lib/booking/mine";
import { getSettings } from "@/lib/booking/settings";
import type { TestKind } from "@/lib/i18n/dict";

export const metadata: Metadata = { title: "Test — CeferMock" };
export const dynamic = "force-dynamic";

/**
 * One test, public.
 *
 * What is deliberately not here: the questions. This page sends a title, a
 * count and a price, and nothing else — a student who has not booked it
 * cannot read the paper out of the page source, because the paper was
 * never put in it. The blurred preview in the component is a drawing.
 */
export default async function OneTest({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const settings = await getSettings();
  const item = await catalogItem(settings, id);
  if (!item) notFound();

  const studentId = await currentStudentId();
  const state = await stateOfTest(studentId, id);

  const test: OnlineTestItem = {
    id: item.id,
    kind: item.kind.toLowerCase() as TestKind,
    title: item.title,
    count: item.count,
    unit: item.unit,
    minutes: item.minutes,
    price: item.price,
    status:
      state.kind === "guest" || state.kind === "none"
        ? "none"
        : state.kind === "booked_online" || state.kind === "booked_centre"
          ? "booked"
          : state.kind,
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:py-14">
        <TestPage test={test} state={state} />
      </main>
      <SiteFooter />
    </div>
  );
}
