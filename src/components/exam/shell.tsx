"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Loader2 } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { useT } from "@/lib/i18n/client";
import { useReveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/button-styles";
import "./exam-motion.css";

/**
 * The frame every exam section shares: cover sheet, top bar, clock, finish
 * dialog, hand-in screen and the question bar. Listening, Reading, Writing
 * and Speaking all use these, so the four sections look like one exam.
 *
 * Same look as the panel and the public site: zinc neutrals, one blue, Geist
 * for the interface, Source Serif for the exam's own words.
 */

export type Phase = "ready" | "running" | "done";

export function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Minutes and seconds in words, for a duration shown before it runs. */
export function spellDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const head = minutes === 1 ? "1 minute" : `${minutes} minutes`;
  return rest === 0 ? head : `${head} ${rest}s`;
}

/**
 * Fullscreen can only be requested from a user gesture, which is why a paper
 * opens on a cover sheet. A refusal is not an error — it simply runs windowed.
 */
export async function enterFullscreen(): Promise<void> {
  const root = document.documentElement;
  if (typeof root.requestFullscreen !== "function") return;
  try {
    await root.requestFullscreen({ navigationUI: "hide" });
  } catch {
    // Denied, or already fullscreen.
  }
}

export async function leaveFullscreen(): Promise<void> {
  if (!document.fullscreenElement) return;
  try {
    await document.exitFullscreen();
  } catch {
    // Nothing useful to do if the browser refuses.
  }
}

/**
 * Counts down while `running`, and calls `onExpire` once when it reaches zero.
 * Returns the seconds left so a header can print them.
 */
export function useExamClock(
  seconds: number,
  running: boolean,
  onExpire: () => void,
): [number, (seconds: number) => void] {
  const [remaining, setRemaining] = useState(seconds);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((previous) => {
        if (previous <= 1) {
          clearInterval(id);
          onExpire();
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // onExpire is a useCallback in every caller, so this runs once per phase.
  }, [running, onExpire]);
  return [remaining, setRemaining];
}

/** Leaving the page mid-paper should not strand the browser in fullscreen. */
export function useLeaveFullscreenOnUnmount(): void {
  useEffect(() => () => void leaveFullscreen(), []);
}

/** The exam's own words are set in serif; the interface stays in Geist. */
export const examText = "[font-family:var(--font-exam),Georgia,serif]";

/* ------------------------------------------------------------------ buttons */

// One source for every button: components/ui/button-styles.ts.
export const submitButton = buttonClass("primary", "md", "px-4");
export const backButton = buttonClass("outline", "md", "px-4");

/* -------------------------------------------------------------------- clock */

/**
 * The clock. Calm until the last ten minutes (amber), then the last five (red),
 * the way an invigilator warns the room.
 */
export function ClockPill({ remaining, label }: { remaining: number; label?: string }) {
  const tone = remaining <= 300 ? "red" : remaining <= 600 ? "amber" : "calm";
  return (
    <span
      role="timer"
      aria-live="off"
      aria-label={`${formatClock(remaining)} left${label ? `, ${label}` : ""}`}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg px-3 ring-1 ring-inset transition-colors duration-500",
        tone === "red" && "bg-red-50 text-red-700 ring-red-600/20",
        tone === "amber" && "bg-amber-50 text-amber-800 ring-amber-600/20",
        tone === "calm" && "bg-white text-zinc-950 ring-zinc-950/10",
      )}
    >
      <Clock className={cn("size-4", tone === "calm" ? "text-zinc-400" : "")} />
      {label ? <span className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{label}</span> : null}
      <span className="min-w-[46px] text-[15px] font-semibold tabular-nums">{formatClock(remaining)}</span>
    </span>
  );
}

/* -------------------------------------------------------------------- brand */

/** The small mark used on every student screen. */
export function Brand({ sub }: { sub?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
        CM
      </span>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-zinc-950">CeferMock</div>
        {sub ? <div className="text-xs text-zinc-500">{sub}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ top bar */

/**
 * The bar across the top of every running section.
 * Left: the mark, the section and where you are in it. Right: who is sitting,
 * the clock, and the one action (Finish).
 */
export function ExamBar({
  section,
  detail,
  candidate,
  remaining,
  clockLabel,
  badge,
  action,
}: {
  section: string;
  /** "Part 2 of 5", "Question 3 of 8"… */
  detail?: ReactNode;
  /** The student's name, on centre PCs. */
  candidate?: string;
  /** Seconds left; null or undefined hides the clock (preview, finished). */
  remaining?: number | null;
  clockLabel?: string;
  /** e.g. the admin preview badge. */
  badge?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 shrink-0 border-b border-zinc-950/[0.08] bg-white/95 font-sans backdrop-blur-xl">
      <div className="flex h-14 items-center gap-4 px-4 sm:px-5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
          CM
        </span>
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-zinc-950">{section}</span>
          {detail ? <span className="hidden truncate text-[13px] tabular-nums text-zinc-500 sm:inline">{detail}</span> : null}
        </div>
        {badge}
        <div className="flex-1" />
        {candidate ? (
          <span className="hidden max-w-[200px] items-center gap-2 truncate text-[13px] font-medium text-zinc-600 md:flex">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-zinc-100 text-[11px] font-semibold uppercase text-zinc-600">
              {candidate.slice(0, 1)}
            </span>
            <span className="truncate">{candidate}</span>
          </span>
        ) : null}
        {typeof remaining === "number" ? <ClockPill remaining={remaining} label={clockLabel} /> : null}
        {action}
      </div>
    </header>
  );
}

/** The amber "Preview" tag shown in the admin's copy of a paper. */
export function PreviewBadge() {
  return (
    <span className="hidden rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800 ring-1 ring-inset ring-amber-600/20 sm:inline">
      Preview · answers aren&apos;t saved
    </span>
  );
}

/* -------------------------------------------------------------- cover sheet */

/** One row of the cover sheet's summary table. */
export type CoverRow = { label: string; value: string };

export function ExamCover({
  section,
  title,
  rows,
  blurb,
  onStart,
  startLabel,
  startDisabled,
  note,
  extra,
  candidate,
}: {
  /** The section's name, printed above the title. */
  section: string;
  title: string;
  rows: CoverRow[];
  /** What the paper is, in a sentence or two. */
  blurb: ReactNode;
  onStart: () => void;
  startLabel?: string;
  startDisabled?: boolean;
  /** What pressing the button does, printed under it. */
  note: ReactNode;
  /** Anything the section needs before starting — a speaker or microphone check. */
  extra?: ReactNode;
  candidate?: string;
}) {
  const t = useT();
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50/70 font-sans text-zinc-900 antialiased">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-950/[0.06] bg-white px-6">
        <Brand sub={t.runner.brandSub} />
        {candidate ? <span className="text-[13px] font-medium text-zinc-600">{candidate}</span> : null}
      </header>
      <main className="grid flex-1 place-items-center px-6 py-10">
        <div className="ui-rise w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_12px_32px_-8px_rgb(15_23_42/0.08)] ring-1 ring-zinc-950/[0.08]">
          <div className="px-8 pb-6 pt-8">
            <span className="inline-flex h-6 items-center rounded-md bg-blue-50 px-2 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/15">
              {section}
            </span>
            <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.02em] text-zinc-950">{title}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">{blurb}</p>
          </div>

          <dl className="grid border-y border-zinc-950/[0.06] bg-zinc-50/60 sm:grid-cols-3">
            {rows.map((row, i) => (
              <div
                key={row.label}
                className={cn("px-8 py-4 sm:px-6", i > 0 && "border-t border-zinc-950/[0.06] sm:border-l sm:border-t-0", i === 0 && "sm:pl-8")}
              >
                <dt className="text-[13px] text-zinc-500">{row.label}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold text-zinc-950">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="px-8 pb-8 pt-6">
            {extra}
            <button type="button" onClick={onStart} disabled={startDisabled} className={buttonClass("primary", "xl", "mt-2 w-full")}>
              {startLabel ?? t.runner.startClock}
            </button>
            <p className="mt-3 text-center text-[13px] leading-relaxed text-zinc-500">{note}</p>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------ finish dialog */

/** "Finish Reading?" — the same dialog in every section. */
export function ConfirmFinish({
  open,
  title,
  text,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  text: ReactNode;
  cancelLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  const dialog = useReveal(open);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onCancel]);

  if (!dialog.rendered) return null;
  return (
    <div
      className="ui-backdrop fixed inset-0 z-40 grid place-items-center bg-zinc-950/40 px-6 font-sans"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      {...dialog.props}
    >
      <div
        className="ui-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-[0_20px_50px_rgb(15_23_42/0.25)] ring-1 ring-zinc-950/10"
        data-state={dialog.props["data-state"]}
      >
        <p className="text-base font-semibold text-zinc-950">{title}</p>
        <div className="mt-1.5 text-sm leading-relaxed text-zinc-500">{text}</div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onCancel} className={cn(backButton, "flex-1")} autoFocus>
            {cancelLabel ?? t.runner.keepWorking}
          </button>
          <button type="button" onClick={onConfirm} className={cn(submitButton, "flex-1")}>
            {confirmLabel ?? t.runner.finishShort}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- handing in */

/**
 * The screen between finishing a section and the next one.
 *
 * Handing in takes a moment, and a spinner is the honest thing to show
 * while it does. What is not honest is a spinner that never stops: a
 * request that is merely slow, rather than failed, leaves no error to
 * report and no button to press, and a candidate sitting in front of a
 * grey screen cannot tell that from a computer that has died. So after
 * ten seconds the screen says so and offers the same Try again the error
 * case gets.
 */
export function HandingIn({
  title,
  sub,
  error,
  onRetry,
}: {
  title: string;
  sub?: ReactNode;
  /** Set when saving failed: shows the error and a retry button. */
  error?: string | null;
  onRetry?: () => void;
}) {
  const t = useT();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (error) return;
    const id = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(id);
  }, [error]);

  return (
    <div className="grid min-h-dvh place-items-center bg-zinc-50/70 px-6 font-sans">
      <div className="ui-rise w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-[0_12px_32px_-8px_rgb(15_23_42/0.1)] ring-1 ring-zinc-950/[0.08]">
        {error ? (
          <>
            <p className="text-base font-semibold text-red-700">{t.runner.notSaved}</p>
            <p className="mt-2 text-sm text-zinc-500">{error} Don&apos;t close this screen. Tell the desk.</p>
            {onRetry ? (
              <button type="button" onClick={onRetry} className={cn(submitButton, "mt-5 w-full")}>
                Try again
              </button>
            ) : null}
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
            <p className="mt-3 text-base font-semibold text-zinc-950">{title}</p>
            {sub ? <p className="mt-1 text-sm text-zinc-500">{sub}</p> : null}
            {slow ? (
              <>
                <p className="mt-4 text-sm text-zinc-500">
                  This is taking longer than it should. Your answers are saved. Don&apos;t close this
                  screen — try again, and tell the desk if it stays here.
                </p>
                {onRetry ? (
                  <button type="button" onClick={onRetry} className={cn(submitButton, "mt-5 w-full")}>
                    Try again
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- question bar */

export type NavPart = { label: string; numbers: number[] };

/**
 * The bar along the bottom of Listening and Reading, as in the computer-based
 * exam: the current part's question numbers (answered ones filled), the other
 * parts as buttons with their progress, and previous / next part.
 */
export function QuestionNav({
  parts,
  current,
  focused,
  isAnswered,
  onPart,
  onQuestion,
  onFinish,
  finishLabel,
}: {
  parts: NavPart[];
  current: number;
  /** The question the candidate is on, outlined in blue. */
  focused: number | null;
  isAnswered: (n: number) => boolean;
  onPart: (index: number) => void;
  onQuestion: (n: number) => void;
  /** On the last part the forward button becomes Finish. */
  onFinish?: () => void;
  finishLabel?: string;
}) {
  const t = useT();
  const last = parts.length - 1;
  return (
    <nav
      aria-label={t.runner.questions}
      className="sticky bottom-0 z-20 shrink-0 border-t border-zinc-950/[0.08] bg-white/95 font-sans backdrop-blur-xl"
    >
      <div className="flex h-14 items-center gap-2 overflow-x-auto px-3 sm:px-4">
        {parts.map((p, index) => {
          const done = p.numbers.filter(isAnswered).length;
          if (index !== current) {
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onPart(index)}
                className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-zinc-600 outline-none transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:ring-[3px] focus-visible:ring-blue-500/40"
              >
                {p.label}
                <span className={cn("text-[12px] tabular-nums", done === p.numbers.length ? "text-zinc-900" : "text-zinc-400")}>
                  {done}/{p.numbers.length}
                </span>
              </button>
            );
          }
          return (
            <div key={p.label} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-zinc-100/80 px-2.5">
              <span className="mr-1 text-[13px] font-semibold text-zinc-950">{p.label}</span>
              {p.numbers.map((n) => {
                const on = isAnswered(n);
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onQuestion(n)}
                    aria-label={`Question ${n}${on ? ", answered" : ""}`}
                    className={cn(
                      "grid size-7 place-items-center rounded-md text-[12px] font-semibold tabular-nums outline-none transition-[background-color,box-shadow,color] duration-150",
                      on ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-inset ring-zinc-950/10 hover:ring-zinc-950/25",
                      focused === n && "ring-2 ring-blue-600 ring-offset-1 ring-offset-zinc-100",
                    )}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          );
        })}
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => onPart(current - 1)}
          disabled={current === 0}
          aria-label={t.runner.previousPart}
          className={buttonClass("outline", "icon")}
        >
          <ChevronLeft />
        </button>
        {current === last && onFinish ? (
          <button type="button" onClick={onFinish} className={buttonClass("primary", "md", "shrink-0")}>
            {finishLabel ?? t.runner.finishShort}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onPart(current + 1)}
            disabled={current === last}
            className={buttonClass("primary", "md", "shrink-0")}
          >
            Next part
            <ChevronRight />
          </button>
        )}
      </div>
    </nav>
  );
}

/* ------------------------------------------------------- kept for old callers */

/** Older runners' header. New code uses ExamBar. */
export function RunnerHeader({
  title,
  backHref,
  status,
  remaining,
  action,
  tabs,
}: {
  title: string;
  backHref: string;
  status?: ReactNode;
  remaining: number | null;
  action: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-950/[0.08] bg-white/90 font-sans backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between gap-4 px-5">
        {backHref ? (
          <Link href={backHref} className="truncate text-[15px] font-semibold text-zinc-950">
            {title}
          </Link>
        ) : (
          <span className="truncate text-[15px] font-semibold text-zinc-950">{title}</span>
        )}
        <div className="flex items-center gap-3">
          {status ? <span className="hidden text-[13px] tabular-nums text-zinc-500 sm:inline">{status}</span> : null}
          {remaining !== null ? <ClockPill remaining={remaining} /> : null}
          {action}
        </div>
      </div>
      {tabs}
    </header>
  );
}

/** Older runners' part tabs. New code uses QuestionNav. */
export function PartTabs({
  parts,
  current,
  onPick,
  labelFor,
  noteFor,
}: {
  parts: { part: number }[];
  current: number;
  onPick: (index: number) => void;
  labelFor: (index: number) => string;
  noteFor: (index: number) => string;
}) {
  const t = useT();
  return (
    <nav aria-label={t.runner.parts} className="flex gap-1 overflow-x-auto px-4">
      {parts.map((p, index) => {
        const on = index === current;
        return (
          <button
            key={p.part}
            type="button"
            onClick={() => onPick(index)}
            aria-current={on}
            className={cn(
              "relative flex h-11 items-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium outline-none transition-colors focus-visible:text-blue-700",
              on ? "text-zinc-950" : "text-zinc-500 hover:text-zinc-900",
            )}
          >
            {labelFor(index)}
            <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] tabular-nums", on ? "bg-blue-50 text-blue-700" : "bg-zinc-100 text-zinc-500")}>
              {noteFor(index)}
            </span>
            {on ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-blue-600" /> : null}
          </button>
        );
      })}
    </nav>
  );
}
