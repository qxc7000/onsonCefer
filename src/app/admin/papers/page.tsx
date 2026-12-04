import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader } from "@/components/admin/ui";
import { NewPaperForm } from "@/components/admin/NewPaperForm";
import { PaperFilters, SkillBadge } from "@/components/admin/PaperFilters";
import { setPublished } from "@/lib/admin/actions";
import { listAllPapers } from "@/lib/db/admin";
import { paperPathFromRow } from "@/lib/exam/paths";
import { ALL_SKILLS } from "@/lib/exam/spec";

export const metadata: Metadata = { title: "Papers — onsonCefer admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: PageProps<"/admin/papers">) {
  // The sidebar links here with ?exam=..., so landing on Multilevel shows only
  // Multilevel rather than everything with a filter you then have to press.
  const { exam: wanted } = await searchParams;
  const papers = await listAllPapers();

  const countOf = (pick: (p: (typeof papers)[number]) => string, key: string) =>
    papers.filter((p) => pick(p) === key).length;

  const examFacets = [
    { key: "all", label: "All", count: papers.length },
    { key: "multilevel", label: "Multilevel", count: countOf((p) => p.exam, "multilevel") },
    {
      key: "ielts-academic",
      label: "IELTS",
      count: countOf((p) => p.exam, "ielts-academic"),
    },
  ];
  const skillFacets = [
    { key: "all", label: "All", count: papers.length },
    ...ALL_SKILLS.map((k) => ({
      key: k,
      label: k.charAt(0).toUpperCase() + k.slice(1),
      count: countOf((p) => p.skill, k),
    })),
  ];

  return (
    <AdminShell current="/admin/papers">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          eyebrow="Content"
          title="Papers"
          actions={
            <>
              <NewPaperForm />
            </>
          }
        />

        {papers.length === 0 ? (
          <Card tone="quiet" className="mt-10">
            <p className="p-10 text-center text-[14px] text-muted">
              No papers yet. Start one above.
            </p>
          </Card>
        ) : (
          <PaperFilters
            // Remounts when the sidebar switches exam, which resets the
            // chips without an effect correcting them after the fact.
            key={typeof wanted === "string" ? wanted : "all"}
            exams={examFacets}
            skills={skillFacets}
            initialExam={typeof wanted === "string" ? wanted : "all"}
          >
            {papers.map((paper) => {
              const errors = paper.problems.filter(
                (p) => p.level === "error",
              ).length;
              const warnings = paper.problems.filter(
                (p) => p.level === "warning",
              ).length;

              return (
                <li key={paper.id} data-exam={paper.exam} data-skill={paper.skill}>
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-4 p-5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            href={`/admin/papers/${paper.id}`}
                            className="text-[17px] font-semibold tracking-[-0.015em] hover:text-link"
                          >
                            {paper.title || "Untitled paper"}
                          </Link>
                          <span
                            className={`a-badge ${
                              paper.published ? "a-badge--good" : "a-badge--quiet"
                            }`}
                          >
                            {paper.published ? "Live" : "Draft"}
                          </span>
                          <SkillBadge skill={paper.skill} />
                        </div>

                        <p className="mt-1.5 text-[12.5px] text-muted">
                          <span className="font-medium">
                            {paper.exam === "ielts-academic"
                              ? "IELTS"
                              : "Multilevel"}
                          </span>{" "}
                          · <span className="font-mono">/{paper.slug}</span>
                        </p>

                        <p className="mt-2 text-[13px] text-muted">
                          {paper.parts} parts · {paper.questions} questions ·{" "}
                          {Math.round(paper.seconds / 60)} min
                        </p>

                        <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px]">
                          {errors > 0 ? (
                            <span className="a-badge a-badge--bad">
                              {errors} {errors === 1 ? "error" : "errors"}
                            </span>
                          ) : (
                            <span className="a-badge a-badge--good">
                              Passes every check
                            </span>
                          )}
                          {warnings > 0 && (
                            <span className="a-badge a-badge--warn">
                              {warnings}{" "}
                              {warnings === 1 ? "warning" : "warnings"}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {paper.published && (
                          <Link
                            href={paperPathFromRow(paper.exam, paper.skill, paper.slug)}
                            className="a-btn a-btn--ghost a-btn--sm"
                          >
                            Open
                          </Link>
                        )}
                        <form action={setPublished}>
                          <input type="hidden" name="id" value={paper.id} />
                          <input
                            type="hidden"
                            name="publish"
                            value={String(!paper.published)}
                          />
                          <button
                            type="submit"
                            disabled={!paper.published && errors > 0}
                            title={
                              !paper.published && errors > 0
                                ? "Fix the errors first"
                                : undefined
                            }
                            className="a-btn a-btn--primary a-btn--sm disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {paper.published ? "Unpublish" : "Publish"}
                          </button>
                        </form>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </PaperFilters>
        )}
      </main>
    </AdminShell>
  );
}
