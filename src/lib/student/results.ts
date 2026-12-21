import type { ResultRow } from "@/components/auth/ProfilePage";
import { overall, scoreOfSection } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { mockNameOf } from "@/lib/exam/mock-name";
import { fullDate } from "@/lib/i18n/dates";
import type { Lang, TestKind } from "@/lib/i18n/dict";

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

export async function resultsFor(studentId: string, lang: Lang): Promise<ResultRow[]> {
  const rows = await prisma.sitting.findMany({
    where: { studentId },
    orderBy: { date: "desc" },
    select: {
      id: true,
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

  return rows.map((row) => {
    // The mock's name is the title; which section it was is a label the
    // page prints beside the date. Every section of one sitting belongs
    // to the same mock, so the first paper answers for all of them.
    const paper = row.sections.find((s) => s.paper)?.paper ?? null;
    const title = paper ? mockNameOf(paper) : "—";
    const kind: TestKind =
      row.kind === "FULL" || row.sections.length > 1
        ? "full"
        : (row.sections[0]?.skill.toLowerCase() as TestKind) ?? "full";

    const done = row.sections.length > 0 && row.sections.every((s) => s.state === "DONE");
    if (!done) {
      return { id: row.id, title, kind, when: fullDate(row.date, lang), status: "waiting" as const };
    }

    const total = overall(scoreOfSection(row.sections));
    return {
      id: row.id,
      title,
      kind,
      when: fullDate(row.date, lang),
      status: "ready" as const,
      score: total?.average,
      level: total?.level,
    };
  });
}
