"use client";

import { useReveal } from "@/components/ui/reveal";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { AudioPart } from "@/components/exam/AudioPart";
import { SpeakerTest } from "@/components/exam/SpeakerTest";
import {
  ClockPill,
  ExamCover,
  PartTabs,
  backButton,
  enterFullscreen,
  examText,
  leaveFullscreen,
  submitButton,
} from "@/components/exam/shell";
import { type AnswerSheet, type QuestionResult, gradePaper } from "@/lib/exam/grade";
import { sectionPath } from "@/lib/exam/paths";
import { shapeOf, specFor } from "@/lib/exam/spec";
import {
  LETTERS,
  type Paragraph,
  type Question,
  type ReadingPaper,
  type ReadingPart,
  trueFalseOptions,
  questionsOfPart,
  questionsOfPaper,
} from "@/lib/exam/types";

/**
 * Listening and Reading. Same logic as before; restyled, plus a `centre` mode
 * for the centre PCs: no result is ever shown to the candidate, nothing links
 * back to the public site, and when the paper is in, `onFinish` is called
 * once with the count of right answers.
 *
 * "transfer" is the Listening paper's extra ten minutes: the audio is over,
 * nothing more can be played, and the candidate copies their answers across.
 */
type Phase = "ready" | "running" | "transfer" | "done";

export type CentreFinish = { correct: number; total: number; sheet: AnswerSheet };

function Outcome({ outcome }: { outcome: QuestionResult }) {
  if (outcome.correct) {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-blue-700">
        <Check className="size-3.5" />Correct
      </p>
    );
  }
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-red-700">
      <X className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {outcome.givenLabel === undefined ? "Not answered" : `Incorrect (you wrote "${outcome.givenLabel}")`} — correct answer:{" "}
        {outcome.expectedLabel}
      </span>
    </p>
  );
}

export function PaperRunner({
  paper,
  preview,
  centre,
}: {
  paper: ReadingPaper;
  /**
   * Admin preview: the same page a candidate sees, with the exam machinery
   * off. No cover sheet, no fullscreen, no clock, nothing submitted.
   */
  /**
   * Admin preview. `backTo` is omitted when the editor renders this inline,
   * because its own Edit/Preview toggle is the way back.
   */
  preview?: { backTo?: string; backLabel?: string };
  /** Centre PCs: hide all marking from the candidate and hand the count back. */
  centre?: { onFinish: (result: CentreFinish) => void | Promise<void> };
}) {
  const allQuestions = useMemo(() => questionsOfPaper(paper), [paper]);
  const spec = useMemo(() => specFor(paper.exam), [paper.exam]);
  const section = useMemo(() => shapeOf(spec, paper.skill), [spec, paper.skill]);
  const listening = paper.skill === "listening";
  const [sheet, setSheet] = useState<AnswerSheet>({});
  const [phase, setPhase] = useState<Phase>(preview ? "running" : "ready");
  const [remaining, setRemaining] = useState(paper.seconds);
  const [partIndex, setPartIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const dialog = useReveal(confirming);

  const submitted = phase === "done";
  const live = phase === "running" || phase === "transfer";
  const part = paper.parts[partIndex];

  const start = useCallback(async () => {
    await enterFullscreen();
    setPhase("running");
  }, []);

  const submit = useCallback(() => {
    setConfirming(false);
    setPhase("done");
    setPartIndex(0);
    void leaveFullscreen();
  }, []);

  useEffect(() => {
    if (!live || preview) return;
    const id = setInterval(() => {
      setRemaining((previous) => {
        if (previous > 1) return previous - 1;
        clearInterval(id);
        // Listening gets ten more minutes to copy answers across.
        if (phase === "running" && section.transferSeconds > 0) {
          setPhase("transfer");
          return section.transferSeconds;
        }
        setPhase("done");
        void leaveFullscreen();
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, live, preview, section.transferSeconds]);

  useEffect(() => () => void leaveFullscreen(), []);

  // Marked for the candidate only off the centre PCs.
  const result = useMemo(() => (submitted && !centre ? gradePaper(paper, sheet) : null), [submitted, sheet, paper, centre]);

  // Centre: hand the count back exactly once, however the paper ended.
  const finished = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const finish = useCallback(async () => {
    if (!centre) return;
    const graded = gradePaper(paper, sheet);
    try {
      setSaveError(null);
      await centre.onFinish({ correct: graded.score, total: graded.total, sheet });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Your answers did not save.");
    }
  }, [centre, paper, sheet]);
  useEffect(() => {
    if (!submitted || !centre || finished.current) return;
    finished.current = true;
    void finish();
  }, [submitted, centre, finish]);

  const answered = (q: Question) => {
    const value = sheet[q.number];
    return value !== undefined && value.trim() !== "";
  };
  const answeredTotal = allQuestions.filter(answered).length;

  function write(questionNumber: number, value: string) {
    if (!live) return;
    setSheet((previous) => ({ ...previous, [questionNumber]: value }));
  }

  const outcomeFor = (number: number) => result?.results.find((r) => r.question.number === number);

  /** Within a part, a lettered option may be chosen only once. */
  function takenBy(currentPart: ReadingPart, letter: string): number | undefined {
    return questionsOfPart(currentPart).find((q) => q.kind === "match" && sheet[q.number] === letter)?.number;
  }

  /*
   * Called as a function — gapInput(n) — not mounted as <GapInput n />.
   *
   * Both of these close over the answer sheet, so they have to live inside
   * the component. But a function declared in a render body is a new
   * component type on every render, and React unmounts and remounts a
   * subtree whose type changed. That destroyed the input after every
   * keystroke: the candidate typed one letter and lost the caret. Calling
   * them inlines the result into this component's own tree, so the input
   * keeps its identity and its focus.
   */
  function gapInput(number: number) {
    const outcome = outcomeFor(number);
    return (
      <span className="inline-flex items-baseline gap-1 align-baseline font-sans">
        <span className="text-[11px] font-semibold tabular-nums text-zinc-400">{number}</span>
        <input
          type="text"
          value={sheet[number] ?? ""}
          disabled={submitted}
          onChange={(event) => write(number, event.target.value)}
          aria-label={`Gap ${number}`}
          autoComplete="off"
          spellCheck={false}
          className={cn(
            "h-7 w-[11ch] rounded-md bg-white px-2 text-center text-[14px] text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.04)] outline-none ring-1 ring-inset transition-shadow focus:ring-2 focus:ring-blue-600 disabled:bg-zinc-50",
            !outcome ? "ring-zinc-950/15" : outcome.correct ? "ring-blue-600" : "ring-red-500",
          )}
        />
        {outcome ? (
          outcome.correct ? <Check aria-label="correct" className="size-3.5 self-center text-blue-700" /> : <X aria-label={`incorrect, the answer is ${outcome.expectedLabel}`} className="size-3.5 self-center text-red-600" />
        ) : null}
      </span>
    );
  }

  /** Splits a paragraph on `{n}` markers and drops an input into each gap. */
  function paragraphBody(paragraph: Paragraph) {
    const pieces = paragraph.text.split(/\{(\d+)\}/);
    return <>{pieces.map((piece, index) => (index % 2 === 1 ? <Fragment key={index}>{gapInput(Number(piece))}</Fragment> : <span key={index}>{piece}</span>))}</>;
  }

  const qNum = (n: number) => (
    <span className="mr-2 inline-grid h-6 min-w-6 place-items-center rounded-md bg-zinc-100 px-1.5 text-xs font-semibold tabular-nums text-zinc-700">{n}</span>
  );

  function renderQuestion(currentPart: ReadingPart, question: Question) {
    const given = sheet[question.number];
    const outcome = outcomeFor(question.number);

    // Gaps inside the passage are answered there, not here.
    if (question.kind === "gap" && !question.sentence) {
      if (!outcome) return null;
      return (
        <div key={question.number} className="py-3">
          <p className="text-[15px]">{qNum(question.number)}{outcome.givenLabel ?? "—"}</p>
          <Outcome outcome={outcome} />
        </div>
      );
    }

    if (question.kind === "gap") {
      const pieces = (question.sentence ?? "").split(/\{(\d+)\}/);
      return (
        <div key={question.number} className="py-3">
          <p className="text-[15px] leading-9">
            {qNum(question.number)}
            {pieces.map((piece, index) => (index % 2 === 1 ? <Fragment key={index}>{gapInput(Number(piece))}</Fragment> : <span key={index}>{piece}</span>))}
          </p>
          {outcome ? <Outcome outcome={outcome} /> : null}
        </div>
      );
    }

    if (question.kind === "match") {
      return (
        <div key={question.number} className="py-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex-1 text-[15px]" htmlFor={`q${question.number}`}>
              {qNum(question.number)}
              {question.label}
            </label>
            <div className="relative">
              <select
                id={`q${question.number}`}
                value={given ?? ""}
                disabled={submitted}
                onChange={(event) => write(question.number, event.target.value)}
                className="h-9 w-24 appearance-none rounded-lg bg-white pl-3 pr-8 text-sm font-semibold text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.04)] outline-none ring-1 ring-inset ring-zinc-950/15 focus:ring-2 focus:ring-blue-600 disabled:bg-zinc-50"
              >
                <option value="">—</option>
                {(currentPart.options ?? []).map((option) => {
                  const owner = takenBy(currentPart, option.letter);
                  return (
                    <option key={option.letter} value={option.letter} disabled={owner !== undefined && owner !== question.number}>
                      {option.letter}
                    </option>
                  );
                })}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400">▼</span>
            </div>
          </div>
          {outcome ? <Outcome outcome={outcome} /> : null}
        </div>
      );
    }

    const options =
      question.kind === "choice"
        ? question.options.map((text, index) => ({ value: String(index), letter: LETTERS[index], label: text }))
        : trueFalseOptions(spec, question.variant).map((o) => ({ value: o.value, letter: "", label: o.label }));

    return (
      <div key={question.number} className="py-3" role="radiogroup" aria-labelledby={`q${question.number}-label`}>
        <p id={`q${question.number}-label`} className="mb-2.5 text-[15px] leading-relaxed">
          {qNum(question.number)}
          {question.prompt}
        </p>
        <div className={question.kind === "trueFalse" ? "flex flex-wrap gap-2" : "grid gap-1.5"}>
          {options.map((option) => {
            const on = given === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex items-start gap-2.5 rounded-lg px-3 py-2 text-[14px] leading-snug ring-1 ring-inset transition-colors",
                  submitted ? "cursor-default" : "cursor-pointer",
                  on ? "bg-blue-50 text-zinc-950 ring-blue-600/40" : "bg-white text-zinc-700 ring-zinc-950/10 hover:bg-zinc-50",
                )}
              >
                <input
                  type="radio"
                  name={`q${question.number}`}
                  value={option.value}
                  checked={on}
                  disabled={submitted}
                  onChange={() => write(question.number, option.value)}
                  className="mt-0.5 size-4 accent-blue-600"
                />
                {option.letter ? <span className="font-semibold text-zinc-500">{option.letter}</span> : null}
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
        {outcome ? <Outcome outcome={outcome} /> : null}
      </div>
    );
  }

  // ---- cover sheet ---------------------------------------------------------
  if (phase === "ready" && !preview) {
    return (
      <ExamCover
        section={section.name}
        title={centre ? section.name : paper.title}
        rows={[
          { label: "Parts", value: String(paper.parts.length) },
          { label: "Questions", value: String(allQuestions.length) },
          {
            label: "Time",
            value:
              section.transferSeconds > 0
                ? `${Math.round(paper.seconds / 60)} min + ${Math.round(section.transferSeconds / 60)} to transfer`
                : `${Math.round(paper.seconds / 60)} minutes`,
          },
        ]}
        blurb={
          listening ? (
            <>
              Each recording plays {section.audioPlays === 1 ? "once only" : section.audioPlays === 2 ? "twice" : `${section.audioPlays} times`}, straight through, with no pause or rewind. Answer as
              you listen. Afterwards you get {Math.round(section.transferSeconds / 60)} more minutes to check your answers.
            </>
          ) : (
            <>
              {Math.round(paper.seconds / 60)} minutes for all {paper.parts.length} parts. Move between parts freely; your answers are handed in when you finish
              or when time runs out.
            </>
          )
        }
        extra={listening ? <SpeakerTest /> : undefined}
        onStart={() => void start()}
        startLabel={`Start ${section.name}`}
        note="The screen goes fullscreen and the clock starts. When time runs out your answers are handed in for you."
      />
    );
  }

  // ---- centre: handed in ---------------------------------------------------
  if (submitted && centre) {
    return (
      <div className="grid min-h-screen place-items-center bg-zinc-50/70 px-6 font-sans">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-[0_8px_24px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.08]">
          {saveError ? (
            <>
              <p className="text-base font-semibold text-red-700">Your answers did not save</p>
              <p className="mt-2 text-sm text-zinc-500">{saveError} Don&apos;t close this screen — tell the desk.</p>
              <button type="button" onClick={() => void finish()} className={cn(submitButton, "mt-5 w-full")}>Try again</button>
            </>
          ) : (
            <>
              <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
              <p className="mt-3 text-base font-semibold text-zinc-950">Handing in {section.name}…</p>
              <p className="mt-1 text-sm text-zinc-500">{answeredTotal} of {allQuestions.length} answered</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const isLast = partIndex === paper.parts.length - 1;

  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-zinc-900 antialiased">
      <header className="sticky top-0 z-10 border-b border-zinc-950/[0.08] bg-white/90 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-4 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {preview || centre ? (
              <span className="truncate text-[15px] font-semibold text-zinc-950">{centre ? section.name : paper.title}</span>
            ) : (
              <Link href={sectionPath(paper.exam, paper.skill)} className="truncate text-[15px] font-semibold text-zinc-950">{paper.title}</Link>
            )}
            {preview ? <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800 ring-1 ring-inset ring-amber-600/20">Preview · answers aren&apos;t saved</span> : null}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[13px] tabular-nums text-zinc-500 sm:inline">
              {answeredTotal} of {allQuestions.length} answered
            </span>
            {!submitted && !preview ? <ClockPill remaining={remaining} label={phase === "transfer" ? "Transfer" : undefined} /> : null}
            {/* The back link carries target="_top" because the editor embeds
                this page in an iframe. Without it, "back" loads the editor
                inside the frame, and the next click loads another one inside
                that — which is the stack of headers people were seeing. */}
            {preview ? (
              preview.backTo ? (
                <Link href={preview.backTo} target="_top" className={backButton}>
                  {preview.backLabel ?? "Back to editing"}
                </Link>
              ) : null
            ) : submitted ? (
              <Link href={sectionPath(paper.exam, paper.skill)} className={backButton}>Back</Link>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className={submitButton}>Finish {section.name}</button>
            )}
          </div>
        </div>
        <PartTabs
          parts={paper.parts}
          current={partIndex}
          onPick={setPartIndex}
          labelFor={(index) => `Part ${paper.parts[index].part}`}
          noteFor={(index) => {
            const qs = questionsOfPart(paper.parts[index]);
            const partScore = result?.parts[index];
            return partScore ? `${partScore.score}/${partScore.total}` : `${qs.filter(answered).length}/${qs.length}`;
          }}
        />
      </header>

      {dialog.rendered ? (
        <div className="ui-backdrop fixed inset-0 z-30 grid place-items-center bg-zinc-950/40 px-6" role="dialog" aria-modal="true" aria-label={`Finish ${section.name}?`} {...dialog.props}>
          <div className="ui-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-[0_20px_50px_rgb(15_23_42/0.25)] ring-1 ring-zinc-950/10" data-state={dialog.props["data-state"]}>
            <p className="text-base font-semibold text-zinc-950">Finish {section.name}?</p>
            <p className="mt-1.5 text-sm text-zinc-500">
              You have answered {answeredTotal} of {allQuestions.length}. You can&apos;t come back to it.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className={cn(backButton, "flex-1")}>Keep working</button>
              <button type="button" onClick={submit} className={cn(submitButton, "flex-1")}>Finish</button>
            </div>
          </div>
        </div>
      ) : null}

      {result ? (
        <div className="border-b border-zinc-950/[0.06] bg-zinc-50/70 px-5 py-4">
          <p className="flex flex-wrap items-center gap-3 text-lg font-semibold text-zinc-950">
            {result.score} of {result.total} correct
            {result.band ? <span className="rounded-md bg-blue-50 px-2 py-0.5 text-sm font-medium text-blue-700 ring-1 ring-inset ring-blue-600/15">{result.band.label}</span> : null}
          </p>
          <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-zinc-500">
            {result.band ? (
              <>
                {result.band.from}–{result.band.to} correct corresponds to {result.band.label}
                {result.band.reported ? ` (${result.band.reported} reported)` : ""}. {result.bandCaveat}
              </>
            ) : (
              <>The exam board does not publish a conversion for this section, so your mark is shown as it is.</>
            )}
          </p>
        </div>
      ) : null}

      {phase === "transfer" ? (
        <div className="border-b border-amber-600/15 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          <span className="font-semibold">The recordings are over.</span> You have {Math.round(section.transferSeconds / 60)} minutes to check your answers.
          Nothing can be played again.
        </div>
      ) : null}

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
        <section className="overflow-y-auto border-zinc-950/[0.06] px-8 py-7 lg:max-h-[calc(100vh-6.25rem)] lg:border-r">
          <div className="mx-auto max-w-[68ch]">
            {part.audio ? (
              <div className="mb-6">
                <AudioPart
                  key={part.part}
                  src={`/api/media/${part.audio.id}`}
                  plays={section.audioPlays}
                  seconds={part.audio.seconds}
                  locked={phase !== "running"}
                  lockedReason={submitted ? "The paper is over." : "The listening time is over — these minutes are for checking your answers."}
                />
              </div>
            ) : null}
            {part.passage.title ? <h1 className={cn(examText, "text-center text-[22px] font-semibold leading-snug text-zinc-950")}>{part.passage.title}</h1> : null}
            {part.passage.intro ? <p className={cn(examText, "mt-4 text-[16px] italic leading-relaxed text-zinc-700")}>{part.passage.intro}</p> : null}

            {part.layout === "texts" ? (
              <div className="mt-5 space-y-3">
                {part.passage.paragraphs.map((paragraph, index) => (
                  <div key={index} className="rounded-xl bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
                    {paragraph.label ? <p className="mb-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-zinc-400">{paragraph.label}</p> : null}
                    <p className={cn(examText, "text-[16px] leading-[1.75] text-zinc-900")}>{paragraphBody(paragraph)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {part.passage.paragraphs.map((paragraph, index) => (
                  <p key={index} className={cn(examText, "text-[16px] leading-[1.8] text-zinc-900")}>
                    {paragraph.label ? <span className="mr-2 font-sans text-sm font-semibold text-zinc-400">{paragraph.label}</span> : null}
                    {paragraphBody(paragraph)}
                  </p>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="overflow-y-auto bg-zinc-50/60 px-8 py-7 lg:max-h-[calc(100vh-6.25rem)]">
          <div className="mx-auto max-w-[68ch]">
            {/* The part's own instruction, but only when no group carries
                one. A group's instruction names its question range, so when
                both were shown the candidate read the same thing twice:
                "Read the text below and complete the gaps in questions 1-6"
                directly above "For questions 1-6, complete the gaps in the
                text". The group's is the one that has to stay, because a
                part with two groups needs one line per range. */}
            {part.instruction && !part.groups.some((g) => g.instruction) ? (
              <p className="mb-5 text-sm font-medium leading-relaxed text-zinc-700">{part.instruction}</p>
            ) : null}

            {part.options ? (
              <div className="mb-6 rounded-xl bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
                {part.optionsTitle ? <p className="mb-2 text-sm font-semibold text-zinc-950">{part.optionsTitle}</p> : null}
                <ul className="space-y-1 text-[14px] text-zinc-800">
                  {part.options.map((option) => (
                    <li key={option.letter} className="flex gap-2.5">
                      <span className="w-4 shrink-0 font-semibold text-zinc-500">{option.letter}</span>
                      <span>{option.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {part.groups.map((group, index) => (
              <div key={index} className="mb-6 rounded-xl bg-white px-5 py-2 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08] last:mb-0">
                {group.instruction ? <p className="border-b border-zinc-950/[0.06] py-3 text-[13px] font-semibold leading-relaxed text-zinc-950">{group.instruction}</p> : null}
                <div className="divide-y divide-zinc-950/[0.06]">{group.questions.map((question) => renderQuestion(part, question))}</div>
              </div>
            ))}

            {!isLast ? (
              <button type="button" onClick={() => setPartIndex(partIndex + 1)} className={cn(backButton, "mt-6")}>
                Next part<ArrowRight className="size-4" />
              </button>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
