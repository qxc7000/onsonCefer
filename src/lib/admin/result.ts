/**
 * What a server action answers with.
 *
 * Actions return this instead of throwing a message for the owner to
 * read. In a production build Next.js strips the message off anything a
 * server action throws and hands the browser "An error occurred in the
 * Server Components render…" — so every careful sentence in the panel
 * ("Someone is sitting this paper right now", "Seats must be between 1
 * and 50") only ever appeared on a developer's machine. On the live
 * server the owner would have seen gibberish, which is also why no
 * rehearsal on this Mac ever caught it.
 *
 * `ok: false` is an ordinary answer, not a crash: the action decided the
 * change could not be made and said why. A thrown error still means
 * something unexpected, and still becomes a 500.
 */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { value?: undefined } : { value: T }))
  | { ok: false; error: string };

/** The answer when it worked. */
export function ok(): ActionResult;
export function ok<T>(value: T): ActionResult<T>;
export function ok<T>(value?: T): ActionResult<T> {
  return { ok: true, value } as ActionResult<T>;
}

/** The answer when it did not, with the sentence the owner should read. */
export function failed<T = undefined>(error: string): ActionResult<T> {
  return { ok: false, error };
}

/**
 * Run the body of an action and turn a refusal into an answer.
 *
 * `NotAllowed` and the other refusals carry a sentence meant for the
 * owner; anything else is a real fault and is left to throw, so it still
 * reaches the logs and the error page.
 */
export async function answering<T>(
  body: () => Promise<ActionResult<T>>,
  isExpected: (error: unknown) => boolean,
): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (error) {
    if (!isExpected(error)) throw error;
    return failed(error instanceof Error ? error.message : String(error));
  }
}
