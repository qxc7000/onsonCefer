import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { currentStudentId } from "@/lib/auth/web-session";
import { currentRole } from "@/lib/teach/roles";
import { forReview } from "@/lib/teach/review";

export const metadata: Metadata = {
  title: "Review tests — CeferMock",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

/** The mocks waiting on a teacher. Drafts included — that is the point. */
export default async function ReviewList() {
  const studentId = await currentStudentId();
  if (!studentId) redirect("/login?next=%2Fteach%2Freview");
  if (!(await currentRole())) redirect("/");

  const papers = await forReview(studentId);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:py-14">
        <Link href="/teach" className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          ← Teacher area
        </Link>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950">
          Review tests
        </h1>
        <p className="mt-2 text-[15px] text-zinc-600">
          Read each one the way a student meets it, and say at the end of every part whether it is
          good or needs changes. Nothing you do here counts as an attempt.
        </p>

        {papers.length === 0 ? (
          <div className={cx(card, "mt-8 px-6 py-10 text-center")}>
            <p className="text-[15px] font-medium text-zinc-900">Nothing to review</p>
            <p className="mt-1 text-sm text-zinc-500">The centre will put a test here when one is ready.</p>
          </div>
        ) : (
          <ul className={cx(card, "mt-8 divide-y divide-zinc-950/[0.06] overflow-hidden")}>
            {papers.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-zinc-950">{p.title}</p>
                  <p className="text-[13px] text-zinc-500">
                    {p.skill} · {p.done} of {p.parts} parts reviewed
                    {p.needsChanges > 0 ? ` · ${p.needsChanges} need changes` : ""}
                    {p.published ? "" : " · draft"}
                  </p>
                </div>
                <Link
                  href={`/teach/review/${p.id}`}
                  className={buttonClass(p.done < p.parts ? "primary" : "outline", "sm")}
                >
                  {p.done === 0 ? "Start" : p.done < p.parts ? "Continue" : "Read again"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
