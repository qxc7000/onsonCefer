import { notFound } from "next/navigation";
import { SampleRun } from "@/components/online/SampleRun";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { sampleById } from "@/lib/booking/sample";

export const dynamic = "force-dynamic";

/** One sample section. Nothing is stored; no attempt is created. */
export default async function OneSample({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paper = await sampleById(id);
  if (!paper) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <SampleRun paper={paper} />
      </main>
      <SiteFooter />
    </div>
  );
}
