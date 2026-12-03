// The plain, exam-styled landing page. Superseded by the Onward Summit
// template in src/app/page.tsx, but kept here so it can be switched back:
// render <PlainLanding /> from that page instead.
import Link from "next/link";
import { readingPapers } from "@/content/reading";
import { paperPath } from "@/lib/exam/paths";
import { questionsOfPaper } from "@/lib/exam/types";

/**
 * Price per test in so'm. Left null on purpose — set it to a number and the
 * pricing section fills itself in. Nothing here invents a figure.
 */
const PRICE_UZS: number | null = null;

const sections = [
  {
    name: "Listening",
    detail: "6 parts, 35 questions. Each recording is played twice.",
    graded: "Marked automatically",
  },
  {
    name: "Reading",
    detail: "5 parts, 35 questions. One hour.",
    graded: "Marked automatically",
  },
  {
    name: "Writing",
    detail: "2 tasks. A shorter piece, then a longer essay.",
    graded: "Marked against the official criteria",
  },
  {
    name: "Speaking",
    detail: "3 parts.",
    graded: "Marked against the official criteria",
  },
];

const levels = [
  { level: "C1", range: "65 – 75" },
  { level: "B2", range: "51 – 64" },
  { level: "B1", range: "38 – 50" },
];

/** Only describes behaviour the engine actually has today. */
const features = [
  {
    title: "Marked the moment you submit",
    detail:
      "Listening and Reading have one correct answer per question, so your score is exact — not an estimate.",
  },
  {
    title: "Every answer explained",
    detail:
      "After you submit, each question shows whether you were right and what the correct answer was.",
  },
  {
    title: "Timed like the real paper",
    detail:
      "A countdown runs while you work and submits for you when it reaches zero, the same way the exam ends.",
  },
  {
    title: "Retake as often as you like",
    detail:
      "Sit the same part again to see whether the mistake was the question or the clock.",
  },
];

export default function PlainLanding() {
  const firstPaper = readingPapers[0];

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-panel">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <span className="text-[17px] font-bold tracking-tight">
            onsonCefer
          </span>
          <Link
            href="/test"
            className="bg-accent px-4 py-2 text-[14px] font-bold text-accent-ink hover:bg-accent-hover"
          >
            Start
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-line bg-panel">
          <div className="mx-auto max-w-5xl px-6 py-20 sm:py-28">
            <h1 className="max-w-3xl text-[34px] font-bold leading-[1.15] sm:text-[44px]">
              Practise the multilevel exam under real conditions.
            </h1>
            <p className="mt-6 max-w-2xl text-[17px] leading-8 text-muted">
              Full mock tests in the same format as the national multilevel
              English exam, timed part by part. Listening and Reading are
              marked the moment you submit.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/test"
                className="bg-accent px-7 py-3.5 text-[16px] font-bold text-accent-ink hover:bg-accent-hover"
              >
                Start a mock test
              </Link>
              <span className="text-[14px] text-muted">
                No account needed.
              </span>
            </div>
          </div>
        </section>

        {/* Try one now */}
        {firstPaper && (
          <section className="border-b border-line">
            <div className="mx-auto max-w-5xl px-6 py-16">
              <h2 className="text-[26px] font-bold">Try one now</h2>
              <p className="mt-3 max-w-2xl text-[16px] leading-8 text-muted">
                Take a real Reading part before you decide anything. It is
                timed, it is marked, and it tells you what you got wrong.
              </p>
              <Link
                href={paperPath(firstPaper.exam, firstPaper.skill, firstPaper.slug)}
                className="mt-6 flex max-w-2xl items-center justify-between gap-4 border border-line bg-panel p-6 hover:border-link"
              >
                <span>
                  <span className="block text-[17px] font-bold">
                    {firstPaper.title}
                  </span>
                  <span className="mt-1 block text-[14px] text-muted">
                    {questionsOfPaper(firstPaper).length} questions ·{" "}
                    {Math.round(firstPaper.seconds / 60)} minutes
                  </span>
                </span>
                <span className="text-[15px] font-bold whitespace-nowrap text-link">
                  Start →
                </span>
              </Link>
            </div>
          </section>
        )}

        {/* What you get */}
        <section className="border-b border-line bg-panel">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <h2 className="text-[26px] font-bold">What you get</h2>
            <div className="mt-8 grid gap-10 sm:grid-cols-2">
              {features.map((feature) => (
                <div key={feature.title}>
                  <h3 className="text-[17px] font-bold">{feature.title}</h3>
                  <p className="mt-2 text-[15px] leading-7 text-muted">
                    {feature.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Exam format */}
        <section className="border-b border-line">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <h2 className="text-[26px] font-bold">The exam</h2>
            <p className="mt-3 max-w-2xl text-[16px] leading-8 text-muted">
              Four sections, sat in one exam period. These are the official
              structures, not our invention.
            </p>
            <div className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2">
              {sections.map((section) => (
                <div key={section.name} className="bg-panel p-6">
                  <h3 className="text-[17px] font-bold">{section.name}</h3>
                  <p className="mt-2 text-[15px] leading-7 text-muted">
                    {section.detail}
                  </p>
                  <p className="mt-4 text-[12px] uppercase tracking-wide text-muted">
                    {section.graded}
                  </p>
                </div>
              ))}
            </div>

            <h3 className="mt-12 text-[20px] font-bold">How the score works</h3>
            <p className="mt-3 max-w-2xl text-[16px] leading-8 text-muted">
              Each section is scored from 0 to 75. The four scores are
              averaged, and the average decides your level. The exam includes
              no C2 tasks, so 75 is the top score.
            </p>
            <table className="mt-6 w-full max-w-sm border-collapse text-[15px]">
              <thead>
                <tr>
                  <th className="border border-line bg-panel px-4 py-2 text-left font-bold">
                    Level
                  </th>
                  <th className="border border-line bg-panel px-4 py-2 text-left font-bold">
                    Average score
                  </th>
                </tr>
              </thead>
              <tbody>
                {levels.map((level) => (
                  <tr key={level.level}>
                    <td className="border border-line bg-panel px-4 py-2 font-bold">
                      {level.level}
                    </td>
                    <td className="border border-line bg-panel px-4 py-2 text-muted">
                      {level.range}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Price */}
        <section className="border-b border-line bg-panel">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <h2 className="text-[26px] font-bold">Price</h2>
            {PRICE_UZS === null ? (
              <div className="mt-6 max-w-2xl border-2 border-dashed border-line p-6">
                <p className="text-[16px] font-bold">Not set yet.</p>
                <p className="mt-2 text-[15px] leading-7 text-muted">
                  Set <code className="font-mono">PRICE_UZS</code> in{" "}
                  <code className="font-mono">src/app/page.tsx</code> and this
                  section fills itself in.
                </p>
              </div>
            ) : (
              <>
                <p className="mt-6 text-[34px] font-bold">
                  {PRICE_UZS.toLocaleString("en-US")} so&apos;m
                  <span className="ml-2 text-[16px] font-normal text-muted">
                    per test
                  </span>
                </p>
                <Link
                  href="/test"
                  className="mt-8 inline-block bg-accent px-7 py-3.5 text-[16px] font-bold text-accent-ink hover:bg-accent-hover"
                >
                  Start a mock test
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="bg-panel">
        <div className="mx-auto max-w-5xl px-6 py-8 text-[13px] leading-6 text-muted">
          onsonCefer is an independent practice platform. It is not affiliated
          with the agency that administers the exam, and scores from these mock
          tests are not official results.
        </div>
      </footer>
    </>
  );
}
