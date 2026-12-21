import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, Empty, PageHeader } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { prisma } from "@/lib/db/client";
import { shortWhen } from "@/lib/i18n/dates";

export const metadata: Metadata = { title: "Feedback — CeferMock" };
export const dynamic = "force-dynamic";

/**
 * What the teachers said about one paper, newest first.
 *
 * The filter that earns its place is "needs changes": the owner comes
 * here looking for the parts to fix, and a page where those sit among a
 * hundred "good"s is a page nobody reads twice.
 */
export default async function FeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ only?: string }>;
}) {
  const { id } = await params;
  const { only } = await searchParams;
  const needsOnly = only === "changes";

  const paper = await prisma.paper.findUnique({
    where: { id },
    select: { id: true, title: true, forReview: true },
  });
  if (!paper) notFound();

  const [reviews, total, needing] = await Promise.all([
    prisma.review.findMany({
      where: { paperId: id, ...(needsOnly ? { good: false } : {}) },
      orderBy: { createdAt: "desc" },
      include: {
        student: { select: { firstName: true, lastName: true, fullName: true, username: true } },
      },
    }),
    prisma.review.count({ where: { paperId: id } }),
    prisma.review.count({ where: { paperId: id, good: false } }),
  ]);

  const nameOf = (s: { firstName: string; lastName: string | null; fullName: string | null }) =>
    s.fullName ?? [s.firstName, s.lastName].filter(Boolean).join(" ");

  const tab = (on: boolean) =>
    cn(
      "h-7 rounded-md px-2.5 text-[13px] font-medium transition-colors",
      on ? "bg-white text-zinc-950 shadow-[0_1px_3px_rgb(0_0_0/0.1)]" : "text-zinc-500 hover:text-zinc-900",
    );

  return (
    <>
      <PageHeader title="Feedback" description={paper.title}>
        <Link href={`/admin/papers/${paper.id}`} className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          ← Back to the paper
        </Link>
      </PageHeader>

      <div className="mb-4 inline-flex gap-0.5 rounded-lg bg-zinc-100 p-[3px]">
        <Link href={`/admin/papers/${paper.id}/feedback`} className={tab(!needsOnly)}>
          All ({total})
        </Link>
        <Link href={`/admin/papers/${paper.id}/feedback?only=changes`} className={tab(needsOnly)}>
          Needs changes ({needing})
        </Link>
      </div>

      {!paper.forReview && (
        <p className="mb-4 text-sm text-zinc-500">
          This paper is not out for review. Turn it on in the paper&rsquo;s settings to ask the
          teachers for more.
        </p>
      )}

      {reviews.length === 0 ? (
        <Empty
          icon={null}
          title={needsOnly ? "Nothing needs changes" : "No feedback yet"}
        >
          {needsOnly
            ? "No teacher has marked a part as needing changes."
            : "Teachers have not said anything about this paper yet."}
        </Empty>
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-950/[0.06] text-left text-xs font-medium text-zinc-500">
              <tr>
                <th className="px-4 py-2.5">Part</th>
                <th className="px-4 py-2.5">Verdict</th>
                <th className="px-4 py-2.5">Comment</th>
                <th className="hidden px-4 py-2.5 md:table-cell">Teacher</th>
                <th className="hidden px-4 py-2.5 md:table-cell">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-950/[0.06]">
              {reviews.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3 font-medium tabular-nums text-zinc-950">{r.part}</td>
                  <td className="px-4 py-3">
                    <Badge tone={r.good ? "done" : "action"} dot>
                      {r.good ? "Good" : "Needs changes"}
                    </Badge>
                  </td>
                  <td className="w-1/2 px-4 py-3 text-zinc-700">
                    {r.comment ?? <span className="text-zinc-400">—</span>}
                  </td>
                  <td className="hidden px-4 py-3 text-zinc-700 md:table-cell">
                    {nameOf(r.student)}
                    {r.student.username ? (
                      <span className="block text-[12px] text-zinc-400">@{r.student.username}</span>
                    ) : null}
                  </td>
                  <td className="hidden px-4 py-3 text-zinc-500 md:table-cell">
                    {shortWhen(r.createdAt.toISOString(), "en")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
