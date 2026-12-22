import { prisma } from "@/lib/db/client";
import { SKILL_TO_DB } from "@/lib/db/map";
import type { SkillId } from "@/lib/exam/spec";
import type { Role } from "./roles";

/**
 * What is waiting for a teacher, and for the owner's Teaching group.
 *
 * Only Writing and Speaking can be marked by a person: Listening and
 * Reading are marked against the answer key the moment they are handed
 * in, so a teacher with those sections on their role still has no queue
 * to open and is not offered one.
 */

export const MARKABLE: SkillId[] = ["writing", "speaking"];

export const SECTION_NAME: Record<SkillId, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

export type Work = {
  /** Papers flagged for review. Any teacher may read any of them. */
  review: number;
  /** One per section this person marks, with what is waiting. */
  mark: { skill: SkillId; label: string; count: number }[];
};

export async function workFor(role: Role | null, everything = false): Promise<Work> {
  const sections = everything ? MARKABLE : MARKABLE.filter((s) => role?.mark.includes(s));

  const [review, counts] = await Promise.all([
    role || everything ? prisma.paper.count({ where: { forReview: true } }) : 0,
    Promise.all(
      sections.map(async (skill) => ({
        skill,
        label: SECTION_NAME[skill],
        count: await prisma.sittingSection.count({
          where: { skill: SKILL_TO_DB[skill], state: "MARKING" },
        }),
      })),
    ),
  ]);

  return { review, mark: counts };
}
