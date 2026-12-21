import type { Skill } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { mockNameOf } from "@/lib/exam/mock-name";
import { MULTILEVEL, shapeOf, type SkillId } from "@/lib/exam/spec";
import { priceOf, type Settings } from "./settings";
import type { Kind } from "./rules";

/**
 * What is for sale.
 *
 * A single section is one published paper. The full mock is not a paper
 * at all — it is the four papers in use on the day — so it is listed
 * under the reserved id below and a booking for it stores no paperId.
 * Everything else about it behaves like any other item in the list.
 */

export const FULL_ID = "full";

export type CatalogTest = {
  id: string;
  title: string;
  kind: Kind;
  /** How long it takes, in minutes. */
  minutes: number;
  price: number;
  /** What the count on the card is counting. */
  unit: "questions" | "tasks" | "parts";
  count: number;
};

const SKILL_OF_KIND: Record<Exclude<Kind, "FULL">, Skill> = {
  LISTENING: "LISTENING",
  READING: "READING",
  WRITING: "WRITING",
  SPEAKING: "SPEAKING",
};

function unitFor(skill: SkillId): { unit: CatalogTest["unit"]; count: number } {
  const shape = shapeOf(MULTILEVEL, skill);
  if (skill === "writing") return { unit: "tasks", count: shape.writingTasks?.length ?? shape.parts };
  if (skill === "speaking") return { unit: "parts", count: shape.speakingParts?.length ?? shape.parts };
  return { unit: "questions", count: shape.questions };
}

function minutesFor(skill: SkillId): number {
  const section = MULTILEVEL.sections.find((s) => s.id === skill);
  if (!section) return 0;
  return Math.round((section.seconds + (section.transferSeconds ?? 0)) / 60);
}

/** Every minute of a full mock, the four sections added up. */
export function fullMockMinutes(): number {
  return MULTILEVEL.sections.reduce(
    (total, s) => total + Math.round((s.seconds + (s.transferSeconds ?? 0)) / 60),
    0,
  );
}

/**
 * The list a student picks from.
 *
 * Only published papers, because an unpublished one is a draft the owner
 * is still writing. The full mock is offered only when all four sections
 * have a paper in use — selling a full mock we cannot deliver is worse
 * than not offering it.
 */
export async function catalog(settings: Settings): Promise<CatalogTest[]> {
  const papers = await prisma.paper.findMany({
    // A free sample is published so that anyone can sit it, but it is not
    // for sale and must never appear in a list of things to buy.
    where: { exam: "MULTILEVEL", published: true, freeSample: false },
    select: { id: true, title: true, mockName: true, skill: true, inUse: true },
    orderBy: [{ skill: "asc" }, { title: "asc" }],
  });

  const out: CatalogTest[] = [];

  const live = papers.filter((p) => p.inUse);
  const inUse = new Set(live.map((p) => p.skill));
  if (["LISTENING", "READING", "WRITING", "SPEAKING"].every((s) => inUse.has(s as Skill))) {
    out.push({
      id: FULL_ID,
      // The four sections in use are one mock and share its name, so any
      // of them answers for the whole. "Full mock" is the heading above
      // this row, not the row: printing it here gives it twice.
      title: mockNameOf(live[0]),
      kind: "FULL",
      minutes: fullMockMinutes(),
      price: priceOf(settings, "FULL"),
      unit: "parts",
      count: 4,
    });
  }

  for (const p of papers) {
    const skill = SKILL_FROM_DB[p.skill];
    out.push({
      id: p.id,
      title: mockNameOf(p),
      kind: p.skill as Kind,
      minutes: minutesFor(skill),
      price: priceOf(settings, p.skill as Kind),
      ...unitFor(skill),
    });
  }
  return out;
}

/** One item, by the id a page was given. Null when it is not for sale. */
export async function catalogItem(settings: Settings, id: string): Promise<CatalogTest | null> {
  return (await catalog(settings)).find((t) => t.id === id) ?? null;
}

/** The paper a booking points at: null for a full mock. */
export function paperIdOf(test: CatalogTest): string | null {
  return test.kind === "FULL" ? null : test.id;
}

export { SKILL_OF_KIND };
