import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewRun, type Verdict } from "@/components/teach/ReviewRun";
import { Badge, PageHeader } from "@/components/admin/ui";
import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { mockNameOf } from "@/lib/exam/mock-name";
import { paperForReview } from "@/lib/teach/review";
import { currentRole } from "@/lib/teach/roles";
import { saveReview } from "../actions";

export const dynamic = "force-dynamic";

/**
 * One paper, read part by part, inside the panel.
 *
 * The paper itself keeps the exam's own look — that is the point of
 * reviewing it, to meet it the way a candidate will — the same way the
 * admin's "as candidate" preview does. Everything around it is the work
 * look, so a teacher never crosses from one design into another.
 */
export default async function ReviewPaper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const staff = await currentStaff();
  let studentId: string | null = null;
  if (!staff) {
    studentId = await currentStudentId();
    if (!studentId) redirect(`/login?next=${encodeURIComponent(`/teach/review/${id}`)}`);
    if (!(await currentRole())) redirect("/");
  }

  const found = await paperForReview(id);
  if (!found) notFound();

  // What this teacher said last time, so they come back to their own
  // words rather than a blank box.
  const mine = studentId
    ? await prisma.review.findMany({
        where: { paperId: id, studentId },
        select: { part: true, good: true, comment: true },
      })
    : [];
  const already: Record<number, Verdict> = {};
  for (const r of mine) already[r.part] = { good: r.good, comment: r.comment };

  const row = await prisma.paper.findUnique({
    where: { id },
    select: { title: true, mockName: true, published: true },
  });

  return (
    <>
      <PageHeader title={row ? mockNameOf(row) : found.paper.title} description={found.paper.title}>
        <Badge tone={row?.published ? "done" : "muted"}>{row?.published ? "Live" : "Draft"}</Badge>
        <Link href="/teach/review" className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          ← Review list
        </Link>
      </PageHeader>

      <ReviewRun
        paper={found.paper}
        scripts={found.scripts}
        already={already}
        save={saveReview.bind(null, id)}
        mayJudge={studentId !== null}
      />
    </>
  );
}
