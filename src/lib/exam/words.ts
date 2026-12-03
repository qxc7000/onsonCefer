/**
 * Counting words, in one place, because two places would disagree.
 *
 * The browser shows a live count as the candidate types and the server stores
 * the count it was marked against. If those used different rules, a candidate
 * could watch the counter pass 250 and still be recorded as under the limit.
 */

/**
 * Words, counted the way the exam boards describe it: whitespace separates
 * words, a hyphenated compound is one word, and a number is one word. A token
 * of pure punctuation is not a word.
 */
export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/**
 * Whether a response is under what the task asked for. Both exams penalise a
 * short answer, so the candidate is warned — but never blocked, since the real
 * exam lets you hand in whatever you have written.
 */
export function isUnderTarget(words: number, target: number): boolean {
  return words < target;
}
