import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { ALL_EXAMS } from "@/lib/exam/spec";

export const metadata: Metadata = {
  title: "Practice tests — onsonCefer",
  description:
    "Mock tests for the Uzbek national multilevel certificate and for IELTS Academic.",
};

export default function ChooseExamPage() {
  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-14">
        <h1 className="text-[32px] font-medium tracking-[-0.035em]">
          Which exam are you sitting?
        </h1>
        <p className="mt-3 max-w-md text-[15px] leading-[1.45] text-muted">
          The two are marked differently and the papers are a different shape,
          so pick the one you are preparing for.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {ALL_EXAMS.map((exam) => (
            <Link
              key={exam.id}
              href={`/test/${exam.id}`}
              className="flex flex-col rounded-site border border-line bg-panel p-6 transition-colors hover:border-foreground/20 hover:bg-tint"
            >
              <h2 className="text-[21px] font-semibold tracking-[-0.02em]">
                {exam.name}
              </h2>
              <p className="mt-2.5 flex-1 text-[14.5px] leading-[1.6] text-muted">
                {exam.blurb}
              </p>

              <dl className="mt-5 space-y-1 text-[13px] text-muted">
                {exam.sections.map((section) => (
                  <div key={section.id} className="flex gap-2">
                    <dt className="w-20 shrink-0">{section.name}</dt>
                    <dd className="min-w-0">{section.shape}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-6 text-[14px] font-medium text-link">
                Choose a section →
              </p>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
