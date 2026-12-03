import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader } from "@/components/admin/ui";
import { listSubmissions } from "@/lib/db/submissions";

export const metadata: Metadata = {
  title: "Submissions — onsonCefer admin",
};
export const dynamic = "force-dynamic";

/**
 * What candidates have handed in. Writing and Speaking only — Reading and
 * Listening are marked in the browser and nothing is kept.
 *
 * There is no marking here yet, and no pretence of one: this is a way to read
 * what was written and hear what was said.
 */
export default async function SubmissionsPage() {
  const submissions = await listSubmissions();

  return (
    <AdminShell current="/admin/submissions">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader eyebrow="Candidates" title="Submissions" />

        <p className="mt-5 max-w-2xl text-[14px] leading-7 text-muted">
          Everything handed in for Writing and Speaking, newest first. Reading
          and Listening are marked in the candidate&rsquo;s browser and are not
          recorded anywhere. Nothing here is marked — there is no grader yet.
        </p>

        {submissions.length === 0 ? (
          <Card tone="quiet" className="mt-8">
            <p className="p-10 text-center text-[14px] text-muted">
              Nothing handed in yet.
            </p>
          </Card>
        ) : (
          <ul className="mt-8 space-y-3">
            {submissions.map((submission) => (
              <li key={submission.id}>
                <Card>
                  <Link
                    href={`/account/submissions/${submission.id}`}
                    className="block p-5 transition-colors hover:bg-tint"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <span className="text-[16px] font-semibold tracking-[-0.015em]">
                        {submission.paperTitle}
                      </span>
                      <span className="text-[12.5px] whitespace-nowrap text-muted">
                        {submission.createdAt.toLocaleString("en-GB", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13px] text-muted">
                      {submission.answered} of {submission.parts}{" "}
                      {submission.skill === "WRITING" ? "tasks" : "parts"}{" "}
                      answered
                      {submission.skill === "WRITING"
                        ? ` · ${submission.words} words`
                        : submission.seconds > 0
                          ? ` · ${submission.seconds} seconds recorded`
                          : ""}
                    </p>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </main>
    </AdminShell>
  );
}
