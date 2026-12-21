import type { SkillId } from "@/lib/exam/spec";

/** The order the sections are sat in. */
export const EXAM_ORDER: SkillId[] = ["listening", "reading", "writing", "speaking"];

/**
 * Which section the runner should be showing.
 *
 * The list it is given holds only the sections still to do, and the server
 * rebuilds it after every hand-in, so the section just finished drops out
 * of it. Asking for a section by skill survives that; asking by position
 * does not. When the skill asked for has gone, the first one left is the
 * one now due.
 */
export function sectionToShow<T extends { skill: SkillId }>(
  sections: readonly T[],
  want: SkillId | null,
): T | undefined {
  return sections.find((s) => s.skill === want) ?? sections[0];
}

/**
 * The section to move on to after `from`, or undefined when that was the
 * last one. Anything at or before `from` in exam order is behind the
 * student, whether or not the list still holds it.
 */
export function sectionAfter<T extends { skill: SkillId }>(
  sections: readonly T[],
  from: SkillId | null,
): T | undefined {
  const at = from ? EXAM_ORDER.indexOf(from) : -1;
  return sections.find((s) => EXAM_ORDER.indexOf(s.skill) > at);
}
