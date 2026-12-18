"use server";

import { revalidatePath } from "next/cache";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { currentRole } from "@/lib/teach/roles";

/**
 * One teacher's verdict on one part.
 *
 * Replaces their previous verdict on that part rather than adding a
 * second: a teacher who changes their mind has one opinion, not a
 * history of them. Other teachers' verdicts are untouched.
 */
export async function saveReview(
  paperId: string,
  part: number,
  good: boolean,
  comment: string,
): Promise<void> {
  const studentId = await currentStudentId();
  if (!studentId) throw new Error("Not signed in.");
  // Checked here as well as on the page: a server action is one POST away
  // from anybody signed in.
  if (!(await currentRole())) throw new Error("Reviewing is for teachers.");

  const paper = await prisma.paper.findFirst({
    where: { id: paperId, forReview: true },
    select: { id: true },
  });
  if (!paper) throw new Error("That paper is not out for review.");
  if (!Number.isInteger(part) || part < 1) throw new Error("That is not a part.");

  const text = comment.trim().slice(0, 2000);
  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany({ where: { paperId, part, studentId } });
    await tx.review.create({
      data: { paperId, part, studentId, good, comment: text === "" ? null : text },
    });
  });

  revalidatePath("/teach/review");
  revalidatePath(`/admin/papers/${paperId}/feedback`);
}
