import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { getPaper } from "@/lib/db/papers";
import type { SkillId } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";

/**
 * The free sample.
 *
 * A shop window, not a product. Anyone may sit it, nothing is stored, no
 * attempt exists, and it never reaches a result or a marking queue. The
 * catalog never lists it either, so it cannot be booked or priced.
 *
 * One per section, not one in total: a sample that shows only Reading
 * tells somebody nothing about what Speaking will ask of them, and the
 * four sections are what they are being asked to buy.
 */

export type SampleItem = { id: string; skill: SkillId; title: string };

export async function sampleList(): Promise<SampleItem[]> {
  const rows = await prisma.paper.findMany({
    where: { freeSample: true, published: true, archived: false },
    orderBy: { skill: "asc" },
    select: { id: true, skill: true, title: true },
  });
  // Exam order, which is the order they would meet them.
  const order: SkillId[] = ["listening", "reading", "writing", "speaking"];
  return rows
    .map((r) => ({ id: r.id, skill: SKILL_FROM_DB[r.skill], title: r.title }))
    .sort((a, b) => order.indexOf(a.skill) - order.indexOf(b.skill));
}

/** One sample paper, by id. Null when it is not a published sample. */
export async function sampleById(id: string): Promise<ReadingPaper | null> {
  const row = await prisma.paper.findFirst({
    where: { id, freeSample: true, published: true, archived: false },
    select: { slug: true, skill: true },
  });
  if (!row) return null;
  return getPaper("multilevel", SKILL_FROM_DB[row.skill], row.slug);
}

/** Whether there is anything to offer, without loading a paper. */
export async function hasFreeSample(): Promise<boolean> {
  return (await prisma.paper.count({ where: { freeSample: true, published: true, archived: false } })) > 0;
}
