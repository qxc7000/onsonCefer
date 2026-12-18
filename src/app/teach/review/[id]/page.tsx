import { notFound, redirect } from "next/navigation";
import { ReviewRun, type Verdict } from "@/components/teach/ReviewRun";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { paperForReview } from "@/lib/teach/review";
import { currentRole } from "@/lib/teach/roles";
import { saveReview } from "../actions";

export const dynamic = "force-dynamic";

export default async function ReviewPaper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/teach/review/${id}`)}`);
  if (!(await currentRole())) redirect("/");

  const found = await paperForReview(id);
  if (!found) notFound();

  // What this teacher said last time, so they come back to their own
  // words rather than a blank box.
  const mine = await prisma.review.findMany({
    where: { paperId: id, studentId },
    select: { part: true, good: true, comment: true },
  });
  const already: Record<number, Verdict> = {};
  for (const r of mine) already[r.part] = { good: r.good, comment: r.comment };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10 sm:py-14">
        <ReviewRun
          paper={found.paper}
          scripts={found.scripts}
          already={already}
          save={saveReview.bind(null, id)}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
