"use server";

import { revalidatePath } from "next/cache";
import { MarkRefused, applyMarks } from "@/lib/admin/marking";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { mayMark } from "@/lib/teach/roles";

/**
 * A Telegram teacher storing their marks.
 *
 * The role is checked here as well as on the page: a server action is one
 * POST away from anybody signed in, and the page check protects the page,
 * not this.
 */
export async function submitMarks(itemId: string, marks: Record<string, number>): Promise<void> {
  const studentId = await currentStudentId();
  if (!studentId) throw new Error("Not signed in.");

  const row = await prisma.sittingSection.findUnique({
    where: { id: itemId },
    select: { skill: true },
  });
  if (!row) throw new Error("That work is no longer in the queue.");
  if (!(await mayMark(SKILL_FROM_DB[row.skill]))) {
    throw new Error("That section is not yours to mark.");
  }

  try {
    await applyMarks(itemId, marks, { id: studentId, kind: "teacher" });
  } catch (error) {
    if (error instanceof MarkRefused) throw new Error(error.message);
    throw error;
  }

  revalidatePath(`/teach/${row.skill === "WRITING" ? "writing" : "speaking"}`);
  revalidatePath("/admin/sittings");
}
