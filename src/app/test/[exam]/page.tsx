import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { countPublishedPapers } from "@/lib/db/papers";
import { isExamId, specFor } from "@/lib/exam/spec";

export const metadata: Metadata = { title: "Pick a section — onsonCefer" };

/**
 * Reads the database, and papers change in the admin panel — rendered per
 * request so a publish shows up without a rebuild.
 */
export const dynamic = "force-dynamic";

export default async function ChooseSectionPage({
  params,
}: PageProps<"/test/[exam]">) {
  const { exam } = await params;
  if (!isExamId(exam)) notFound();

  const spec = specFor(exam);
  const counts = await countPublishedPapers(exam);

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-14">
        <Link
          href="/test"
          className="text-[13.5px] font-medium text-muted hover:text-foreground"
        >
          ← Other exams
        </Link>

        <h1 className="mt-4 text-[32px] font-medium tracking-[-0.035em]">
          {spec.name}
        </h1>
        <p className="mt-3 max-w-lg text-[15px] leading-[1.45] text-muted">
          The exam sits all four sections in one period. Here you can take them
          one at a time.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {spec.sections.map((section) => {
            const available = counts[section.id] ?? 0;
            const ready = available > 0;

            const inner = (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                    {section.name}
                  </h2>
                  {ready ? (
                    <span className="rounded-full bg-tint px-2.5 py-1 text-[12px] font-medium whitespace-nowrap">
                      {available} {available === 1 ? "paper" : "papers"}
                    </span>
                  ) : (
                    <span className="rounded-full border border-line px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-muted">
                      Not ready
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[14.5px] leading-[1.55] text-muted">
                  {section.summary}
                </p>

                <dl className="mt-5 space-y-1 text-[13px] text-muted">
                  <div>
                    <dt className="sr-only">Official shape</dt>
                    <dd>{section.shape}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Marking</dt>
                    <dd>{section.marking}</dd>
                  </div>
                </dl>

                <p
                  className={`mt-6 text-[14px] font-medium ${
                    ready ? "text-link" : "text-muted"
                  }`}
                >
                  {ready ? "Choose a paper →" : "Being written"}
                </p>
              </>
            );

            return ready ? (
              <Link
                key={section.id}
                href={`/test/${exam}/${section.id}`}
                className="rounded-site border border-line bg-panel p-6 transition-colors hover:border-foreground/20 hover:bg-tint"
              >
                {inner}
              </Link>
            ) : (
              <div
                key={section.id}
                aria-disabled="true"
                className="rounded-site border border-dashed border-line bg-panel p-6 opacity-70"
              >
                {inner}
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}
