import type { Metadata } from "next";
import { SampleCta } from "@/components/online/SampleCta";
import { TestList, type OnlineTestItem } from "@/components/online/TestList";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalog } from "@/lib/booking/catalog";
import { statusByTest } from "@/lib/booking/mine";
import { hasFreeSample } from "@/lib/booking/sample";
import { getSettings } from "@/lib/booking/settings";
import type { TestKind } from "@/lib/i18n/dict";

export const metadata: Metadata = {
  title: "Tests — CeferMock",
  description: "Every Multilevel mock test you can book: Listening, Reading, Writing, Speaking, or the full mock.",
};

export const dynamic = "force-dynamic";

/** Public. Anybody can see what is on offer; only the questions are closed. */
export default async function TestsPage() {
  const studentId = await currentStudentId();
  const settings = await getSettings();
  const [items, mine, sample] = await Promise.all([
    catalog(settings),
    statusByTest(studentId),
    hasFreeSample(),
  ]);

  const tests: OnlineTestItem[] = items.map((item) => ({
    id: item.id,
    kind: item.kind.toLowerCase() as TestKind,
    title: item.title,
    count: item.count,
    unit: item.unit,
    minutes: item.minutes,
    price: item.price,
    status: mine.get(item.id) ?? "none",
  }));

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10 sm:py-14">
        <TestList tests={tests} />
        {sample ? <SampleCta className="mt-8" /> : null}
      </main>
      <SiteFooter />
    </div>
  );
}
