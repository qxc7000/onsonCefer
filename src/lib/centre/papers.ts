import type { SkillId } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";
import { SKILL_TO_DB } from "@/lib/db/map";
import { prisma } from "@/lib/db/client";
import { getPaper } from "@/lib/db/papers";
import { record } from "@/lib/admin/audit";

/**
 * Which paper a new sitting is given.
 *
 * The centre marks one published paper per section as "in use", and every
 * sitting started afterwards takes that one and stores its id. A section
 * with nothing in use cannot be sat — the choose screen greys it out —
 * which is better than quietly handing out whichever paper happens to be
 * newest.
 */

const SKILLS: SkillId[] = ["listening", "reading", "writing", "speaking"];

/** The multilevel paper in use for one section, or null. */
export async function paperInUse(skill: SkillId): Promise<ReadingPaper | null> {
  const row = await prisma.paper.findFirst({
    where: { exam: "MULTILEVEL", skill: SKILL_TO_DB[skill], inUse: true, published: true },
    select: { slug: true },
  });
  if (!row) return null;
  return getPaper("multilevel", skill, row.slug);
}

/** Which sections can be sat right now. */
export async function sectionsInUse(): Promise<Record<SkillId, boolean>> {
  const rows = await prisma.paper.findMany({
    where: { exam: "MULTILEVEL", inUse: true, published: true },
    select: { skill: true },
  });
  const live = new Set(rows.map((r) => r.skill));
  return Object.fromEntries(
    SKILLS.map((s) => [s, live.has(SKILL_TO_DB[s])]),
  ) as Record<SkillId, boolean>;
}

/**
 * Marks one paper as the one in use for its section, and clears whatever
 * held the post before. A partial uniqueness rule — one true row per exam
 * and skill — is not something Postgres will enforce for us, so it is done
 * here, in a transaction, and nowhere else.
 */
export async function setPaperInUse(paperId: string, actorId: string): Promise<void> {
  const paper = await prisma.paper.findUnique({
    where: { id: paperId },
    select: { id: true, exam: true, skill: true, published: true, title: true },
  });
  if (!paper) throw new Error("No such paper.");
  if (!paper.published) {
    throw new Error("Only a published paper can be put in use.");
  }

  await prisma.$transaction(async (tx) => {
    const previous = await tx.paper.findMany({
      where: { exam: paper.exam, skill: paper.skill, inUse: true, NOT: { id: paper.id } },
      select: { id: true, title: true },
    });
    await tx.paper.updateMany({
      where: { exam: paper.exam, skill: paper.skill, inUse: true },
      data: { inUse: false },
    });
    await tx.paper.update({ where: { id: paper.id }, data: { inUse: true } });
    await record(
      {
        userId: actorId,
        action: "paper.in-use",
        entity: "Paper",
        entityId: paper.id,
        before: { replaced: previous.map((p) => p.title) },
        after: { title: paper.title, skill: paper.skill },
      },
      tx,
    );
  });
}
