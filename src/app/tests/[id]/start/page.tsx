import { notFound, redirect } from "next/navigation";
import { BeforeYouStart } from "@/components/exam/BeforeYouStart";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalogItem } from "@/lib/booking/catalog";
import { stateOfTest } from "@/lib/booking/mine";
import { hasFreeSample } from "@/lib/booking/sample";
import { getSettings } from "@/lib/booking/settings";
import type { TestKind } from "@/lib/i18n/dict";
import { start } from "./actions";

export const dynamic = "force-dynamic";

/**
 * The screen before an online test begins.
 *
 * Only reachable with a confirmed online booking that has not been sat.
 * Everything else is sent back to the test page, which explains what the
 * student is waiting for.
 */
export default async function StartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const settings = await getSettings();
  const item = await catalogItem(settings, id);
  if (!item) notFound();

  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/tests/${id}/start`)}`);

  const state = await stateOfTest(studentId, id);
  if (state.kind === "in_progress") redirect(`/tests/${id}/sit`);
  if (state.kind !== "booked_online") redirect(`/tests/${id}`);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10 sm:py-14">
        <BeforeYouStart
          test={{
            id: item.id,
            kind: item.kind.toLowerCase() as TestKind,
            title: item.title,
            minutes: item.minutes,
          }}
          start={start.bind(null, id)}
          sample={await hasFreeSample()}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
