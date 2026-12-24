import type { ExamId, SkillId } from "./spec";

/**
 * Where a paper lives on the site. Built in one place because the shape of
 * these URLs has changed twice — an exam segment was added, then a section
 * segment — and each time a hand-written link somewhere was left pointing at
 * a page that no longer existed.
 */

export function sectionPath(exam: ExamId | string, skill: SkillId | string): string {
  return `/test/${exam}/${skill}`;
}

export function paperPath(
  exam: ExamId | string,
  skill: SkillId | string,
  slug: string,
): string {
  return `${sectionPath(exam, skill)}/${slug}`;
}

/** The same, from a database row's uppercase enums. */
export function paperPathFromRow(
  exam: string,
  skill: string,
  slug: string,
): string {
  return paperPath(
    exam === "IELTS_ACADEMIC" ? "ielts-academic" : exam.toLowerCase(),
    skill.toLowerCase(),
    slug,
  );
}
