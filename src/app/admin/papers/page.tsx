import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader } from "@/components/admin/ui";
import { NewPaperForm } from "@/components/admin/NewPaperForm";
import { setPublished } from "@/lib/admin/actions";
import { listAllPapers } from "@/lib/db/admin";
import { paperPathFromRow } from "@/lib/exam/paths";

export const metadata: Metadata = { title: "Papers — onsonCefer admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const papers = await listAllPapers();

  return (
    <AdminShell current="/admin/papers">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          eyebrow="Content"
          title="Papers"
          actions={
            <>
              <Link
                href="/admin/import"
                className="rounded-full bg-accent px-4 py-2 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                Paste a paper
              </Link>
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
          <ul className="mt-8 space-y-3">
            {papers.map((paper) => {
              const errors = paper.problems.filter(
                (p) => p.level === "error",
              ).length;
              const warnings = paper.problems.filter(
                (p) => p.level === "warning",
              ).length;

              return (
                <li key={paper.id}>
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
                            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                              paper.published
                                ? "bg-green-50 text-green-800"
                                : "bg-tint text-muted"
                            }`}
                          >
                            {paper.published ? "Live" : "Draft"}
                          </span>
                        </div>

                        <p className="mt-1.5 text-[12.5px] text-muted">
                          <span className="font-medium">
                            {paper.exam === "ielts-academic"
                              ? "IELTS Academic"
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
                            <span className="rounded-full bg-red-50 px-2.5 py-1 font-semibold text-red-700">
                              {errors} {errors === 1 ? "error" : "errors"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-green-50 px-2.5 py-1 font-semibold text-green-800">
                              Passes every check
                            </span>
                          )}
                          {warnings > 0 && (
                            <span className="rounded-full bg-tint px-2.5 py-1 font-medium text-muted">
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
                            className="rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12.5px] font-medium transition-colors hover:border-foreground/25"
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
                            className="rounded-full bg-accent px-3.5 py-1.5 text-[12.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-35"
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
          </ul>
        )}
      </main>
    </AdminShell>
  );
}
