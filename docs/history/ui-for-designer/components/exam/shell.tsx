"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

/**
 * The parts every section's runner needs: a cover sheet, a clock, and
 * fullscreen. Reading, Listening, Writing and Speaking differ in what sits
 * between the header and the submit button, not in how a paper starts and is
 * timed — so that much lives here once.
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

export function ClockPill({ remaining }: { remaining: number }) {
  return (
    <span
      className={`min-w-[66px] rounded-full border border-line bg-tint px-3 py-1.5 text-center text-[13.5px] font-semibold tabular-nums ${
        // The last five minutes, as the real paper's invigilator would say.
        remaining <= 300 ? "text-red-600" : ""
      }`}
    >
      {formatClock(remaining)}
    </span>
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
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-14">
        <p className="text-[13px] font-medium tracking-wide text-muted uppercase">
          {section}
        </p>
        <h1 className="mt-2 text-[32px] font-medium tracking-[-0.035em]">
          {title}
        </h1>

        <dl className="mt-8 divide-y divide-line border-y border-line text-[14.5px]">
          {rows.map((row) => (
            <div key={row.label} className="flex justify-between py-3">
              <dt className="text-muted">{row.label}</dt>
              <dd className="font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-8 text-[14.5px] leading-[1.6] text-muted">{blurb}</p>

        {extra}

        <button
          type="button"
          onClick={onStart}
          className="mt-9 rounded-full bg-accent px-7 py-3.5 text-[15px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          {startLabel}
        </button>
        <p className="mt-4 text-[13px] leading-6 text-muted">{note}</p>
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
  backHref: string;
  /** A short progress line, e.g. "3 of 5 answered". */
  status?: ReactNode;
  /** Seconds left, or null once the paper is over. */
  remaining: number | null;
  action: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-panel/85 backdrop-blur-xl">
      <div className="flex h-12 items-center justify-between gap-3 px-4">
        <Link href={backHref} className="text-[14.5px] font-semibold">
          {title}
        </Link>
        <div className="flex items-center gap-3">
          {status && (
            <span className="hidden text-[13px] text-muted sm:inline">
              {status}
            </span>
          )}
          {remaining !== null && <ClockPill remaining={remaining} />}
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
    <nav
      aria-label="Parts"
      className="flex gap-1.5 overflow-x-auto border-t border-line px-4 py-2"
    >
      {parts.map((p, index) => (
        <button
          key={p.part}
          type="button"
          onClick={() => onPick(index)}
          aria-current={index === current}
          className={`rounded-full border px-3 py-1 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
            index === current
              ? "border-accent bg-accent text-accent-ink"
              : "border-line bg-tint hover:border-foreground/20"
          }`}
        >
          {labelFor(index)}
          <span className={index === current ? "opacity-70" : "text-muted"}>
            {" "}
            {noteFor(index)}
          </span>
        </button>
      ))}
    </nav>
  );
}

export const submitButton =
  "rounded-full bg-accent px-4 py-1.5 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover";

export const backButton =
  "rounded-full border border-line bg-tint px-4 py-1.5 text-[13px] font-medium transition-colors hover:border-foreground/20";
