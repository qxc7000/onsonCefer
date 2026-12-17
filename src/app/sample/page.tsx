import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleRun } from "@/components/online/SampleRun";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { freeSample } from "@/lib/booking/sample";

export const metadata: Metadata = {
  title: "Free sample — CeferMock",
  description: "A short free sample of the Multilevel mock exam. No payment, no booking, no account.",
};

export const dynamic = "force-dynamic";

/**
 * The free sample. Open to anyone, logged in or not.
 *
 * Nothing is stored: no attempt is created, no booking is touched, and
 * nothing reaches a result or a marking queue. It exists to show somebody
 * what they would be buying.
 */
export default async function SamplePage() {
  const paper = await freeSample();
  if (!paper) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10 sm:py-14">
        <SampleRun paper={paper} />
      </main>
      <SiteFooter />
    </div>
  );
}
