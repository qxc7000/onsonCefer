"use client";

// The free sample: a short taste of the real thing, open to anyone.
//
// Nothing here is saved. There is no attempt, no booking and no account,
// which is the whole point — somebody who has never heard of us should be
// able to see what the exam feels like before paying for one.
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { PaperRunner } from "@/components/PaperRunner";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import type { ReadingPaper } from "@/lib/exam/types";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export function SampleRun({ paper }: { paper: ReadingPaper }) {
  const t = useT();
  const [started, setStarted] = useState(false);
  // Remounts the runner, so "try it again" really starts again rather
  // than showing the same finished paper.
  const [attempt, setAttempt] = useState(0);

  const scored = paper.skill === "listening" || paper.skill === "reading";

  if (!started) {
    return (
      <div className={cx(card, "mx-auto max-w-lg p-7 text-center")}>
        <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15">
          {t.sample.badge}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{t.sample.title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">{t.sample.intro}</p>
        <p className="mt-4 text-[13px] text-zinc-500">{t.sample.note}</p>
        <button type="button" onClick={() => setStarted(true)} className={buttonClass("primary", "xl", "mt-6 w-full")}>
          {t.sample.start}
        </button>
      </div>
    );
  }

  /*
   * Listening and Reading run in the ordinary runner with its exam
   * machinery on: the same screens, the same hand-in warning, and the
   * score and answers it already shows when a paper is handed in. It
   * sends nothing anywhere — without a `centre` handler, finishing is
   * entirely local.
   */
  if (scored) {
    return (
      <div key={attempt}>
        <PaperRunner paper={paper} />
        <div className={cx(card, "mx-auto mt-6 max-w-lg p-6 text-center")}>
          <p className="text-[15px] font-semibold text-zinc-950">{t.sample.doneTitle}</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">{t.sample.doneBody}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/book" className={buttonClass("primary", "md")}>
              {t.sample.bookNow}
              <ArrowRight />
            </Link>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className={buttonClass("outline", "md")}>
              <RotateCcw />
              {t.sample.again}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /*
   * Writing and Speaking have nothing to mark by machine. Showing the
   * tasks is the honest sample: this is what you would be asked. Saying
   * so plainly beats pretending to score something nobody read.
   */
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{paper.title}</h1>
      <ol className="mt-6 space-y-4">
        {paper.parts.map((part) => (
          <li key={part.part} className={cx(card, "p-6")}>
            <p className="text-[13px] font-semibold text-blue-600">
              {paper.skill === "writing" ? `Task ${part.part}` : `Part ${part.part}`}
            </p>
            {part.instruction ? (
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-700">{part.instruction}</p>
            ) : null}
            {part.passage.title ? (
              <p className="mt-2 text-[17px] font-semibold text-zinc-950">{part.passage.title}</p>
            ) : null}
            {part.passage.paragraphs.map((paragraph, i) => (
              <p key={i} className="mt-2 text-[15px] leading-relaxed text-zinc-700">
                {paragraph.text}
              </p>
            ))}
          </li>
        ))}
      </ol>

      <div className={cx(card, "mt-6 p-6 text-center")}>
        <p className="text-[15px] font-medium text-zinc-900">{t.sample.notScored}</p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">{t.sample.doneBody}</p>
        <Link href="/book" className={buttonClass("primary", "md", "mt-5")}>
          {t.sample.bookNow}
          <ArrowRight />
        </Link>
      </div>
    </div>
  );
}
