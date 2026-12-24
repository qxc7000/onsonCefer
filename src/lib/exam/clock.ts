/**
 * Where a paper's clock starts.
 *
 * Listening is two phases in one budget: the recordings, then the minutes
 * for copying answers across. The server keeps a single number for both
 * (`limitSeconds`), so the browser must take that number apart the same way
 * instead of keeping a second clock of its own.
 *
 * Getting this wrong is not cosmetic. Before this existed, a resumed
 * section started at the server's remaining — which already contained the
 * transfer minutes — and then added the transfer minutes again when it ran
 * out. A candidate who reloaded during Listening was handed ten extra
 * minutes, every time.
 *
 * `transferWindow` is the server's transfer time, not the spec's: in a
 * scaled rehearsal the two differ, and the clock on screen has to agree
 * with the one that decides when the paper is over.
 */
export type Opening = { phase: "running" | "transfer"; remaining: number };

export function openingClock({
  secondsLeft,
  paperSeconds,
  transferWindow,
}: {
  /** The server's seconds left for the whole section. Undefined on a fresh start. */
  secondsLeft?: number;
  /** The paper's own time, without the transfer window. */
  paperSeconds: number;
  /** The transfer window, as the server reckons it. 0 where there is none. */
  transferWindow: number;
}): Opening {
  if (secondsLeft === undefined) return { phase: "running", remaining: Math.max(0, paperSeconds) };

  const left = Math.max(0, secondsLeft);
  // Still in the recordings: what is left for them is everything above the
  // transfer window, which is spent afterwards.
  if (left > transferWindow) return { phase: "running", remaining: left - transferWindow };
  // The recordings are over — they came back during the transfer minutes,
  // or after the whole thing ran out.
  return { phase: transferWindow > 0 ? "transfer" : "running", remaining: left };
}
