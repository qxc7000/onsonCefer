import { record } from "@/lib/admin/audit";
import { markParts } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";

/**
 * Storing one teacher's marks.
 *
 * Shared by the two ways a teacher can reach the queue: a staff account
 * at /admin/mark, and a Telegram teacher at /teach. Who is allowed to be
 * there is decided by the caller — the two have different sessions — and
 * everything after that is the same, so a mark means the same thing
 * however it was entered.
 *
 * `markedById` holds whichever id signed in: a staff User id, or a
 * teacher's Student id. The audit line says which, so the history is
 * never ambiguous.
 */
export class MarkRefused extends Error {}

export async function applyMarks(
  itemId: string,
  marks: Record<string, number>,
  by: { id: string; kind: "staff" | "teacher" },
): Promise<{ section: "W" | "S" }> {
  const row = await prisma.sittingSection.findUnique({
    where: { id: itemId },
    select: { id: true, skill: true, state: true, sittingId: true },
  });
  if (!row) throw new MarkRefused("That work is no longer in the queue.");
  if (row.skill !== "WRITING" && row.skill !== "SPEAKING") {
    throw new MarkRefused("That section is not marked by hand.");
  }
  if (row.state !== "MARKING") {
    throw new MarkRefused("That work is not waiting to be marked.");
  }

  const section = row.skill === "WRITING" ? "W" : "S";
  const parts = markParts(section);
  const given: Array<{ key: string; value: number; maxValue: number | null }> = [];
  for (const part of parts) {
    const value = marks[part.key];
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new MarkRefused(`Part ${part.key} has no mark.`);
    }
    if (value < 0) throw new MarkRefused(`Part ${part.key} cannot be below zero.`);
    if (part.max !== null && value > part.max) {
      throw new MarkRefused(`Part ${part.key} is out of ${part.max}.`);
    }
    given.push({ key: part.key, value, maxValue: part.max });
  }
  const rawScore = given.reduce((t, m) => t + m.value, 0);

  // One transaction: the marks, the score, the log and the state move
  // together, or none of them do.
  await prisma.$transaction(async (tx) => {
    await tx.mark.deleteMany({ where: { sectionId: row.id } });
    await tx.mark.createMany({ data: given.map((m) => ({ sectionId: row.id, ...m })) });
    await tx.sittingSection.update({
      where: { id: row.id },
      data: {
        rawScore,
        // score75 is derived from spec.ts when the result is read, never
        // frozen here, so a corrected conversion corrects old results too.
        state: "DONE",
        markedById: by.id,
        markedAt: new Date(),
      },
    });
    await record(
      {
        // The audit log's userId is a staff id; a Telegram teacher has
        // none, so they are named in the entry instead.
        userId: by.kind === "staff" ? by.id : null,
        action: "mark.submit",
        entity: "SittingSection",
        entityId: row.id,
        after: { rawScore, marks: given, ...(by.kind === "teacher" ? { teacherStudentId: by.id } : {}) },
      },
      tx,
    );
  });

  return { section };
}
