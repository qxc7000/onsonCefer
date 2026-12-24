import { overall, scoreOfSection } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { mockNameOf } from "@/lib/exam/mock-name";
import { fullDate } from "@/lib/i18n/dates";
import type { Lang, TestKind } from "@/lib/i18n/dict";

/**
 * One sitting's result, for the student who sat it.
 *
 * The arithmetic is `overall` and `scoreOfSection` from admin/sittings —
 * the same two functions the bot's message and the profile list use, so
 * the number on this page and the number in Telegram are the same number
 * by construction rather than by agreement.
 *
 * Nothing partial is ever returned. Until every section is marked the
 * status is "waiting" and no score is included at all, so a page that
 * forgot to check the status still cannot leak a half-finished result.
 */

export type ResultSection = {
  /** "L" | "R" | "W" | "S" */
  key: "L" | "R" | "W" | "S";
  skill: "listening" | "reading" | "writing" | "speaking";
  /** Out of 75, or null where no conversion exists (Writing). */
  score75: number | null;
  /** The raw mark, shown when there is no conversion. */
  raw: number | null;
  rawMax: number | null;
  /** True for Listening and Reading, whose conversion is UZBMB's approximate guide. */
  approximate: boolean;
};

export type StudentResult =
  | { status: "waiting"; title: string; kind: TestKind; when: string }
  | {
      status: "ready";
      title: string;
      kind: TestKind;
      when: string;
      sections: ResultSection[];
      average: number | null;
      level: string | null;
    };

const KEY_OF = { LISTENING: "L", READING: "R", WRITING: "W", SPEAKING: "S" } as const;
const SKILL_OF = {
  L: "listening",
  R: "reading",
  W: "writing",
  S: "speaking",
} as const;
/** Order they are sat in, which is the order they are read in. */
const ORDER: ("L" | "R" | "W" | "S")[] = ["L", "R", "W", "S"];

/**
 * Null when the sitting does not exist **or** does not belong to this
 * student. One answer for both, so the page can 404 either way and a
 * guessed id cannot tell anyone whether it is real.
 */
export async function resultFor(
  sittingId: string,
  studentId: string,
  lang: Lang,
): Promise<StudentResult | null> {
  const row = await prisma.sitting.findFirst({
    where: { id: sittingId, studentId },
    select: {
      date: true,
      kind: true,
      sections: {
        select: {
          skill: true,
          state: true,
          rawScore: true,
          score75: true,
          paper: { select: { title: true, mockName: true } },
        },
      },
    },
  });
  if (!row) return null;

  const paper = row.sections.find((s) => s.paper)?.paper ?? null;
  const title = paper ? mockNameOf(paper) : "—";
  const kind: TestKind =
    row.kind === "FULL" || row.sections.length > 1
      ? "full"
      : ((row.sections[0]?.skill.toLowerCase() as TestKind) ?? "full");
  const when = fullDate(row.date, lang);

  const done = row.sections.length > 0 && row.sections.every((s) => s.state === "DONE");
  if (!done) return { status: "waiting", title, kind, when };

  const scored = scoreOfSection(row.sections);
  const total = overall(scored);

  const sections: ResultSection[] = ORDER.filter((k) => scored[k]).map((k) => {
    const s = scored[k]!;
    return {
      key: k,
      skill: SKILL_OF[k],
      score75: s.score75 ?? null,
      raw: s.raw ?? null,
      rawMax: s.rawMax ?? null,
      // Listening and Reading are interpolated inside UZBMB's four bands
      // and say so wherever they are printed — docs/marking.md.
      approximate: k === "L" || k === "R",
    };
  });

  return {
    status: "ready",
    title,
    kind,
    when,
    sections,
    average: total?.average ?? null,
    level: total?.level ?? null,
  };
}

export { KEY_OF };
