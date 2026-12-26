import type { Skill } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { dayKeyOf, shortDate } from "@/lib/i18n/dates";
import { workUrl } from "@/lib/media-id";
import {
  MULTILEVEL,
  type Section as SpecSection,
  levelFor75,
  listeningReadingScore75,
  shapeOf,
  speakingScore75,
  wordGuidance,
  writingScore75,
} from "@/lib/exam/spec";
import type {
  AttemptTag,
  Conversion,
  MarkPart,
  MarkingItem,
  QueueItem,
  RecentItem,
  Section,
  SectionState,
  SittingRow,
} from "@/components/admin/types";

/**
 * Sittings, as the admin screens want them.
 *
 * The views never touch the database: everything here maps a Prisma row to
 * one of the shapes in components/admin/types.ts. Two things this file is
 * responsible for and nothing else is:
 *
 *   - every score out of 75 comes from spec.ts, never from arithmetic here
 *   - nothing a teacher can reach carries a candidate's name
 */

const SKILL_OF: Record<Section, Skill> = {
  L: "LISTENING",
  R: "READING",
  W: "WRITING",
  S: "SPEAKING",
};
const SECTION_OF: Record<Skill, Section> = {
  LISTENING: "L",
  READING: "R",
  WRITING: "W",
  SPEAKING: "S",
};

/**
 * The day a sitting belongs to, in Tashkent.
 *
 * This used to read the server's own clock, so on a UTC box a sitting at
 * 01:00 Tashkent was filed under the day before — and the admin filters
 * and the teachers' queue followed it.
 */
function isoDate(at: Date): string {
  return dayKeyOf(at);
}

/** Sittings still waiting on their Writing photos — the sidebar's count. */
export async function awaitingWritingUpload(): Promise<number> {
  return prisma.sittingSection.count({
    where: { skill: "WRITING", state: "AWAITING_UPLOAD" },
  });
}

/**
 * What a section is worth out of 75, and the raw mark to show instead where
 * no conversion exists. Reading and Listening are approximate and say so
 * wherever they are printed; Writing has no conversion at all yet.
 */
function scoreOf(
  skill: Skill,
  rawScore: number | null,
  stored: number | null,
): Pick<SectionState, "score75" | "raw" | "rawMax"> {
  if (rawScore === null) return { score75: stored, raw: null, rawMax: null };

  switch (skill) {
    case "LISTENING":
    case "READING": {
      const max = shapeOf(MULTILEVEL, skill === "LISTENING" ? "listening" : "reading").questions;
      return { score75: listeningReadingScore75(rawScore), raw: rawScore, rawMax: max };
    }
    case "SPEAKING": {
      const stages = shapeOf(MULTILEVEL, "speaking").speakingStages ?? [];
      const max = stages.reduce((t, s) => t + s.max, 0);
      return { score75: speakingScore75(rawScore), raw: rawScore, rawMax: max };
    }
    case "WRITING": {
      // Null, always, until the official criteria are supplied. The screen
      // then prints "23 raw" rather than inventing a figure.
      const tasks = shapeOf(MULTILEVEL, "writing").writingTasks ?? [];
      const maxes = tasks.map((t) => t.max);
      const max = maxes.every((m) => m !== null)
        ? (maxes as number[]).reduce((a, b) => a + b, 0)
        : null;
      return { score75: writingScore75(rawScore), raw: rawScore, rawMax: max };
    }
  }
}

const STATE_OF = {
  IN_PROGRESS: "in_progress",
  AWAITING_UPLOAD: "awaiting_upload",
  MARKING: "marking",
  DONE: "done",
} as const;

/** Every sitting in the last `days`, newest first. */
export async function recentSittings(days = 60): Promise<SittingRow[]> {
  // Plain arithmetic on the instant, not on the machine's calendar:
  // setDate() walks the server's own days and drifts across a time zone.
  const since = new Date(Date.now() - days * 24 * 60 * 60_000);

  const rows = await prisma.sitting.findMany({
    where: { date: { gte: since } },
    // Newest day first, but in candidate order within a day — that is the
    // order the desk works through them.
    orderBy: [{ date: "desc" }, { number: "asc" }],
    include: {
      student: true,
      sections: { include: { pages: { orderBy: { order: "asc" } } } },
      sends: { orderBy: { at: "desc" }, take: 1 },
    },
  });

  return rows.map((row) => {
    const sections: SittingRow["sections"] = {};
    for (const s of row.sections) {
      sections[SECTION_OF[s.skill]] = {
        state: STATE_OF[s.state],
        ...scoreOf(s.skill, s.rawScore, s.score75),
      };
    }

    const writing = row.sections.find((s) => s.skill === "WRITING");
    const last = row.sends[0];

    return {
      id: row.id,
      number: row.number,
      name: [row.student.firstName, row.student.lastName].filter(Boolean).join(" "),
      username: row.student.username,
      date: isoDate(row.date),
      kind: row.kind === "FULL" ? "full" : "single",
      sections,
      writingPages: (writing?.pages ?? []).map((p) => ({
        id: p.id,
        url: workUrl(p.mediaId),
      })),
      result: {
        status: row.resultSentAt ? "sent" : last && !last.ok ? "failed" : "waiting",
        message: row.resultSentAt ? resultMessage(row, sections) : null,
      },
    };
  });
}

export const SECTION_NAMES: Record<Section, string> = {
  L: "Listening",
  R: "Reading",
  W: "Writing",
  S: "Speaking",
};

/** A sitting's sections in the shape `overall` and `resultMessage` want. */
export function scoreOfSection(
  sections: { skill: Skill; rawScore: number | null; score75: number | null }[],
): SittingRow["sections"] {
  const out: SittingRow["sections"] = {};
  for (const s of sections) {
    out[SECTION_OF[s.skill]] = { state: "done", ...scoreOf(s.skill, s.rawScore, s.score75) };
  }
  return out;
}

/**
 * A sitting's score out of 75 and the level it comes to.
 *
 * One function, because three screens print it: the message the bot sends,
 * the panel's copy of that message, and the student's own profile page. A
 * second copy of this arithmetic anywhere would be a bug waiting for
 * somebody to notice the two disagreeing.
 *
 * Null when nothing in the sitting has a conversion — Writing on its own,
 * today — in which case there is no average to report.
 */
export function overall(
  sections: SittingRow["sections"],
): { average: number; level: string } | null {
  const scored = (["L", "R", "W", "S"] as Section[])
    .map((k) => sections[k]?.score75)
    .filter((v): v is number => v !== null && v !== undefined);
  if (scored.length === 0) return null;
  const average = Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10;
  // The cut-offs live in spec.ts and nowhere else. They were typed out
  // again here, which is the one thing CLAUDE.md says a number may not do.
  return { average, level: levelFor75(average) };
}

/**
 * The exact text the bot sends. Built here rather than stored so the panel
 * and the bot cannot drift; §6 of docs/centre-build.md fixes the wording.
 */
export function resultMessage(
  row: { date: Date; kind: "FULL" | "SINGLE" },
  sections: SittingRow["sections"],
): string {
  const order: Section[] = ["L", "R", "W", "S"];
  const taken = order.filter((k) => sections[k]);
  const lines = taken.map((k) => {
    const s = sections[k]!;
    return `${SECTION_NAMES[k]}: ${s.score75 === null ? `${s.raw} raw` : `${s.score75} / 75`}`;
  });

  const head = `CeferMock · mock result\n${shortDate(row.date)} · ${
    row.kind === "FULL" ? "Full mock" : `${SECTION_NAMES[taken[0]]} only`
  }`;

  const total = overall(sections);
  if (!total) return `${head}\n\n${lines.join("\n")}`;
  const tail =
    taken.length > 1
      ? `Average: ${total.average} → ${total.level}`
      : `Level (this section only): ${total.level}`;
  return `${head}\n\n${lines.join("\n")}\n\n${tail}`;
}

/** The active teacher for each marked section, with their queue length. */
/**
 * The names the Sittings panel prints beside a section that is with a
 * teacher. Read from TeacherRole — the Telegram teachers — because the
 * password accounts that used to answer this are retired.
 */
export async function teacherNames(): Promise<Partial<Record<Section, string>>> {
  const rows = await prisma.teacherRole.findMany({
    where: { mark: { hasSome: ["WRITING", "SPEAKING"] } },
    select: {
      mark: true,
      student: { select: { firstName: true, lastName: true, fullName: true } },
    },
  });

  const names: Partial<Record<Section, string>> = {};
  for (const row of rows) {
    const name = row.student.fullName ?? [row.student.firstName, row.student.lastName].filter(Boolean).join(" ");
    if (row.mark.includes("WRITING")) names.W ??= name;
    if (row.mark.includes("SPEAKING")) names.S ??= name;
  }
  return names;
}

/* ------------------------------------------------------------- marking -- */

/**
 * What is waiting to be marked, oldest first.
 *
 * Carries the candidate number and nothing else. The teacher's screen is
 * built so the name is not available to leak.
 */
/** Where it was sat, and whether the pages were late. */
function tagsOf(row: {
  lateUpload: boolean;
  sitting: { booking: { place: "CENTRE" | "ONLINE" } | null };
}): AttemptTag[] {
  const tags: AttemptTag[] = [];
  // Sittings made before booking existed have no booking; those were all
  // at the centre, which is what the absence means.
  tags.push(row.sitting.booking?.place === "ONLINE" ? "online" : "centre");
  if (row.lateUpload) tags.push("late");
  return tags;
}

export async function markingQueue(section: "W" | "S"): Promise<QueueItem[]> {
  const rows = await prisma.sittingSection.findMany({
    where: { skill: SKILL_OF[section], state: "MARKING" },
    orderBy: { sitting: { date: "asc" } },
    select: {
      id: true,
      lateUpload: true,
      sitting: { select: { number: true, date: true, booking: { select: { place: true } } } },
      _count: { select: { pages: true, recordings: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    number: r.sitting.number,
    date: isoDate(r.sitting.date),
    count: section === "W" ? r._count.pages : r._count.recordings,
    tags: tagsOf(r),
  }));
}

/** The last few this teacher marked, with the score they gave. */
export async function markedRecently(
  section: "W" | "S",
  markedById: string,
): Promise<RecentItem[]> {
  const rows = await prisma.sittingSection.findMany({
    where: { skill: SKILL_OF[section], state: "DONE", markedById },
    orderBy: { markedAt: "desc" },
    take: 8,
    select: {
      id: true,
      rawScore: true,
      score75: true,
      skill: true,
      sitting: { select: { number: true } },
    },
  });
  return rows.map((r) => {
    const { score75, raw } = scoreOf(r.skill, r.rawScore, r.score75);
    return {
      id: r.id,
      number: r.sitting.number,
      score: score75 === null ? `${raw ?? 0} raw` : String(score75),
    };
  });
}

/**
 * One piece of work to mark. Deliberately selects no student fields at all:
 * the name cannot leak from a query that never asks for it.
 */
export async function markingItem(
  section: "W" | "S",
  id: string,
): Promise<MarkingItem | null> {
  const row = await prisma.sittingSection.findFirst({
    where: { id, skill: SKILL_OF[section], state: "MARKING" },
    select: {
      id: true,
      lateUpload: true,
      sitting: { select: { number: true, date: true, booking: { select: { place: true } } } },
      pages: { orderBy: { order: "asc" }, select: { id: true, mediaId: true } },
      recordings: { orderBy: { part: "asc" }, select: { part: true, mediaId: true, seconds: true } },
      paper: { select: { parts: { orderBy: { number: "asc" }, select: { number: true, title: true } } } },
    },
  });
  if (!row) return null;

  const shape = shapeOf(MULTILEVEL, "speaking").speakingParts ?? [];

  return {
    id: row.id,
    number: row.sitting.number,
    date: isoDate(row.sitting.date),
    tags: tagsOf(row),
    ...(section === "W"
      ? { pages: row.pages.map((p) => ({ id: p.id, url: workUrl(p.mediaId) })) }
      : {
          recordings: row.recordings.map((r) => ({
            // Which official stage this part belongs to is spec.ts's business.
            stage: shape.find((p) => p.part === r.part)?.stage ?? "1.1",
            part: r.part,
            question:
              row.paper?.parts.find((p) => p.number === r.part)?.title ||
              `Question ${r.part}`,
            url: workUrl(r.mediaId),
            seconds: r.seconds,
          })),
        }),
  };
}

/** What the marking panel takes marks out of. Straight from spec.ts. */
export function markParts(section: "W" | "S"): MarkPart[] {
  if (section === "W") {
    const tasks = shapeOf(MULTILEVEL, "writing").writingTasks ?? [];
    return tasks.map((t) => ({
      key: t.task,
      label: `${t.name} · ${wordGuidance(t)}`,
      max: t.max,
    }));
  }
  const stages = shapeOf(MULTILEVEL, "speaking").speakingStages ?? [];
  return stages.map((s) => ({ key: s.stage, max: s.max }));
}

/** The raw-to-75 lookup, or null where the board publishes none. */
export function markConversion(section: "W" | "S"): Conversion {
  if (section === "W") return null;
  const stages = shapeOf(MULTILEVEL, "speaking").speakingStages ?? [];
  const max = stages.reduce((t, s) => t + s.max, 0);
  const table: Array<[number, number]> = [];
  for (let raw = 0; raw <= max; raw += 0.5) {
    const score = speakingScore75(raw);
    if (score !== null) table.push([raw, score]);
  }
  return table;
}

export { SKILL_OF, SECTION_OF, isoDate, scoreOf };
export type { SpecSection };
