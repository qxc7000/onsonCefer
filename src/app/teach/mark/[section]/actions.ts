"use server";

import { revalidatePath } from "next/cache";
import { currentStaff } from "@/lib/admin/auth";
import { MarkRefused, applyMarks } from "@/lib/admin/marking";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { mayMark } from "@/lib/teach/roles";

/**
 * Storing a mark, from either door: the teacher whose section it is, or
 * the owner.
 *
 * Checked here as well as on the page, because a server action is one
 * POST away from anybody signed in and the page check protects the page,
 * not this. `markedById` keeps whichever id did it — a staff User id or
 * a teacher's Student id — and the audit line says which.
 */
export async function submitMarks(itemId: string, marks: Record<string, number>): Promise<void> {
  const row = await prisma.sittingSection.findUnique({
    where: { id: itemId },
    select: { skill: true },
  });
  if (!row) throw new Error("That work is no longer in the queue.");

  const staff = await currentStaff();
  const by = staff
    ? { id: staff.id, kind: "staff" as const }
    : await (async () => {
        const studentId = await currentStudentId();
        if (!studentId) throw new Error("Not signed in.");
        if (!(await mayMark(SKILL_FROM_DB[row.skill]))) {
          throw new Error("That section is not yours to mark.");
        }
        return { id: studentId, kind: "teacher" as const };
      })();

  try {
    await applyMarks(itemId, marks, by);
  } catch (error) {
    if (error instanceof MarkRefused) throw new Error(error.message);
    throw error;
  }

  revalidatePath(`/teach/mark/${row.skill === "WRITING" ? "writing" : "speaking"}`);
  revalidatePath("/teach");
  revalidatePath("/admin");
  revalidatePath("/admin/sittings");
}
