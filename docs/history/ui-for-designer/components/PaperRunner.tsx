"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AudioPart } from "@/components/exam/AudioPart";
import { SpeakerTest } from "@/components/exam/SpeakerTest";
import {
  ExamCover,
  enterFullscreen,
  formatClock,
  leaveFullscreen,
} from "@/components/exam/shell";
import {
  type AnswerSheet,
  type QuestionResult,
  gradePaper,
} from "@/lib/exam/grade";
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
 * "transfer" is the Listening paper's extra ten minutes: the audio is over,
 * nothing more can be played, and the candidate copies their answers across.
 * Reading has no such phase and goes straight from running to done.
 */
type Phase = "ready" | "running" | "transfer" | "done";

function Outcome({ outcome }: { outcome: QuestionResult }) {
  if (outcome.correct) {
    return (
      <p className="mt-1 text-[13px] font-semibold text-green-800">
        <span aria-hidden="true">{"\u2713"} </span>Correct
      </p>
    );
  }
  return (
    <p className="mt-1 text-[13px] font-semibold text-red-700">
      <span aria-hidden="true">{"\u2717"} </span>
      {outcome.givenLabel === undefined
        ? "Not answered"
        : `Incorrect (you wrote "${outcome.givenLabel}")`}{" "}
      — correct answer: {outcome.expectedLabel}
    </p>
  );
}

export function PaperRunner({
  paper,
  preview,
}: {
  paper: ReadingPaper;
  /**
   * Admin preview: the same page a candidate sees, with the exam machinery
   * off. No cover sheet, no fullscreen, no clock, nothing submitted. It is
   * the real component rather than a copy of it, so what you check here is
   * exactly what they will sit. `backTo` is where the Back button returns.
   */
  preview?: { backTo: string };
}) {
  const allQuestions = useMemo(() => questionsOfPaper(paper), [paper]);
  // Wording and band table come from the paper's own exam, so an IELTS paper
  // prints "Not Given" where a multilevel one prints "No Information".
  const spec = useMemo(() => specFor(paper.exam), [paper.exam]);
  // The section decides how many plays a recording gets, whether there is
  // transfer time at the end, and what the band table is.
  const section = useMemo(() => shapeOf(spec, paper.skill), [spec, paper.skill]);
  const listening = paper.skill === "listening";
  const [sheet, setSheet] = useState<AnswerSheet>({});
  const [phase, setPhase] = useState<Phase>(preview ? "running" : "ready");
  const [remaining, setRemaining] = useState(paper.seconds);
  const [partIndex, setPartIndex] = useState(0);

  const submitted = phase === "done";
  // Answers can still be written during the transfer minutes; only the audio
  // stops. So "live" is wider than "running".
  const live = phase === "running" || phase === "transfer";
  const part = paper.parts[partIndex];

  const start = useCallback(async () => {
    await enterFullscreen();
    setPhase("running");
  }, []);

  const submit = useCallback(() => {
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

        // Listening is not over when the audio is: the official paper gives
        // ten more minutes to copy answers across. Reading has none, so it
        // goes straight in.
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

  // Leaving the page mid-paper should not strand the browser in fullscreen.
  useEffect(() => () => void leaveFullscreen(), []);

  const result = useMemo(
    () => (submitted ? gradePaper(paper, sheet) : null),
    [submitted, sheet, paper],
  );

  const answered = (q: Question) => {
    const value = sheet[q.number];
    return value !== undefined && value.trim() !== "";
  };
  const answeredTotal = allQuestions.filter(answered).length;

  function write(questionNumber: number, value: string) {
    if (!live) return;
    setSheet((previous) => ({ ...previous, [questionNumber]: value }));
  }

  const outcomeFor = (number: number) =>
    result?.results.find((r) => r.question.number === number);

  /** Within a part, a lettered option may be chosen only once. */
  function takenBy(currentPart: ReadingPart, letter: string): number | undefined {
    const hit = questionsOfPart(currentPart).find(
      (q) => q.kind === "match" && sheet[q.number] === letter,
    );
    return hit?.number;
  }

  function GapInput({ number }: { number: number }) {
    const outcome = outcomeFor(number);
    const state = !outcome
      ? "border-field"
      : outcome.correct
        ? "border-green-700 text-green-800"
        : "border-red-600 text-red-700";

    return (
      <span className="inline-flex items-baseline gap-1 align-baseline">
        <span className="text-[12px] font-semibold text-muted">
          ({number})
        </span>
        <input
          type="text"
          value={sheet[number] ?? ""}
          disabled={submitted}
          onChange={(event) => write(number, event.target.value)}
          aria-label={`Gap ${number}`}
          autoComplete="off"
          spellCheck={false}
          className={`w-[9ch] rounded-md border-b-2 bg-tint px-1.5 py-0.5 text-center text-[14px] ${state}`}
        />
        {/*
         * A mark as well as a colour. Red-green colour deficiency affects
         * roughly one man in twelve, and a green border against a red one is
         * the only difference these inputs would otherwise carry.
         */}
        {outcome && (
          <span
            aria-hidden="true"
            className={`text-[13px] font-bold ${
              outcome.correct ? "text-green-800" : "text-red-700"
            }`}
          >
            {outcome.correct ? "\u2713" : "\u2717"}
          </span>
        )}
        {outcome && (
          <span className="sr-only">
            {outcome.correct
              ? " correct"
              : ` incorrect, the answer is ${outcome.expectedLabel}`}
          </span>
        )}
      </span>
    );
  }

  /** Splits a paragraph on `{n}` markers and drops an input into each gap. */
  function ParagraphBody({ paragraph }: { paragraph: Paragraph }) {
    const pieces = paragraph.text.split(/\{(\d+)\}/);
    return (
      <>
        {pieces.map((piece, index) =>
          index % 2 === 1 ? (
            <GapInput key={index} number={Number(piece)} />
          ) : (
            <span key={index}>{piece}</span>
          ),
        )}
      </>
    );
  }

  function renderQuestion(currentPart: ReadingPart, question: Question) {
    const given = sheet[question.number];
    const outcome = outcomeFor(question.number);

    // Gaps inside the passage are answered there, not here. Before submitting
    // there is nothing to show; afterwards, the marking.
    if (question.kind === "gap" && !question.sentence) {
      if (!outcome) return null;
      return (
        <div key={question.number} className="mb-3">
          <p className="text-[14px]">
            <span className="font-semibold">{question.number}.</span>{" "}
            {outcome.givenLabel ?? "—"}
          </p>
          <Outcome outcome={outcome} />
        </div>
      );
    }

    if (question.kind === "gap") {
      const pieces = (question.sentence ?? "").split(/\{(\d+)\}/);
      return (
        <div key={question.number} className="mb-5">
          <p className="text-[14px] leading-8">
            <span className="font-semibold">{question.number}.</span>{" "}
            {pieces.map((piece, index) =>
              index % 2 === 1 ? (
                <GapInput key={index} number={Number(piece)} />
              ) : (
                <span key={index}>{piece}</span>
              ),
            )}
          </p>
          {outcome && <Outcome outcome={outcome} />}
        </div>
      );
    }

    if (question.kind === "match") {
      return (
        <div key={question.number} className="mb-3">
          <div className="flex flex-wrap items-center gap-3">
            <label
              className="text-[14px]"
              htmlFor={`q${question.number}`}
            >
              <span className="font-semibold">{question.number}.</span>{" "}
              {question.label}
            </label>
            <select
              id={`q${question.number}`}
              value={given ?? ""}
              disabled={submitted}
              onChange={(event) => write(question.number, event.target.value)}
              className="max-w-full rounded-md border border-field bg-panel px-2.5 py-1.5 text-[14px] disabled:text-muted"
            >
              <option value="">— choose —</option>
              {(currentPart.options ?? []).map((option) => {
                const owner = takenBy(currentPart, option.letter);
                return (
                  <option
                    key={option.letter}
                    value={option.letter}
                    disabled={owner !== undefined && owner !== question.number}
                  >
                    {option.letter}) {option.text}
                  </option>
                );
              })}
            </select>
          </div>
          {outcome && <Outcome outcome={outcome} />}
        </div>
      );
    }

    const options =
      question.kind === "choice"
        ? question.options.map((text, index) => ({
            value: String(index),
            label: `${LETTERS[index]}) ${text}`,
          }))
        : trueFalseOptions(spec, question.variant).map((o) => ({
            value: o.value,
            label: o.label,
          }));

    return (
      <fieldset key={question.number} className="mb-5 border-0 p-0">
        <legend className="mb-1.5 text-[14px] leading-6">
          <span className="font-semibold">{question.number}.</span>{" "}
          {question.prompt}
        </legend>
        <div
          className={
            question.kind === "trueFalse"
              ? "flex flex-wrap gap-x-5 gap-y-1"
              : ""
          }
        >
          {options.map((option) => (
            <label
              key={option.value}
              className={`flex items-start gap-2 py-0.5 text-[14px] leading-6 ${
                submitted ? "cursor-default" : "cursor-pointer"
              }`}
            >
              <input
                type="radio"
                name={`q${question.number}`}
                value={option.value}
                checked={given === option.value}
                disabled={submitted}
                onChange={() => write(question.number, option.value)}
                className="mt-1.5"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {outcome && <Outcome outcome={outcome} />}
      </fieldset>
    );
  }

  // ---- cover sheet ---------------------------------------------------------
  if (phase === "ready" && !preview) {
    return (
      <ExamCover
        section={section.name}
        title={paper.title}
        rows={[
          { label: "Parts", value: String(paper.parts.length) },
          { label: "Questions", value: String(allQuestions.length) },
          {
            label: "Time allowed",
            value:
              section.transferSeconds > 0
                ? `${Math.round(paper.seconds / 60)} minutes, then ${Math.round(section.transferSeconds / 60)} to transfer answers`
                : `${Math.round(paper.seconds / 60)} minutes`,
          },
          { label: "Marks", value: "One per question" },
        ]}
        blurb={
          listening ? (
            <>
              Each recording is played{" "}
              {section.audioPlays === 1 ? "once only" : `${section.audioPlays} times`}
              , straight through, with no way to pause or rewind — the same as
              the real paper. Answer as you listen. When the recordings are
              over you get{" "}
              {Math.round(section.transferSeconds / 60)} more minutes to check
              and transfer your answers.
            </>
          ) : (
            <>
              {Math.round(paper.seconds / 60)} minutes for all{" "}
              {paper.parts.length} parts, with no extra time to transfer
              answers — the same as the real paper. Move between parts freely;
              nothing is marked until you submit.
            </>
          )
        }
        extra={listening ? <SpeakerTest /> : undefined}
        onStart={() => void start()}
        note={
          <>
            This fills the screen and starts the timer.{" "}
            {section.transferSeconds > 0
              ? "When the time runs out the paper is submitted for you."
              : "When the time runs out the paper is submitted for you."}{" "}
            Press Esc to leave fullscreen — the clock keeps running, as it
            would in the exam.
          </>
        }
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-panel/85 backdrop-blur-xl">
        <div className="flex h-12 items-center justify-between gap-3 px-4">
          {preview ? (
            <span className="flex items-center gap-2.5 text-[14.5px] font-semibold">
              {paper.title}
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold tracking-[0.05em] text-amber-900 uppercase">
                Preview
              </span>
            </span>
          ) : (
            <Link href={sectionPath(paper.exam, paper.skill)} className="text-[14.5px] font-semibold">
              {paper.title}
            </Link>
          )}
          <div className="flex items-center gap-3">
            <span className="hidden text-[13px] text-muted sm:inline">
              {answeredTotal} of {allQuestions.length} answered
            </span>
            {!submitted && !preview && (
              <span
                className={`min-w-[66px] rounded-full border border-line bg-tint px-3 py-1.5 text-center text-[13.5px] font-semibold tabular-nums ${
                  // The last five minutes, as an invigilator would warn.
                  remaining <= 300 ? "text-red-600" : ""
                }`}
              >
                {phase === "transfer" && (
                  <span className="mr-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">
                    Transfer
                  </span>
                )}
                {formatClock(remaining)}
              </span>
            )}
            {preview ? (
              <Link
                href={preview.backTo}
                className="rounded-full border border-line bg-tint px-4 py-1.5 text-[13px] font-medium transition-colors hover:border-foreground/20"
              >
                Back to editing
              </Link>
            ) : submitted ? (
              <Link
                href={sectionPath(paper.exam, paper.skill)}
                className="rounded-full border border-line bg-tint px-4 py-1.5 text-[13px] font-medium transition-colors hover:border-foreground/20"
              >
                Back
              </Link>
            ) : (
              <button
                type="button"
                onClick={submit}
                className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                Submit paper
              </button>
            )}
          </div>
        </div>

        {/* Part navigation */}
        <nav
          aria-label="Parts"
          className="flex gap-1.5 overflow-x-auto border-t border-line px-4 py-2"
        >
          {paper.parts.map((p, index) => {
            const questions = questionsOfPart(p);
            const done = questions.filter(answered).length;
            const partScore = result?.parts[index];
            return (
              <button
                key={p.part}
                type="button"
                onClick={() => setPartIndex(index)}
                aria-current={index === partIndex}
                className={`rounded-full border px-3 py-1 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  index === partIndex
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-tint hover:border-foreground/20"
                }`}
              >
                Part {p.part}
                <span
                  className={
                    index === partIndex ? "opacity-70" : "text-muted"
                  }
                >
                  {" "}
                  {partScore
                    ? `${partScore.score}/${partScore.total}`
                    : `${done}/${questions.length}`}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {result && (
        <div className="border-b border-line bg-tint px-4 py-4">
          <p className="text-[19px] font-semibold">
            {result.score} out of {result.total} correct
            {result.band && (
              <span className="ml-3 rounded-full bg-panel px-3 py-1 align-middle text-[14px] font-medium">
                {result.band.label}
              </span>
            )}
          </p>
          <p className="mt-2 max-w-3xl text-[13px] leading-6 text-muted">
            {result.band ? (
              <>
                {result.band.from}–{result.band.to} correct corresponds to{" "}
                {result.band.label}
                {result.band.reported ? ` (${result.band.reported} reported)` : ""}.{" "}
                {result.bandCaveat}
              </>
            ) : (
              // No published conversion for this section. A guessed band would
              // be worse than none, so the raw mark stands on its own.
              <>
                The exam board does not publish a conversion from a raw mark to
                a band for this section, so your mark is shown as it is.
              </>
            )}
          </p>
        </div>
      )}

      {phase === "transfer" && (
        <div className="border-b border-line bg-tint px-4 py-3">
          <p className="text-[13.5px] leading-6">
            <span className="font-semibold">The recordings are over.</span> You
            have {Math.round(section.transferSeconds / 60)} minutes to check
            and transfer your answers. Nothing can be played again.
          </p>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:gap-px lg:bg-line">
        <section className="overflow-y-auto bg-panel p-6 lg:max-h-[calc(100vh-6.1rem)]">
          <h1 className="text-center text-[16px] font-semibold tracking-wide">
            {part.passage.title}
          </h1>

          {part.audio && (
            <div className="mt-5">
              <AudioPart
                // Keyed by part, so moving between parts gives each its own
                // player rather than carrying one part's play count to the next.
                key={part.part}
                src={`/api/media/${part.audio.id}`}
                plays={section.audioPlays}
                seconds={part.audio.seconds}
                locked={phase !== "running"}
                lockedReason={
                  submitted
                    ? "The paper is over."
                    : "The listening time is over — these minutes are for transferring your answers."
                }
              />
            </div>
          )}
          {part.passage.intro && (
            <p className="mt-4 text-[14px] leading-7 italic">
              {part.passage.intro}
            </p>
          )}

          {part.layout === "texts" ? (
            <div className="mt-4 space-y-3">
              {part.passage.paragraphs.map((paragraph, index) => (
                <div
                  key={index}
                  className="rounded-site border border-line p-4"
                >
                  {paragraph.label && (
                    <p className="mb-1 text-[13px] font-semibold text-muted">
                      {paragraph.label}
                    </p>
                  )}
                  <p className="text-[14px] leading-7">
                    <ParagraphBody paragraph={paragraph} />
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {part.passage.paragraphs.map((paragraph, index) => (
                <p key={index} className="text-[14px] leading-8">
                  {paragraph.label && (
                    <span className="mr-2 font-semibold">
                      {paragraph.label}.
                    </span>
                  )}
                  <ParagraphBody paragraph={paragraph} />
                </p>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-y-auto border-t border-line bg-panel p-6 lg:max-h-[calc(100vh-6.1rem)] lg:border-t-0">
          <p className="mb-4 text-[13px] leading-6">{part.instruction}</p>

          {part.options && (
            <div className="mb-6 rounded-site border border-line bg-tint p-4">
              {part.optionsTitle && (
                <p className="mb-2 text-center text-[14px] font-semibold">
                  {part.optionsTitle}
                </p>
              )}
              <ul className="space-y-0.5 text-[14px]">
                {part.options.map((option) => (
                  <li key={option.letter}>
                    {option.letter}) {option.text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {part.groups.map((group, index) => (
            <div key={index} className="mb-8 last:mb-0">
              {group.instruction && (
                <p className="mb-4 text-[13.5px] font-semibold leading-6">
                  {group.instruction}
                </p>
              )}
              {group.questions.map((question) => renderQuestion(part, question))}
            </div>
          ))}

          {partIndex < paper.parts.length - 1 && (
            <button
              type="button"
              onClick={() => setPartIndex(partIndex + 1)}
              className="mt-6 rounded-full border border-line bg-tint px-5 py-2.5 text-[14px] font-medium transition-colors hover:border-foreground/20"
            >
              Next part →
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
