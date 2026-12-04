"use client";

import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * The dashboard's figures.
 *
 * Deliberately no trend lines. Nothing in this platform is recorded over
 * time — there is no history of when papers were added or how candidates
 * did — so a line going up and to the right would be a drawing, not data.
 * Everything here is counted from what is actually stored.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** A number that counts up to its value, the way Kestrel's tiles do. */
function CountUp({ value, delay = 0 }: { value: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = String(value);
      return;
    }
    const run = animate(0, value, {
      duration: 1,
      delay,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = String(Math.round(v));
      },
    });
    return () => run.stop();
  }, [value, delay, reduce]);

  return <span ref={ref}>0</span>;
}

export type Tile = {
  label: string;
  value: number;
  note: string;
  tone?: "good" | "warn" | "bad";
};

/**
 * Hairline-split tiles in one block, rather than separate cards with gaps.
 * The single-pixel grid gap over a line colour is what gives the strip its
 * joined-up look.
 */
export function Strip({ tiles }: { tiles: Tile[] }) {
  const columns =
    tiles.length > 4
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
      : "grid-cols-2 sm:grid-cols-4";

  return (
    <div className={`grid gap-px overflow-hidden rounded-[15px] bg-line ${columns}`}>
      {tiles.map((tile, i) => (
        <motion.div
          key={tile.label}
          className="flex min-w-0 flex-col gap-1 bg-[var(--card)] px-4 py-3.5"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
        >
          <span className="truncate text-[13px] font-medium text-muted">
            {tile.label}
          </span>
          <span
            className={`a-num text-[22px] leading-tight font-semibold tracking-[-0.02em] ${
              tile.tone === "bad"
                ? "text-[var(--bad)]"
                : tile.tone === "good"
                  ? "text-[var(--good)]"
                  : tile.tone === "warn"
                    ? "text-[var(--warn)]"
                    : ""
            }`}
          >
            <CountUp value={tile.value} delay={0.2 + i * 0.05} />
          </span>
          <span className="truncate text-[12px] text-[var(--faint)]">
            {tile.note}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

export type Bar = {
  label: string;
  published: number;
  drafts: number;
  /** How many a complete paper needs, so an empty slot still shows its target. */
  target: number;
};

/**
 * Coverage: one bar per exam and section, published and draft stacked.
 *
 * This is the one chart the data genuinely supports, and it answers the only
 * question the dashboard is for — what exists, and what is still missing.
 */
export function Coverage({ bars }: { bars: Bar[] }) {
  const most = Math.max(1, ...bars.map((b) => b.published + b.drafts));

  return (
    <div className="flex flex-col gap-2.5">
      {bars.map((bar, i) => {
        const total = bar.published + bar.drafts;
        return (
          <div key={bar.label} className="grid grid-cols-[132px_1fr_auto] items-center gap-3">
            <span className="truncate text-[13px] text-muted">{bar.label}</span>

            <span className="relative block h-[22px] overflow-hidden rounded-[7px] bg-[var(--well)]">
              {total === 0 ? (
                <span className="absolute inset-0 grid place-items-center text-[11.5px] text-[var(--faint)]">
                  nothing yet
                </span>
              ) : (
                <span className="flex h-full">
                  <motion.span
                    className="block h-full bg-accent"
                    initial={{ width: 0 }}
                    animate={{ width: `${(bar.published / most) * 100}%` }}
                    transition={{ duration: 0.8, delay: 0.2 + i * 0.05, ease: EASE }}
                  />
                  <motion.span
                    className="block h-full bg-[var(--soft2)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${(bar.drafts / most) * 100}%` }}
                    transition={{ duration: 0.8, delay: 0.25 + i * 0.05, ease: EASE }}
                  />
                </span>
              )}
            </span>

            <span className="a-num w-[86px] text-right text-[12.5px] text-muted">
              {total === 0 ? "—" : `${bar.published} live`}
              {bar.drafts > 0 && (
                <span className="text-[var(--faint)]"> +{bar.drafts}</span>
              )}
            </span>
          </div>
        );
      })}

      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--faint)]">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-accent" />
          published
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--soft2)]" />
          draft
        </span>
      </p>
    </div>
  );
}
