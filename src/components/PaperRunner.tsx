"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { AudioPart } from "@/components/exam/AudioPart";
import { HandInWarning } from "@/components/exam/HandInWarning";
import { SpeakerTest } from "@/components/exam/SpeakerTest";
import {
  ExamBar,
  ExamCover,
  HandingIn,
  PreviewBadge,
  QuestionNav,
  backButton,
  enterFullscreen,
  examText,
  leaveFullscreen,
  submitButton,
} from "@/components/exam/shell";
import { type AnswerSheet, type QuestionResult, gradePaper } from "@/lib/exam/grade";
import { openingClock } from "@/lib/exam/clock";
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
 * Listening and Reading.
 *
 * Layout, as in the computer-based exam: the text (and the recording) on the
 * left, the questions on the right, the question bar along the bottom. A part
 * whose questions are all gaps inside the text gets one centred column.
 *
 * Modes: `centre` on the centre PCs (no result is ever shown; `onFinish` gets
 * the count once), `preview` in the admin (no cover, no clock, nothing saved),
 * neither = practice with marking shown.
 *
 * "transfer" is the Listening paper's extra minutes: the audio is over,
 * nothing more can be played, and the candidate checks their answers.
 */
type Phase = "ready" | "running" | "transfer" | "done";

export type CentreFinish = { correct: number; total: number; sheet: AnswerSheet };

function Outcome({ outcome }: { outcome: QuestionResult }) {
  const t = useT();
  if (outcome.correct) {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-blue-700">
        <Check className="size-3.5" />
        {t.runner.correctWord}
      </p>
    );
  }
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-red-700">
      <X className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {outcome.givenLabel === undefined ? t.runner.notAnswered : t.runner.incorrectYouWrote(outcome.givenLabel)} — {t.runner.correctAnswerIs}{" "}
        {outcome.expectedLabel}
      </span>
    </p>
  );
}

/** A gap inside the text is answered in the text; everything else on the right. */
const answeredInText = (q: Question) => q.kind === "gap" && !q.sentence;

export function PaperRunner({
  paper,
  preview,
  centre,
  candidate,
  resume,
  totalSeconds,
  catchUp,
  onProgress,
}: {
  paper: ReadingPaper;
  /**
   * Admin preview: the same page a candidate sees, with the exam machinery
   * off. `backTo` is omitted when the editor renders this inline, because
   * its own Edit/Preview toggle is the way back.
   */
  preview?: { backTo?: string; backLabel?: string };
  /** Centre PCs: hide all marking from the candidate and hand the count back. */
  centre?: {
    onFinish: (result: CentreFinish) => void | Promise<void>;
    /** The clock had already run out when the page loaded. Hand in what was saved. */
    onExpired?: () => void | Promise<void>;
  };
  /** The student's name, shown in the top bar on the centre PCs. */
  candidate?: string;
  /**
   * An attempt being picked up again. The clock comes from the server, so a
   * reload cannot reset it; the answers and plays come from whichever of
   * localStorage and the server copy was written last.
   */
  resume?: {
    secondsLeft: number;
    expired: boolean;
    sheet: Record<string, string>;
    plays: Record<string, number>;
    partIndex: number;
  };
  /**
   * The whole section as the server reckons it, transfer window included.
   * Given wherever the clock is real, so the browser spends the server's
   * budget rather than one of its own. Left out in previews and the free
   * sample, where nothing is being timed against a sitting.
   */
  totalSeconds?: number;
  /**
   * The browser's own copy, which can be newer than the server's. Arrives
   * after mount, because reading localStorage during render would make the
   * server and the browser paint different things.
   */
  catchUp?: { sheet: Record<string, string>; plays: Record<string, number>; partIndex: number } | null;
  /** Called whenever anything worth saving changes. */
  onProgress?: (p: { sheet: Record<string, string>; plays: Record<string, number>; partIndex: number }) => void;
}) {
  const t = useT();
  const allQuestions = useMemo(() => questionsOfPaper(paper), [paper]);
  const spec = useMemo(() => specFor(paper.exam), [paper.exam]);
  const section = useMemo(() => shapeOf(spec, paper.skill), [spec, paper.skill]);
  const listening = paper.skill === "listening";
  // The transfer window the clock on screen must obey. The spec's own
  // number is right everywhere except a scaled rehearsal, where the server
  // shortens the section and this has to follow it.
  const transferWindow =
    totalSeconds === undefined ? section.transferSeconds : Math.max(0, totalSeconds - paper.seconds);
  const opening = openingClock({ secondsLeft: resume?.secondsLeft, paperSeconds: paper.seconds, transferWindow });
  const [sheet, setSheet] = useState<AnswerSheet>(() => (resume?.sheet as AnswerSheet) ?? {});
  // Resuming goes straight back to the paper: a cover sheet asking them to
  // start again, with the clock already running, would be a lie.
  const [phase, setPhase] = useState<Phase>(preview ? "running" : resume ? opening.phase : "ready");
  const [remaining, setRemaining] = useState(resume ? opening.remaining : paper.seconds);
  const [partIndex, setPartIndex] = useState(resume?.partIndex ?? 0);
  const [plays, setPlays] = useState<Record<string, number>>(() => resume?.plays ?? {});
  const [confirming, setConfirming] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);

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
        // Listening gets extra minutes to check answers.
        if (phase === "running" && transferWindow > 0) {
          setPhase("transfer");
          return transferWindow;
        }
        setPhase("done");
        void leaveFullscreen();
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, live, preview, transferWindow]);

  useEffect(() => () => void leaveFullscreen(), []);

  // Apply the browser's copy once, if it turned out to be newer than what
  // the server had. Answers only ever grow during a section, so this can
  // restore work without ever taking any away.
  const applied = useRef(false);
  useEffect(() => {
    if (!catchUp || applied.current) return;
    applied.current = true;
    setSheet((s) => ({ ...catchUp.sheet, ...s }));
    setPlays((p) => ({ ...catchUp.plays, ...p }));
    setPartIndex((i) => (i === 0 ? catchUp.partIndex : i));
  }, [catchUp]);

  // Tell the flow whenever something worth saving changes. It writes
  // localStorage at once and the server every thirty seconds.
  useEffect(() => {
    if (preview || !onProgress) return;
    // Never report a blank state. On a reload this component mounts empty
    // for one render before the saved answers are put back, and saving
    // that would overwrite the very work we are restoring.
    const blank =
      Object.keys(sheet).length === 0 && Object.keys(plays).length === 0 && partIndex === 0;
    if (blank) return;
    onProgress({ sheet: sheet as Record<string, string>, plays, partIndex });
  }, [sheet, plays, partIndex, preview, onProgress]);

  // The clock had already run out when the page loaded — the PC slept, or
  // the tab was shut for too long. Hand in what was saved rather than
  // showing a dead exam with nought on the clock.
  const expired = resume?.expired ?? false;
  const onExpired = centre?.onExpired;
  useEffect(() => {
    if (!expired || !onExpired) return;
    void onExpired();
  }, [expired, onExpired]);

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
      setSaveError(e instanceof Error ? e.message : t.runner.notSaved);
    }
    // The dictionary is read when the failure happens, not captured as a
    // dependency: re-making this callback on a language switch would ripple
    // into the effects that drive the clock and the recorder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centre, paper, sheet]);
  useEffect(() => {
    if (!submitted || !centre || finished.current) return;
    finished.current = true;
    void finish();
  }, [submitted, centre, finish]);

  const isAnswered = useCallback(
    (n: number) => {
      const value = sheet[n];
      return value !== undefined && value.trim() !== "";
    },
    [sheet],
  );
  const answeredTotal = allQuestions.filter((q) => isAnswered(q.number)).length;

  function write(questionNumber: number, value: string) {
    if (!live) return;
    setSheet((previous) => ({ ...previous, [questionNumber]: value }));
  }

  const outcomeFor = (number: number) => result?.results.find((r) => r.question.number === number);

  /** Within a part, a lettered option may be chosen only once. */
  function takenBy(currentPart: ReadingPart, letter: string): number | undefined {
    return questionsOfPart(currentPart).find((q) => q.kind === "match" && sheet[q.number] === letter)?.number;
  }

  /* ---- question bar: jump to a part or a question ---- */
  const panes = useRef<HTMLDivElement | null>(null);
  const goToPart = useCallback(
    (index: number) => {
      if (index < 0 || index >= paper.parts.length) return;
      setPartIndex(index);
      panes.current?.querySelectorAll("[data-pane]").forEach((el) => (el.scrollTop = 0));
    },
    [paper.parts.length],
  );
  const goToQuestion = useCallback(
    (n: number) => {
      const index = paper.parts.findIndex((p) => questionsOfPart(p).some((q) => q.number === n));
      if (index === -1) return;
      setPartIndex(index);
      setFocused(n);
      // After the part has rendered: bring the question into view and put the caret in it.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const el = document.getElementById(`q-${n}`);
          if (!el) return;
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.classList.remove("ex-flash");
          void el.offsetWidth;
          el.classList.add("ex-flash");
          el.querySelector<HTMLElement>("input:not([type=radio]), select, input[type=radio]:checked, input[type=radio]")?.focus({ preventScroll: true });
        }),
      );
    },
    [paper.parts],
  );

  /*
   * Called as functions — gapInput(n) — not mounted as <GapInput n />.
   * A component declared in a render body is a new type on every render, and
   * React remounts it: the candidate typed one letter and lost the caret.
   * Calling them inlines the result, so the input keeps its focus.
   */
  function gapInput(number: number) {
    const outcome = outcomeFor(number);
    const filled = isAnswered(number);
    return (
      <span id={`q-${number}`} className="mx-0.5 inline-flex items-center gap-1 align-baseline font-sans">
        <span
          className={cn(
            "inline-flex h-[30px] items-stretch overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-inset transition-shadow focus-within:ring-2 focus-within:ring-blue-600",
            !outcome ? "ring-zinc-950/15" : outcome.correct ? "ring-blue-600" : "ring-red-500",
          )}
        >
          <span
            className={cn(
              "grid min-w-[26px] place-items-center px-1.5 text-[12px] font-semibold tabular-nums transition-colors",
              filled ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600",
            )}
          >
            {number}
          </span>
          <input
            type="text"
            value={sheet[number] ?? ""}
            disabled={submitted}
            onChange={(event) => write(number, event.target.value)}
            onFocus={() => setFocused(number)}
            aria-label={t.runner.gapN(number)}
            autoComplete="off"
            spellCheck={false}
            className="w-[11ch] bg-transparent px-2 text-center text-[15px] text-zinc-950 outline-none disabled:bg-zinc-50"
          />
        </span>
        {outcome ? (
          outcome.correct ? (
            <Check aria-label={t.runner.correct} className="size-3.5 text-blue-700" />
          ) : (
            <X aria-label={t.runner.incorrectAnswerIs(outcome.expectedLabel)} className="size-3.5 text-red-600" />
          )
        ) : null}
      </span>
    );
  }

  /** Splits a paragraph on `{n}` markers and drops an input into each gap. */
  function paragraphBody(paragraph: Paragraph) {
    const pieces = paragraph.text.split(/\{(\d+)\}/);
    return (
      <>
        {pieces.map((piece, index) =>
          index % 2 === 1 ? <Fragment key={index}>{gapInput(Number(piece))}</Fragment> : <span key={index}>{piece}</span>,
        )}
      </>
    );
  }

  const qNum = (n: number) => (
    <span
      className={cn(
        "mr-2.5 inline-grid h-6 min-w-6 place-items-center rounded-md px-1.5 align-[1px] text-xs font-semibold tabular-nums transition-colors",
        isAnswered(n) ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700",
      )}
    >
      {n}
    </span>
  );

  function renderQuestion(currentPart: ReadingPart, question: Question) {
    const given = sheet[question.number];
    const outcome = outcomeFor(question.number);

    // Gaps inside the passage are answered there; here only their marking, once handed in.
    if (answeredInText(question)) {
      if (!outcome) return null;
      return (
        <div key={question.number} className="py-3.5">
          <p className="text-[15px]">
            {qNum(question.number)}
            {outcome.givenLabel ?? "—"}
          </p>
          <Outcome outcome={outcome} />
        </div>
      );
    }

    if (question.kind === "gap") {
      const pieces = (question.sentence ?? "").split(/\{(\d+)\}/);
      return (
        <div key={question.number} className="py-3.5">
          <p className="text-[15px] leading-9 text-zinc-900">
            {pieces.map((piece, index) =>
              index % 2 === 1 ? <Fragment key={index}>{gapInput(Number(piece))}</Fragment> : <span key={index}>{piece}</span>,
            )}
          </p>
          {outcome ? <Outcome outcome={outcome} /> : null}
        </div>
      );
    }

    if (question.kind === "match") {
      return (
        <div key={question.number} id={`q-${question.number}`} className="py-3.5">
          <div className="flex items-center gap-3">
            <label className="flex-1 text-[15px] leading-relaxed text-zinc-900" htmlFor={`q${question.number}`}>
              {qNum(question.number)}
              {question.label}
            </label>
            <div className="relative shrink-0">
              <select
                id={`q${question.number}`}
                value={given ?? ""}
                disabled={submitted}
                onChange={(event) => write(question.number, event.target.value)}
                onFocus={() => setFocused(question.number)}
                className={cn(
                  "h-9 w-[76px] appearance-none rounded-lg pl-3 pr-8 text-sm font-semibold shadow-[0_1px_2px_rgb(15_23_42/0.04)] outline-none ring-1 ring-inset transition-colors focus:ring-2 focus:ring-blue-600 disabled:bg-zinc-50",
                  given ? "bg-zinc-900 text-white ring-zinc-900" : "bg-white text-zinc-950 ring-zinc-950/15",
                )}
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
              <span
                className={cn(
                  "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px]",
                  given ? "text-white/70" : "text-zinc-400",
                )}
              >
                ▼
              </span>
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
    const inline = question.kind === "trueFalse";

    return (
      <div
        key={question.number}
        id={`q-${question.number}`}
        className="py-3.5"
        role="radiogroup"
        aria-labelledby={`q${question.number}-label`}
      >
        <p id={`q${question.number}-label`} className="mb-3 text-[15px] leading-relaxed text-zinc-900">
          {qNum(question.number)}
          {question.prompt}
        </p>
        <div className={inline ? "flex flex-wrap gap-2" : "grid gap-1.5"}>
          {options.map((option) => {
            const on = given === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "group relative flex items-start gap-3 rounded-lg px-3 py-2.5 text-[14px] leading-snug ring-1 ring-inset transition-[background-color,box-shadow,color] duration-150",
                  submitted ? "cursor-default" : "cursor-pointer",
                  on ? "bg-blue-50 text-zinc-950 ring-2 ring-blue-600" : "bg-white text-zinc-700 ring-zinc-950/10 hover:bg-zinc-50 hover:ring-zinc-950/20",
                  inline && "py-2",
                )}
              >
                <input
                  type="radio"
                  name={`q${question.number}`}
                  value={option.value}
                  checked={on}
                  disabled={submitted}
                  onChange={() => write(question.number, option.value)}
                  onFocus={() => setFocused(question.number)}
                  className="peer sr-only"
                />
                {/* the visible radio */}
                <span
                  aria-hidden
                  className={cn(
                    "mt-px grid size-[18px] shrink-0 place-items-center rounded-full ring-1 ring-inset transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600",
                    on ? "bg-blue-600 ring-blue-600" : "bg-white ring-zinc-950/25",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full bg-white transition-transform duration-150", on ? "scale-100" : "scale-0")} />
                </span>
                {option.letter ? <span className={cn("font-semibold", on ? "text-blue-700" : "text-zinc-400")}>{option.letter}</span> : null}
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
        candidate={candidate}
        rows={[
          { label: t.runner.parts, value: String(paper.parts.length) },
          { label: t.runner.questions, value: String(allQuestions.length) },
          {
            label: t.runner.time,
            value:
              transferWindow > 0
                ? t.runner.minutesPlus(Math.round(paper.seconds / 60), Math.round(transferWindow / 60))
                : t.runner.minutes(Math.round(paper.seconds / 60)),
          },
        ]}
        blurb={
          listening
            ? t.runner.listeningBlurb(
                section.audioPlays === 1
                  ? t.runner.playsOnce
                  : section.audioPlays === 2
                    ? t.runner.playsTwice
                    : t.runner.playsTimes(section.audioPlays),
                Math.round(transferWindow / 60),
              )
            : t.runner.blurb(Math.round(paper.seconds / 60), paper.parts.length)
        }
        extra={listening ? <SpeakerTest /> : undefined}
        onStart={() => void start()}
        startLabel={t.runner.start(section.name)}
        note={t.runner.startNote}
      />
    );
  }

  // ---- centre: handed in ---------------------------------------------------
  if (submitted && centre) {
    return (
      <HandingIn
        title={t.runner.handingIn(section.name)}
        sub={t.runner.answeredOf(answeredTotal, allQuestions.length)}
        error={saveError}
        onRetry={() => void finish()}
      />
    );
  }

  // What the right-hand column holds for this part.
  const partQuestions = questionsOfPart(part);
  const rightQuestions = partQuestions.filter((q) => !answeredInText(q));
  const twoColumns = rightQuestions.length > 0 || Boolean(part.options) || Boolean(result);
  const first = partQuestions[0]?.number;
  const lastQ = partQuestions[partQuestions.length - 1]?.number;
  const range = first === undefined ? "" : first === lastQ ? t.runner.questionN(first) : t.runner.questionsRange(first, lastQ);
  // A part-level instruction only when no group carries its own (they say the same thing).
  const groupsHaveInstructions = part.groups.some((g) => Boolean(g.instruction));
  const partInstruction = part.instruction && !groupsHaveInstructions ? part.instruction : null;

  const navParts = paper.parts.map((p) => ({ label: t.runner.partN(p.part), numbers: questionsOfPart(p).map((q) => q.number) }));

  const text = (
    <div className="mx-auto max-w-[68ch]">
      {part.audio ? (
        <div className="mb-7">
          <AudioPart
            key={part.part}
            src={`/api/media/${part.audio.id}`}
            plays={section.audioPlays}
            used={plays[String(part.part)] ?? 0}
            onUsed={(n) => setPlays((p) => ({ ...p, [String(part.part)]: n }))}
            seconds={part.audio.seconds}
            locked={phase !== "running"}
            lockedReason={submitted ? t.runner.paperOver : t.runner.transferTime}
          />
        </div>
      ) : null}
      {part.passage.title ? (
        <h1 className={cn(examText, "text-center text-[23px] font-semibold leading-snug text-zinc-950")}>{part.passage.title}</h1>
      ) : null}
      {part.passage.intro ? <p className={cn(examText, "mt-4 text-[16px] italic leading-relaxed text-zinc-700")}>{part.passage.intro}</p> : null}

      {part.layout === "texts" ? (
        <div className="mt-5 space-y-3">
          {part.passage.paragraphs.map((paragraph, index) => (
            <div key={index} className="rounded-xl bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
              {paragraph.label ? (
                <p className="mb-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-zinc-400">{paragraph.label}</p>
              ) : null}
              <p className={cn(examText, "text-[16.5px] leading-[1.75] text-zinc-900")}>{paragraphBody(paragraph)}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {part.passage.paragraphs.map((paragraph, index) => (
            <p key={index} className={cn(examText, "text-[16.5px] leading-[1.85] text-zinc-900")}>
              {paragraph.label ? (
                <span className="mr-2 inline-grid size-6 place-items-center rounded-md bg-zinc-100 font-sans text-[12px] font-semibold text-zinc-600">
                  {paragraph.label}
                </span>
              ) : null}
              {paragraphBody(paragraph)}
            </p>
          ))}
        </div>
      )}
    </div>
  );

  const instructions = (
    <div className="mb-5">
      <p className="text-[13px] font-semibold tabular-nums text-blue-600">{range}</p>
      {partInstruction ? <p className="mt-1.5 text-[14px] font-medium leading-relaxed text-zinc-700">{partInstruction}</p> : null}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-white font-sans text-zinc-900 antialiased lg:h-dvh lg:overflow-hidden">
      <ExamBar
        section={centre ? section.name : paper.title}
        detail={`${t.runner.partN(part.part)} · ${t.runner.answeredOf(answeredTotal, allQuestions.length)}`}
        candidate={candidate}
        remaining={!submitted && !preview ? remaining : null}
        clockLabel={phase === "transfer" ? t.runner.checking : undefined}
        badge={preview ? <PreviewBadge /> : null}
        action={
          preview ? (
            preview.backTo ? (
              <Link href={preview.backTo} target="_top" className={backButton}>
                {preview.backLabel ?? t.runner.backToPaper}
              </Link>
            ) : null
          ) : submitted ? (
            <Link href={sectionPath(paper.exam, paper.skill)} className={backButton}>
              {t.runner.back}
            </Link>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className={submitButton}>
              {t.runner.finish(section.name)}
            </button>
          )
        }
      />

      {/* The count is the point: handing in three of thirty-five by
          mistake costs the whole test, and there are no refunds. */}
      <HandInWarning
        open={confirming}
        answered={answeredTotal}
        total={allQuestions.length}
        onBack={() => setConfirming(false)}
        onHandIn={submit}
      />

      {result ? (
        <div className="shrink-0 border-b border-zinc-950/[0.06] bg-zinc-50/70 px-5 py-4">
          <p className="flex flex-wrap items-center gap-3 text-lg font-semibold text-zinc-950">
            {t.runner.correctOf(result.score, result.total)}
            {result.band ? (
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-sm font-medium text-blue-700 ring-1 ring-inset ring-blue-600/15">
                {result.band.label}
              </span>
            ) : null}
          </p>
          <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-zinc-500">
            {result.band ? (
              <>
                {result.band.from}–{result.band.to} correct corresponds to {result.band.label}
                {result.band.reported ? ` (${result.band.reported} reported)` : ""}. {result.bandCaveat}
              </>
            ) : (
              <>{t.runner.noConversion}</>
            )}
          </p>
        </div>
      ) : null}

      {phase === "transfer" ? (
        <div className="shrink-0 border-b border-amber-600/15 bg-amber-50 px-5 py-2.5 text-sm text-amber-900">
          <span className="font-semibold">{t.runner.recordingsOver}</span>{" "}
          {t.runner.transferBanner(Math.round(transferWindow / 60))}
        </div>
      ) : null}

      <div ref={panes} key={part.part} className="ex-swap flex flex-1 flex-col lg:min-h-0">
        {twoColumns ? (
          <div className="flex flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-2">
            <section data-pane className="overflow-y-auto px-6 py-8 sm:px-10 lg:border-r lg:border-zinc-950/[0.06]">
              {text}
            </section>
            <section data-pane className="overflow-y-auto bg-zinc-50/70 px-6 py-8 sm:px-8">
              <div className="mx-auto max-w-[64ch]">
                {instructions}

                {part.options ? (
                  <div className="mb-5 rounded-xl bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
                    {part.optionsTitle ? <p className="mb-2.5 text-sm font-semibold text-zinc-950">{part.optionsTitle}</p> : null}
                    <ul className="space-y-1.5 text-[14px] text-zinc-800">
                      {part.options.map((option) => {
                        const usedBy = takenBy(part, option.letter);
                        return (
                          <li key={option.letter} className={cn("flex gap-3 transition-opacity", usedBy !== undefined && "opacity-45")}>
                            <span className="grid size-5 shrink-0 place-items-center rounded bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                              {option.letter}
                            </span>
                            <span className={cn(usedBy !== undefined && "line-through decoration-zinc-400")}>{option.text}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}

                {part.groups.map((group, index) => (
                  <div
                    key={index}
                    className="mb-5 rounded-xl bg-white px-5 py-1.5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08] last:mb-0"
                  >
                    {group.instruction ? (
                      <p className="border-b border-zinc-950/[0.06] py-3 text-[13px] font-semibold leading-relaxed text-zinc-950">
                        {group.instruction}
                      </p>
                    ) : null}
                    <div className="divide-y divide-zinc-950/[0.06]">{group.questions.map((question) => renderQuestion(part, question))}</div>
                  </div>
                ))}

                {rightQuestions.length === 0 && !result ? (
                  <p className="rounded-xl bg-white px-5 py-4 text-sm text-zinc-500 ring-1 ring-zinc-950/[0.08]">
                    {t.runner.writeInGaps}
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        ) : (
          // Every question of this part is a gap in the text: one centred column.
          <section data-pane className="flex-1 overflow-y-auto px-6 py-8 sm:px-10 lg:min-h-0">
            <div className="mx-auto max-w-[68ch]">
              <div className="mb-7 rounded-xl bg-zinc-50 px-5 py-4 ring-1 ring-inset ring-zinc-950/[0.06]">
                <p className="text-[13px] font-semibold tabular-nums text-blue-600">{range}</p>
                {part.groups.map((g, i) =>
                  g.instruction ? (
                    <p key={i} className="mt-1 text-[14px] font-medium leading-relaxed text-zinc-800">
                      {g.instruction}
                    </p>
                  ) : null,
                )}
                {partInstruction ? <p className="mt-1 text-[14px] font-medium leading-relaxed text-zinc-800">{partInstruction}</p> : null}
              </div>
              {text}
            </div>
          </section>
        )}
      </div>

      <QuestionNav
        parts={navParts}
        current={partIndex}
        focused={focused}
        isAnswered={isAnswered}
        onPart={goToPart}
        onQuestion={goToQuestion}
        onFinish={!submitted && !preview ? () => setConfirming(true) : undefined}
        finishLabel={t.runner.finish(section.name)}
      />
    </div>
  );
}
