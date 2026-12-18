import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { SampleChooser } from "@/components/online/SampleChooser";
import { sampleList } from "@/lib/booking/sample";

export const metadata: Metadata = {
  title: "Free sample — CeferMock",
  description: "A short free sample of each part of the Multilevel mock exam. No payment, no booking, no account.",
};

export const dynamic = "force-dynamic";

/** The four short samples, one per section. Open to anyone. */
export default async function SamplePage() {
  const items = await sampleList();
  if (items.length === 0) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:py-14">
        <SampleChooser items={items} />
      </main>
      <SiteFooter />
    </div>
  );
}
