import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardCheck } from "lucide-react";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/admin/ui";
import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { currentRole } from "@/lib/teach/roles";
import { forReview, type ReviewPaper } from "@/lib/teach/review";

export const metadata: Metadata = {
  title: "Review tests — CeferMock",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * The mocks waiting on a teacher, one card per mock.
 *
 * Grouped, because a flat list of eight papers called "Mock 1 — Reading",
 * "Free sample — Reading" and so on is a list nobody can see the shape
 * of. A mock is the thing being reviewed; its four sections are what you
 * work through.
 */
export default async function ReviewList() {
  // The owner reads the same list, to see what the teachers are looking
  // at. Null, because a verdict belongs to a teacher: a Review row is
  // keyed to a Student, which the owner's account is not.
  const staff = await currentStaff();
  let studentId: string | null = null;

  if (!staff) {
    studentId = await currentStudentId();
    if (!studentId) redirect("/login?next=%2Fteach%2Freview");
    if (!(await currentRole())) redirect("/");
  }

  const papers = await forReview(studentId);

  // Insertion order follows forReview's ordering, so the groups come out
  // in a stable order rather than whatever the database felt like.
  const mocks = new Map<string, ReviewPaper[]>();
  for (const paper of papers) {
    const list = mocks.get(paper.mockName);
    if (list) list.push(paper);
    else mocks.set(paper.mockName, [paper]);
  }

  return (
    <>
      <PageHeader
        title="Review tests"
        description="Read each one the way a student meets it, and say at the end of every part whether it is good or needs changes. Nothing here counts as an attempt."
      />

      {papers.length === 0 ? (
        <Card>
          <Empty icon={<ClipboardCheck />} title="Nothing to review">
            The centre puts a test here when one is ready to be read.
          </Empty>
        </Card>
      ) : (
        <div className="space-y-4">
          {[...mocks].map(([mock, sections]) => (
            <Card key={mock}>
              <div className="flex items-center gap-3 border-b border-zinc-950/[0.06] px-5 py-3.5">
                <h2 className="flex-1 text-sm font-semibold text-zinc-950">{mock}</h2>
                <span className="text-[13px] tabular-nums text-zinc-500">
                  {sections.length} {sections.length === 1 ? "section" : "sections"}
                </span>
              </div>
              <ul className="divide-y divide-zinc-950/[0.06]">
                {sections.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-950">{p.skill}</p>
                      <p className="text-[13px] text-zinc-500">
                        {p.done} of {p.parts} {p.parts === 1 ? "part" : "parts"} reviewed
                      </p>
                    </div>
                    {p.needsChanges > 0 ? (
                      <Badge tone="action">
                        {p.needsChanges} {p.needsChanges === 1 ? "needs changes" : "need changes"}
                      </Badge>
                    ) : null}
                    <Badge tone={p.published ? "done" : "muted"}>{p.published ? "Live" : "Draft"}</Badge>
                    <Link href={`/teach/review/${p.id}`}>
                      <Button variant={p.done < p.parts ? "primary" : "outline"} size="sm">
                        Review
                      </Button>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
