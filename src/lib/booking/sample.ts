import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { getPaper } from "@/lib/db/papers";
import type { ReadingPaper } from "@/lib/exam/types";

/**
 * The free sample.
 *
 * A shop window, not a product. Anyone may sit it, nothing is stored, no
 * attempt exists, and it never reaches a result or a marking queue. The
 * catalog never lists it either, so it cannot be booked or priced.
 *
 * At most one is offered at a time: two free samples is a menu, and the
 * point is to show somebody what the real thing feels like.
 */
export async function freeSample(): Promise<ReadingPaper | null> {
  const row = await prisma.paper.findFirst({
    where: { freeSample: true, published: true },
    orderBy: { updatedAt: "desc" },
    select: { slug: true, skill: true },
  });
  if (!row) return null;
  return getPaper("multilevel", SKILL_FROM_DB[row.skill], row.slug);
}

/** Whether there is one to offer, without loading the whole paper. */
export async function hasFreeSample(): Promise<boolean> {
  return (
    (await prisma.paper.count({ where: { freeSample: true, published: true } })) > 0
  );
}
