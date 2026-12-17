import { record } from "@/lib/admin/audit";
import { resultMessage } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { MULTILEVEL, listeningReadingScore75, shapeOf, speakingScore75, writingScore75 } from "@/lib/exam/spec";
import { scrub, sendMessage } from "./api";

/**
 * Results.
 *
 * The conversation itself lives in src/bot. This is the other half of
 * what the bot does: once every section of a sitting is marked, the
 * result goes out, once, with the same wording the panel shows.
 */

/* ------------------------------------------------------------------ results */

const SECTION_OF = { LISTENING: "L", READING: "R", WRITING: "W", SPEAKING: "S" } as const;

function score75(skill: keyof typeof SECTION_OF, raw: number | null, stored: number | null) {
  if (raw === null) return { score75: stored, raw: null, rawMax: null };
  switch (skill) {
    case "LISTENING":
    case "READING": {
      const max = shapeOf(MULTILEVEL, skill === "LISTENING" ? "listening" : "reading").questions;
      return { score75: listeningReadingScore75(raw), raw, rawMax: max };
    }
    case "SPEAKING": {
      const stages = shapeOf(MULTILEVEL, "speaking").speakingStages ?? [];
      return { score75: speakingScore75(raw), raw, rawMax: stages.reduce((t, s) => t + s.max, 0) };
    }
    case "WRITING": {
      const tasks = shapeOf(MULTILEVEL, "writing").writingTasks ?? [];
      const maxes = tasks.map((t) => t.max);
      const max = maxes.every((m) => m !== null) ? (maxes as number[]).reduce((a, b) => a + b, 0) : null;
      return { score75: writingScore75(raw), raw, rawMax: max };
    }
  }
}

/**
 * Sittings whose every section is marked and whose result has not gone out.
 *
 * "Every section" is the rule that matters: a candidate who sat a full
 * mock must not learn their Reading score on the day and wait a week for
 * the rest. One message, once, when it is all in.
 */
export async function pendingResults(): Promise<
  { sittingId: string; telegramId: string; text: string }[]
> {
  const rows = await prisma.sitting.findMany({
    where: { resultSentAt: null },
    select: {
      id: true,
      date: true,
      kind: true,
      student: { select: { telegramId: true } },
      sections: { select: { skill: true, state: true, rawScore: true, score75: true } },
    },
  });

  const ready = [];
  for (const row of rows) {
    if (row.sections.length === 0) continue;
    if (!row.sections.every((s) => s.state === "DONE")) continue;

    const sections: Record<string, ReturnType<typeof score75>> = {};
    for (const s of row.sections) {
      sections[SECTION_OF[s.skill as keyof typeof SECTION_OF]] = score75(
        s.skill as keyof typeof SECTION_OF,
        s.rawScore,
        s.score75,
      );
    }
    ready.push({
      sittingId: row.id,
      telegramId: row.student.telegramId,
      // The same builder the panel uses, so the two can never drift.
      text: resultMessage(
        { date: row.date, kind: row.kind as "FULL" | "SINGLE" },
        sections as never,
      ),
    });
  }
  return ready;
}

/** Send one result, and record whether it arrived. */
export async function sendResult(item: {
  sittingId: string;
  telegramId: string;
  text: string;
}): Promise<void> {
  try {
    await sendMessage(item.telegramId, item.text);
    await prisma.$transaction([
      prisma.telegramSend.create({ data: { sittingId: item.sittingId, ok: true } }),
      // Stamped only on success, so a failed send is tried again next tick
      // rather than silently swallowed.
      prisma.sitting.update({
        where: { id: item.sittingId },
        data: { resultSentAt: new Date() },
      }),
    ]);
    await record({
      userId: null,
      action: "result.send",
      entity: "Sitting",
      entityId: item.sittingId,
      after: { to: item.telegramId },
    });
  } catch (error) {
    await prisma.telegramSend.create({
      data: {
        sittingId: item.sittingId,
        ok: false,
        error: scrub(error instanceof Error ? error.message : String(error)).slice(0, 400),
      },
    });
    throw error;
  }
}
