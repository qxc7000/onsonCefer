/**
 * The rules a login code follows, with nothing else attached.
 *
 * Kept apart from login.ts, which talks to the database, so these can be
 * tested the way the rest of this project's logic is: no database, no DOM,
 * no network. Every decision about a code — may the bot ask about it, may
 * a poll claim it, what does the screen get told — is one of the four
 * functions below, and both the bot and the two screens read them.
 *
 * The states, in the order they happen:
 *
 *   PENDING   the code is on screen, the bot has not seen it
 *   SEEN      the bot has it and is asking "Log in?" in Telegram
 *   CONFIRMED they tapped Yes; the next poll claims it and gets a session
 *   DECLINED  they tapped No; the code is burnt
 *   USED      a poll claimed it. Nothing can be done with it again
 *   EXPIRED   the two minutes ran out, whatever it was doing at the time
 */

/** The statuses stored against a code. Mirrors LoginTokenStatus in the schema. */
export type StoredStatus = "PENDING" | "SEEN" | "CONFIRMED" | "DECLINED" | "USED" | "EXPIRED";

/** What a polling screen is told. Never more than it needs to draw itself. */
export type LoginStatus = "pending" | "seen" | "confirmed" | "declined" | "expired";

/** The part of a stored code these rules read. */
export type TokenRow = {
  status: StoredStatus;
  /** Milliseconds since the epoch. */
  expiresAt: number;
  /** Set only once somebody has pressed Yes. */
  studentId: string | null;
};

/** How long a code lives. Two minutes, as it says on the screen. */
export const TOKEN_LIFETIME_MS = 120_000;

/** How many characters a code is. 24 random bytes in base64url. */
export const TOKEN_BYTES = 24;

export function timedOut(row: TokenRow, now: number): boolean {
  return row.expiresAt <= now;
}

/**
 * What the screen is told.
 *
 * An unknown code and a spent one get the same answer, on purpose: a code
 * photographed off somebody else's screen must not reveal whether it was
 * ever real. The screen treats "expired" as "draw a new one", which is the
 * right thing to do in either case.
 */
export function reportedStatus(row: TokenRow | null, now: number): LoginStatus {
  if (!row) return "expired";
  if (row.status === "USED" || row.status === "EXPIRED") return "expired";
  if (timedOut(row, now)) return "expired";
  switch (row.status) {
    case "PENDING":
      return "pending";
    case "SEEN":
      return "seen";
    case "DECLINED":
      return "declined";
    case "CONFIRMED":
      return "confirmed";
  }
}

/**
 * Whether the bot may put the question for this code.
 *
 * SEEN as well as PENDING, so a student who closed the chat and scanned
 * again is asked a second time rather than told their code is dead.
 */
export function canOffer(row: TokenRow | null, now: number): boolean {
  if (!row) return false;
  if (row.status !== "PENDING" && row.status !== "SEEN") return false;
  return !timedOut(row, now);
}

/**
 * Whether a poll may turn this code into a session.
 *
 * Once only: the caller must burn the code in the same write that reads
 * it, so two tabs polling the same code cannot both be let in. This answers
 * the question; the single-use guarantee is the `where` clause in login.ts.
 */
export function canRedeem(row: TokenRow | null, now: number): boolean {
  if (!row) return false;
  if (row.status !== "CONFIRMED" || !row.studentId) return false;
  return !timedOut(row, now);
}

/**
 * Where ?next= may send somebody.
 *
 * Anything that is not a plain path on this site falls back to the
 * profile. `//evil.com` is the one that catches people out: the browser
 * reads it as a protocol-relative URL and leaves the site, so a leading
 * slash on its own is not enough to trust.
 */
export function safeNext(next: string | null | undefined, fallback = "/profile"): string {
  if (!next) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//")) return fallback;
  // A backslash is treated as a slash by some browsers when they parse an
  // authority, so `/\evil.com` can leave the site the same way `//` does.
  if (next.startsWith("/\\")) return fallback;
  return next;
}
