/**
 * When to try a message again, and when to stop.
 *
 * No database and no network in here, so both decisions can be tested
 * the way the rest of this project's rules are.
 */

/** The waits between attempts, in minutes. After the last one, give up. */
export const BACKOFF_MINUTES = [1, 5, 15, 60, 360];

/**
 * When the next attempt is due, or null when there are none left.
 *
 * `attempts` is how many have already been made, so the first failure
 * asks for `attempts = 1` and waits a minute.
 */
export function nextTryAt(attempts: number, now: Date): Date | null {
  const wait = BACKOFF_MINUTES[attempts - 1];
  if (wait === undefined) return null;
  return new Date(now.getTime() + wait * 60_000);
}

export type Verdict = "retry" | "blocked" | "failed";

/**
 * What a failed send means.
 *
 * A student who blocked the bot is not a problem to retry — nothing will
 * ever get through, and the old code retried results every minute for
 * ever. A bad request is our own fault and will fail the same way next
 * time. Everything else is the network, and worth another go.
 */
export function classify(error: unknown): Verdict {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();

  if (
    message.includes("bot was blocked") ||
    message.includes("user is deactivated") ||
    message.includes("chat not found") ||
    message.includes("bot can't initiate conversation") ||
    message.includes("forbidden")
  ) {
    return "blocked";
  }
  // Telegram's own refusals: the message is wrong, not the moment.
  if (
    message.includes("message is too long") ||
    message.includes("can't parse entities") ||
    message.includes("button_url_invalid") ||
    message.includes("wrong file identifier")
  ) {
    return "failed";
  }
  return "retry";
}

/** What to write after a failed attempt. */
export function afterFailure(
  attempts: number,
  error: unknown,
  now: Date,
): { status: "PENDING" | "FAILED" | "BLOCKED"; nextTryAt: Date | null } {
  const verdict = classify(error);
  if (verdict === "blocked") return { status: "BLOCKED", nextTryAt: null };
  if (verdict === "failed") return { status: "FAILED", nextTryAt: null };

  const next = nextTryAt(attempts, now);
  return next ? { status: "PENDING", nextTryAt: next } : { status: "FAILED", nextTryAt: null };
}
