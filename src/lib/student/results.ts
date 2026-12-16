import type { Skill } from "@/generated/prisma";
import type { Section, SittingRow } from "@/components/admin/types";
import type { ResultRow } from "@/components/auth/ProfilePage";
import { SECTION_NAMES, overall, scoreOf } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";

/**
 * What a student sees of their own sittings.
 *
 * Real attempts only, and the same arithmetic the bot's message uses —
 * `overall` is shared rather than copied, so the number on this page and
 * the number in the Telegram message are the same number by construction.
 *
 * A sitting shows as "Being marked" until every one of its sections is
 * done, which is the rule the results message already follows: a candidate
 * who sat a full mock must not learn their Reading score on the day and
 * wait a week for the rest.
 */

const SECTION_OF: Record<Skill, Section> = {
  LISTENING: "L",
  READING: "R",
  WRITING: "W",
  SPEAKING: "S",
};

const DAY = { day: "numeric", month: "long", year: "numeric" } as const;

export function longDate(at: Date): string {
  return at.toLocaleDateString("en-GB", DAY);
}

export async function resultsFor(studentId: string): Promise<ResultRow[]> {
  const rows = await prisma.sitting.findMany({
    where: { studentId },
    orderBy: { date: "desc" },
    select: {
      id: true,
      date: true,
      kind: true,
      sections: { select: { skill: true, state: true, rawScore: true, score75: true } },
    },
  });

  return rows.map((row) => {
    const taken = row.sections.map((s) => SECTION_OF[s.skill]);
    const title =
      row.kind === "FULL"
        ? "Full mock"
        : taken.length === 1
          ? `${SECTION_NAMES[taken[0]]} only`
          : taken.map((k) => SECTION_NAMES[k]).join(", ");

    const done = row.sections.length > 0 && row.sections.every((s) => s.state === "DONE");
    if (!done) {
      return { id: row.id, title, when: longDate(row.date), status: "waiting" as const };
    }

    const sections: SittingRow["sections"] = {};
    for (const s of row.sections) {
      sections[SECTION_OF[s.skill]] = {
        state: "done",
        ...scoreOf(s.skill, s.rawScore, s.score75),
      };
    }
    const total = overall(sections);
    return {
      id: row.id,
      title,
      when: longDate(row.date),
      status: "ready" as const,
      score: total?.average,
      level: total?.level,
    };
  });
}
