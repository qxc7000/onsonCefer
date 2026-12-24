/**
 * Making a three-hour mock sit-able in minutes, on a developer's machine.
 *
 * `DEV_TIME_SCALE=30` makes one exam minute last two seconds, so a full
 * rehearsal of all four sections takes about six minutes instead of three
 * hours. Nothing else changes: the same clock, the same hand-in, the same
 * marking.
 *
 * Two rules, and they are the whole point of this file existing:
 *
 * 1. **It is read in one place.** `scale()` below. Every duration that is
 *    shortened goes through `scaled()`, so there is no second copy to
 *    forget about.
 * 2. **It cannot work in production.** `NODE_ENV === "production"` returns
 *    1 before the variable is even looked at, so a value left in a live
 *    `.env` by accident does nothing at all. A candidate must never get a
 *    short exam because somebody forgot to unset a variable.
 */

/** 1 means real time. Always 1 in production, whatever the environment says. */
export function scale(): number {
  // Checked first and on its own: this is the guard, not an optimisation.
  if (process.env.NODE_ENV === "production") return 1;

  const raw = process.env.DEV_TIME_SCALE;
  if (!raw) return 1;

  const n = Number(raw);
  // Nonsense is ignored rather than throwing. A broken value in a dev .env
  // should slow a rehearsal down, never stop the app from starting.
  if (!Number.isFinite(n) || n < 1) return 1;
  return n;
}

/**
 * A duration in seconds, shortened by the scale.
 *
 * Never returns 0 for a non-zero input: a recording of no length, or a
 * section that is over before it starts, would break the thing being
 * rehearsed rather than speed it up.
 */
export function scaled(seconds: number): number {
  const s = scale();
  if (s === 1 || seconds <= 0) return seconds;
  return Math.max(1, Math.round(seconds / s));
}

/** True when a rehearsal is running shortened. For a banner, nothing else. */
export function isScaled(): boolean {
  return scale() !== 1;
}
