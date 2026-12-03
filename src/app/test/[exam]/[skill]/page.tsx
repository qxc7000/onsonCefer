import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RandomTestButton } from "@/components/RandomTestButton";
import { SiteHeader } from "@/components/SiteHeader";
import { listPapers } from "@/lib/db/papers";
import { isExamId, isSkillId, shapeOf, specFor } from "@/lib/exam/spec";
import { questionsOfPaper } from "@/lib/exam/types";

/**
 * The papers published for one exam and one section. One route for all four
 * sections — they differ in what a paper contains, not in how it is listed.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/test/[exam]/[skill]">): Promise<Metadata> {
  const { exam, skill } = await params;
  if (!isExamId(exam) || !isSkillId(skill)) return {};
  const spec = specFor(exam);
  const section = shapeOf(spec, skill);
  return {
    title: `${spec.name} ${section.name} practice — onsonCefer`,
    description: `${section.summary} ${section.shape}.`,
  };
}

export default async function SectionPage({
  params,
}: PageProps<"/test/[exam]/[skill]">) {
  const { exam, skill } = await params;
  if (!isExamId(exam) || !isSkillId(skill)) notFound();

  const spec = specFor(exam);
  const section = shapeOf(spec, skill);
  const papers = await listPapers(exam, skill);

  /** What to count on a paper's row, which differs by section. */
  const figures = (paper: (typeof papers)[number]) => {
    const parts = `${paper.parts.length} ${section.id === "writing" ? "tasks" : "parts"}`;
    const minutes = `${Math.round(paper.seconds / 60)} minutes`;
    if (section.questions > 0) {
      return `${parts} · ${questionsOfPaper(paper).length} questions · ${minutes}`;
    }
    if (section.id === "writing") {
      const targets = paper.parts
        .map((p) => p.writing?.wordTarget)
        .filter((n): n is number => n !== undefined);
      return targets.length > 0
        ? `${parts} · ${targets.join(" + ")} words · ${minutes}`
        : `${parts} · ${minutes}`;
    }
    return `${parts} · ${minutes}`;
  };

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-14">
        <Link
          href={`/test/${exam}`}
          className="text-[13.5px] font-medium text-muted hover:text-foreground"
        >
          ← {spec.name} sections
        </Link>

        <h1 className="mt-4 text-[32px] font-medium tracking-[-0.035em]">
          {section.name}
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-[1.45] text-muted">
          {section.shape}. One submission for the whole paper. Everything here
          is written for this platform, in the official format.
        </p>

        {papers.length === 0 ? (
          <p className="mt-10 rounded-site border border-dashed border-line p-8 text-center text-[14.5px] text-muted">
            No {spec.name} {section.name} papers published yet.
          </p>
        ) : (
          <>
            <div className="mt-8">
              <RandomTestButton
                slugs={papers.map((paper) => paper.slug)}
                basePath={`/test/${exam}/${skill}`}
              />
              <p className="mt-3 text-[13px] text-muted">Or choose one below.</p>
            </div>

            <h2 className="mt-12 text-[13px] font-semibold tracking-wide text-muted uppercase">
              All {spec.name} {section.name.toLowerCase()} papers
            </h2>

            <ul className="mt-4 space-y-3">
              {papers.map((paper) => (
                <li key={paper.slug}>
                  <Link
                    href={`/test/${exam}/${skill}/${paper.slug}`}
                    className="block rounded-site border border-line bg-panel p-5 transition-colors hover:border-foreground/20 hover:bg-tint"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                      <span className="text-[18px] font-semibold tracking-[-0.015em]">
                        {paper.title}
                      </span>
                      <span className="text-[13.5px] whitespace-nowrap text-muted">
                        {figures(paper)}
                      </span>
                    </div>
                    {paper.summary && (
                      <p className="mt-2 text-[13.5px] leading-6 text-muted">
                        {paper.summary}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
