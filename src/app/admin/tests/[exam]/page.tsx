import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader } from "@/components/admin/ui";
import { createPaper } from "@/lib/admin/actions";
import { listAllPapers } from "@/lib/db/admin";
import { isExamId, specFor } from "@/lib/exam/spec";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/admin/tests/[exam]">): Promise<Metadata> {
  const { exam } = await params;
  const name = isExamId(exam) ? specFor(exam).name : "Tests";
  return { title: `${name} — onsonCefer admin` };
}

const mins = (seconds: number) => `${Math.round(seconds / 60)} min`;

/**
 * One exam's sections. You add them one at a time — there is no "make the
 * whole test" button, because four empty papers at once is four things to
 * finish and no sense of where you are.
 */
export default async function ExamTestsPage({
  params,
}: PageProps<"/admin/tests/[exam]">) {
  const { exam } = await params;
  if (!isExamId(exam)) notFound();

  const spec = specFor(exam);
  const mine = (await listAllPapers()).filter((p) => p.exam === exam);

  return (
    <AdminShell current={`/admin/tests/${exam}`}>
      <main className="mx-auto w-full max-w-2xl px-6 py-10">
        <PageHeader eyebrow="Tests" title={spec.name} />

        <div className="mt-8 flex flex-col gap-2.5">
          {spec.sections.map((section) => {
            const here = mine.filter((p) => p.skill === section.id);
            const live = here.filter((p) => p.published).length;

            return (
              <Card key={section.id}>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[16px] font-semibold tracking-[-0.015em]">
                      {section.name}
                    </h2>
                    <p className="mt-1 text-[13px] text-muted">
                      {section.parts} parts ·{" "}
                      {section.questions > 0
                        ? `${section.questions} questions`
                        : "no questions"}{" "}
                      · {mins(section.seconds)}
                    </p>
                  </div>

                  <p className="a-num shrink-0 text-[13px] text-muted">
                    {here.length === 0
                      ? "—"
                      : `${here.length} here, ${live} live`}
                  </p>

                  <form action={createPaper} className="shrink-0">
                    <input type="hidden" name="exam" value={exam} />
                    <input type="hidden" name="skill" value={section.id} />
                    <button type="submit" className="a-btn a-btn--soft a-btn--sm">
                      Add
                    </button>
                  </form>
                </div>
              </Card>
            );
          })}
        </div>

        {mine.length > 0 && (
          <>
            <h2 className="mt-10 text-[15px] font-semibold tracking-[-0.02em]">
              In {spec.name}
            </h2>
            <Card tone="quiet" className="mt-3">
              <ul className="divide-y divide-line">
                {mine.map((paper) => (
                  <li
                    key={paper.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <Link
                      href={`/admin/papers/${paper.id}`}
                      className="truncate text-[14px] font-medium hover:text-link"
                    >
                      {paper.title || "Untitled paper"}
                    </Link>
                    <span
                      className={`a-badge shrink-0 ${
                        paper.published ? "a-badge--good" : "a-badge--quiet"
                      }`}
                    >
                      {paper.published ? "Live" : "Draft"}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}
      </main>
    </AdminShell>
  );
}
