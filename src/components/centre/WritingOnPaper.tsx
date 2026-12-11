"use client";

import { useReveal } from "@/components/ui/reveal";
// Writing at the centre: the tasks on screen, the answers on paper.
// Nothing is typed. The clock runs for the section's time; when the candidate
// hands in (or time runs out) `onFinish` is called once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, PenLine } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { ExamCover, ClockPill, backButton, enterFullscreen, examText, leaveFullscreen, submitButton, useExamClock, useLeaveFullscreenOnUnmount } from "@/components/exam/shell";
import { sectionOf, specFor, wordGuidance } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";

export function WritingOnPaper({ paper, onFinish }: { paper: ReadingPaper; onFinish: () => void | Promise<void> }) {
  const section = useMemo(() => sectionOf(specFor(paper.exam), "writing"), [paper.exam]);
  const tasks = section?.writingTasks ?? [];
  const [phase, setPhase] = useState<"ready" | "running" | "done">("ready");
  const [confirming, setConfirming] = useState(false);
  const dialog = useReveal(confirming);
  const [error, setError] = useState<string | null>(null);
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

  const [remaining] = useExamClock(paper.seconds, phase === "running", finish);
  useLeaveFullscreenOnUnmount();
  useEffect(() => {
    if (!confirming) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setConfirming(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [confirming]);

  if (phase === "ready") {
    return (
      <ExamCover
        section="Writing"
        title="Writing — on paper"
        rows={[
          { label: "Tasks", value: tasks.map((t) => t.task).join(" · ") || String(paper.parts.length) },
          { label: "Time", value: `${Math.round(paper.seconds / 60)} minutes for all tasks` },
          { label: "Where you write", value: "On the paper from the desk" },
        ]}
        blurb={<>The tasks are shown on this screen. Write your answers by hand on the paper you were given, with your <b className="font-semibold text-zinc-900">full name at the top of every page</b>.</>}
        startLabel="Start Writing"
        onStart={() => {
          void enterFullscreen();
          setPhase("running");
        }}
        note="The clock starts now. When time runs out, stop writing and hand your paper to the desk."
      />
    );
  }

  if (phase === "done") {
    return (
      <div className="grid min-h-screen place-items-center bg-zinc-50/70 px-6 font-sans">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-[0_8px_24px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.08]">
          {error ? (
            <>
              <p className="text-base font-semibold text-red-700">That didn&apos;t save</p>
              <p className="mt-2 text-sm text-zinc-500">{error} Tell the desk.</p>
              <button type="button" onClick={() => void finish()} className={cn(submitButton, "mt-5 w-full")}>Try again</button>
            </>
          ) : (
            <>
              <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
              <p className="mt-3 text-base font-semibold text-zinc-950">Finishing Writing…</p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/60 font-sans text-zinc-900 antialiased">
      <header className="sticky top-0 z-10 border-b border-zinc-950/[0.08] bg-white/90 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-4 px-5">
          <span className="text-[15px] font-semibold text-zinc-950">Writing</span>
          <div className="flex items-center gap-3">
            <ClockPill remaining={remaining} />
            <button type="button" onClick={() => setConfirming(true)} className={submitButton}>I&apos;ve finished</button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        <div className="mb-6 flex items-start gap-3 rounded-xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-inset ring-amber-600/20">
          <PenLine className="mt-0.5 size-4 shrink-0" />
          <p>
            Write on the paper you were given — nothing is typed here. Put your <b className="font-semibold">full name at the top of every page</b>.
          </p>
        </div>

        <div className="space-y-5">
          {paper.parts.map((part, i) => {
            const shape = tasks[i];
            return (
              <article key={part.part} className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
                <div className="flex items-center gap-3 border-b border-zinc-950/[0.06] bg-zinc-50/60 px-6 py-3">
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">Task {shape?.task ?? part.part}</span>
                  <span className="text-sm font-medium text-zinc-900">{shape?.name ?? part.passage.title}</span>
                  <span className="flex-1" />
                  {shape ? <span className="text-[13px] tabular-nums text-zinc-500">{wordGuidance(shape)}</span> : null}
                </div>
                <div className="px-6 py-5">
                  {part.instruction ? <p className="mb-3 text-sm font-medium text-zinc-600">{part.instruction}</p> : null}
                  {part.passage.intro ? <p className={cn(examText, "mb-3 text-[17px] italic leading-relaxed text-zinc-700")}>{part.passage.intro}</p> : null}
                  {part.writing?.imageId ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
                    <img src={`/api/media/${part.writing.imageId}`} alt="The picture this task refers to" className="mb-4 w-full rounded-lg ring-1 ring-zinc-950/10" />
                  ) : null}
                  <div className="space-y-3">
                    {part.passage.paragraphs.map((paragraph, index) => (
                      <p key={index} className={cn(examText, "text-[17px] leading-[1.75] text-zinc-900")}>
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

      {dialog.rendered ? (
        <div className="ui-backdrop fixed inset-0 z-30 grid place-items-center bg-zinc-950/40 px-6" role="dialog" aria-modal="true" aria-label="Finish Writing?" {...dialog.props}>
          <div className="ui-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-[0_20px_50px_rgb(15_23_42/0.25)] ring-1 ring-zinc-950/10" data-state={dialog.props["data-state"]}>
            <p className="text-base font-semibold text-zinc-950">Finished writing?</p>
            <p className="mt-1.5 text-sm text-zinc-500">Check your name is on every page, then hand your paper to the desk.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className={cn(backButton, "flex-1")}>Keep writing</button>
              <button type="button" onClick={() => void finish()} className={cn(submitButton, "flex-1")}>Yes, I&apos;m done</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
