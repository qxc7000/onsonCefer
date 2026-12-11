"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/components/admin/ui";

/**
 * The parts every section's runner needs: a cover sheet, a clock, and
 * fullscreen. Same exports and props as before — only the look changed, to
 * match the admin panel (zinc neutrals, one blue, Geist; Source Serif for the
 * exam's own words).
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

export function ClockPill({ remaining, label }: { remaining: number; label?: string }) {
  // The last five minutes, as the invigilator would warn.
  const late = remaining <= 300;
  return (
    <span
      className={cn(
        "inline-flex h-9 min-w-[84px] items-center justify-center gap-2 rounded-lg px-3 text-[15px] font-semibold tabular-nums ring-1 ring-inset",
        late ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-zinc-50 text-zinc-950 ring-zinc-950/10",
      )}
      aria-label={`${formatClock(remaining)} left`}
    >
      {label ? <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{label}</span> : null}
      {formatClock(remaining)}
    </span>
  );
}

/** The small mark used on every student screen. */
export function Brand({ sub }: { sub?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
        oC
      </span>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-zinc-950">onsonCefer</div>
        {sub ? <div className="text-xs text-zinc-500">{sub}</div> : null}
      </div>
    </div>
  );
}

/** One row of the cover sheet's summary table. */
export type CoverRow = { label: string; value: string };

export function ExamCover({
  section,
  title,
  rows,
  blurb,
  onStart,
  startLabel = "Start the clock",
  note,
  extra,
}: {
  /** The section's name, printed above the title. */
  section: string;
  title: string;
  rows: CoverRow[];
  /** What the paper is, in a sentence or two. */
  blurb: ReactNode;
  onStart: () => void;
  startLabel?: string;
  /** What pressing the button does, printed under it. */
  note: ReactNode;
  /** Anything the section needs before starting — a speaker check, say. */
  extra?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 font-sans text-zinc-900 antialiased">
      <header className="flex h-16 items-center border-b border-zinc-950/[0.06] bg-white px-6">
        <Brand sub="Mock exam" />
      </header>
      <main className="grid flex-1 place-items-center px-6 py-10">
        <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_8px_24px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          <div className="px-8 pb-6 pt-8">
            <span className="inline-flex h-6 items-center rounded-md bg-blue-50 px-2 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/15">
              {section}
            </span>
            <h1 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-zinc-950">{title}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">{blurb}</p>
          </div>

          <dl className="divide-y divide-zinc-950/[0.06] border-y border-zinc-950/[0.06] bg-zinc-50/60 px-8 text-sm">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-6 py-3">
                <dt className="text-zinc-500">{row.label}</dt>
                <dd className="text-right font-medium text-zinc-950">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="px-8 pb-8 pt-6">
            {extra}
            <button
              type="button"
              onClick={onStart}
              className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-lg bg-blue-600 text-[15px] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(15_23_42/0.18)] ring-1 ring-blue-700/60 outline-none transition-colors hover:bg-blue-600/90 focus-visible:ring-[3px] focus-visible:ring-blue-500/40"
            >
              {startLabel}
            </button>
            <p className="mt-3 text-center text-[13px] leading-relaxed text-zinc-500">{note}</p>
          </div>
        </div>
      </main>
    </div>
  );
}

/** The bar across the top of a running paper. */
export function RunnerHeader({
  title,
  backHref,
  status,
  remaining,
  action,
  tabs,
}: {
  title: string;
  /** Where the title links to. Pass "" on the centre PCs, where there is nowhere to go back to. */
  backHref: string;
  /** A short progress line, e.g. "3 of 5 answered". */
  status?: ReactNode;
  /** Seconds left, or null once the paper is over. */
  remaining: number | null;
  action: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-950/[0.08] bg-white/90 font-sans backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between gap-4 px-5">
        {backHref ? (
          <Link href={backHref} className="truncate text-[15px] font-semibold text-zinc-950">{title}</Link>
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

/** The row of part buttons under the header. */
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
  /** What to call a part — "Part 1" for most, "Task 1" for Writing. */
  labelFor: (index: number) => string;
  /** The small figure after the label, e.g. "12/14" or "183 words". */
  noteFor: (index: number) => string;
}) {
  return (
    <nav aria-label="Parts" className="flex gap-1 overflow-x-auto px-4">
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

export const submitButton =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(15_23_42/0.18)] ring-1 ring-blue-700/60 transition-colors hover:bg-blue-600/90 disabled:opacity-50";

export const backButton =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-zinc-900 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-zinc-950/10 transition-colors hover:bg-zinc-50";
