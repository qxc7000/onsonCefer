/**
 * Whether a sitting may show scores yet.
 *
 * Every section, or nothing. A full mock whose Reading is counted and
 * whose Writing is still with a teacher shows no Reading score either:
 * one result, once, when it is all in. A sitting with no sections at all
 * — which should not exist, but a half-written row is how leaks happen —
 * is "waiting" rather than an empty "ready".
 *
 * Pure, and exported, so the rule can be tested without a database.
 */
export function marked(sections: { state: string }[]): boolean {
  return sections.length > 0 && sections.every((s) => s.state === "DONE");
}
