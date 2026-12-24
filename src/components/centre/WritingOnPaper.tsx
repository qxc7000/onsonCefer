"use client";

// Writing at the centre: the tasks on screen, the answers on paper.
// Nothing is typed. The clock runs for the section's time; when the candidate
// hands in (or time runs out) `onFinish` is called once. The operator later
// uploads the photographed pages, and the Writing teacher marks them in
// /admin/mark/writing.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PenLine } from "lucide-react";
import { cn } from "@/components/admin/ui";
import {
  ConfirmFinish,
  ExamBar,
  ExamCover,
  HandingIn,
  enterFullscreen,
  examText,
  leaveFullscreen,
  submitButton,
  useExamClock,
  useLeaveFullscreenOnUnmount,
} from "@/components/exam/shell";
import { sectionOf, specFor, wordGuidance } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";
import { useT } from "@/lib/i18n/client";

export function WritingOnPaper({
  paper,
  onFinish,
  candidate,
  resume,
  secondsLeft,
  atHome = false,
  onExpired,
}: {
  paper: ReadingPaper;
  onFinish: () => void | Promise<void>;
  /** The student's name, shown in the top bar. */
  candidate?: string;
  /**
   * Sat at home rather than at the centre.
   *
   * The paper is the same and the clock is the same; what changes is what
   * happens at the end. At the centre they hand the sheets to the desk;
   * at home they photograph them, so the closing words have to say so.
   */
  atHome?: boolean;
  /** The clock when resuming at home, where there is no resume object. */
  secondsLeft?: number;
  /**
   * Picking the section up again. Nothing is typed here, so only the clock
   * has to survive — and it comes from the server, not the browser.
   */
  resume?: { secondsLeft: number; expired: boolean };
  /** The time ran out while they were away: hand in and move on. */
  onExpired?: () => void | Promise<void>;
}) {
  const t = useT();
  const section = useMemo(() => sectionOf(specFor(paper.exam), "writing"), [paper.exam]);
  const tasks = section?.writingTasks ?? [];
  // Straight back to the tasks when resuming: a cover sheet with the clock
  // already running would be misleading.
  const [phase, setPhase] = useState<"ready" | "running" | "done">(resume ? "running" : "ready");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const sent = useRef(false);

  const finish = useCallback(async () => {
    setConfirming(false);
    setPhase("done");
    void leaveFullscreen();
    if (sent.current) return;
    sent.current = true;
    try {
      setError(null);
      await onFinish();
    } catch (e) {
      sent.current = false;
      setError(e instanceof Error ? e.message : "This didn't save.");
    }
  }, [onFinish]);

  const [remaining] = useExamClock(resume?.secondsLeft ?? secondsLeft ?? paper.seconds, phase === "running", finish);

  // Already over when the page loaded. Hand in and move on rather than
  // sitting on a dead screen.
  const expired = resume?.expired ?? false;
  useEffect(() => {
    if (!expired || !onExpired) return;
    void onExpired();
  }, [expired, onExpired]);
  useLeaveFullscreenOnUnmount();
  const cancel = useCallback(() => setConfirming(false), []);

  if (phase === "ready") {
    return (
      <ExamCover
        section="Writing"
        title={t.runner.writingTitle}
        candidate={candidate}
        rows={[
          { label: t.runner.tasks, value: tasks.map((x) => x.task).join(" · ") || String(paper.parts.length) },
          { label: t.runner.time, value: t.runner.minutes(Math.round(paper.seconds / 60)) },
          { label: t.runner.youWrite, value: t.runner.onPaper },
        ]}
        blurb={
          <>
            The tasks are shown on this screen. Write your answers by hand on the paper you were given, with your{" "}
            <b className="font-semibold text-zinc-900">full name at the top of every page</b>.
          </>
        }
        startLabel={t.runner.startWriting}
        onStart={() => {
          void enterFullscreen();
          setPhase("running");
        }}
        note={
          atHome
            ? "The clock starts now. When time runs out, stop writing and photograph your pages."
            : "The clock starts now. When time runs out, stop writing and hand your paper to the desk."
        }
      />
    );
  }

  if (phase === "done") {
    return <HandingIn title={t.runner.finishingWriting} error={error} onRetry={() => void finish()} />;
  }

  const go = (i: number) => {
    setActive(i);
    document.getElementById(`task-${i}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50/60 font-sans text-zinc-900 antialiased">
      <ExamBar
        section="Writing"
        detail="On paper"
        candidate={candidate}
        remaining={remaining}
        action={
          <button type="button" onClick={() => setConfirming(true)} className={submitButton}>
            I&apos;ve finished
          </button>
        }
      />

      <div className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-6 py-8 lg:grid-cols-[200px_1fr]">
        {/* task list: jump between tasks */}
        <aside className="lg:sticky lg:top-[88px] lg:self-start">
          <nav aria-label={t.runner.tasks} className="flex gap-1.5 lg:flex-col">
            {paper.parts.map((part, i) => {
              const shape = tasks[i];
              const on = active === i;
              return (
                <button
                  key={part.part}
                  type="button"
                  onClick={() => go(i)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-blue-500/40",
                    on ? "bg-white font-medium text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-zinc-950/10" : "text-zinc-600 hover:bg-zinc-100",
                  )}
                >
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                      on ? "bg-zinc-950 text-white" : "bg-zinc-200/70 text-zinc-700",
                    )}
                  >
                    {shape?.task ?? part.part}
                  </span>
                  <span className="hidden truncate sm:inline">{shape?.name ?? part.passage.title ?? `Task ${part.part}`}</span>
                </button>
              );
            })}
          </nav>
          <div className="mt-4 hidden items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] leading-snug text-amber-900 ring-1 ring-inset ring-amber-600/20 lg:flex">
            <PenLine className="mt-0.5 size-4 shrink-0" />
            <p>
              Write on paper. Put your <b className="font-semibold">full name on every page</b>.
            </p>
          </div>
        </aside>

        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-inset ring-amber-600/20 lg:hidden">
            <PenLine className="mt-0.5 size-4 shrink-0" />
            <p>
              Write on the paper you were given. Nothing is typed here. Put your <b className="font-semibold">full name on every page</b>.
            </p>
          </div>

          {paper.parts.map((part, i) => {
            const shape = tasks[i];
            return (
              <article
                id={`task-${i}`}
                key={part.part}
                className="scroll-mt-[88px] overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]"
              >
                <div className="flex flex-wrap items-center gap-3 border-b border-zinc-950/[0.06] bg-zinc-50/60 px-6 py-3">
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
                    Task {shape?.task ?? part.part}
                  </span>
                  <span className="text-sm font-medium text-zinc-900">{shape?.name ?? part.passage.title}</span>
                  <span className="flex-1" />
                  {shape ? (
                    <span className="rounded-md bg-white px-2 py-0.5 text-[12px] font-medium tabular-nums text-zinc-600 ring-1 ring-inset ring-zinc-950/10">
                      {wordGuidance(shape)}
                    </span>
                  ) : null}
                </div>
                <div className="px-6 py-6">
                  {part.instruction ? <p className="mb-3 text-sm font-medium text-zinc-600">{part.instruction}</p> : null}
                  {part.passage.intro ? (
                    <p className={cn(examText, "mb-3 text-[17px] italic leading-relaxed text-zinc-700")}>{part.passage.intro}</p>
                  ) : null}
                  {part.writing?.imageId ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
                    <img
                      src={`/api/media/${part.writing.imageId}`}
                      alt="The picture this task refers to"
                      className="mb-4 w-full rounded-lg ring-1 ring-zinc-950/10"
                    />
                  ) : null}
                  <div className="space-y-3">
                    {part.passage.paragraphs.map((paragraph, index) => (
                      <p key={index} className={cn(examText, "text-[17.5px] leading-[1.75] text-zinc-900")}>
                        {paragraph.label ? <span className="mr-2 font-sans text-sm font-semibold text-zinc-400">{paragraph.label}</span> : null}
                        {paragraph.text}
                      </p>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <ConfirmFinish
        open={confirming}
        title={t.runner.finishedWriting}
        text={
          <>
            {atHome
              ? "Check your name is on every page, then photograph them."
              : "Check your name is on every page, then hand your paper to the desk."}
            <span className="mt-2 block font-medium text-zinc-700">{t.runner.noRefunds}</span>
          </>
        }
        cancelLabel={t.runner.keepWriting}
        confirmLabel="Yes, I'm done"
        onCancel={cancel}
        onConfirm={() => void finish()}
      />
    </div>
  );
}
