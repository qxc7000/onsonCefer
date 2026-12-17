import type { Skill } from "@/generated/prisma";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB, SKILL_TO_DB } from "@/lib/db/map";
import type { SkillId } from "@/lib/exam/spec";

/**
 * Teachers are Telegram users the owner picked, not password accounts.
 *
 * The staff logins in lib/admin are a different thing and still work: the
 * owner signs in with one, and so do any teacher accounts made before this
 * existed. What this adds is a second, lighter kind of teacher who logs in
 * the way students do and only ever sees their own marking queue.
 */

export type Role = { review: boolean; mark: SkillId[] };

export async function roleOf(studentId: string): Promise<Role | null> {
  const row = await prisma.teacherRole.findUnique({
    where: { studentId },
    select: { review: true, mark: true },
  });
  if (!row) return null;
  return { review: row.review, mark: row.mark.map((s) => SKILL_FROM_DB[s]) };
}

/** The signed-in student's role, or null. */
export async function currentRole(): Promise<Role | null> {
  const studentId = await currentStudentId();
  return studentId ? roleOf(studentId) : null;
}

export async function isTeacher(): Promise<boolean> {
  return (await currentRole()) !== null;
}

/** Whether the person signed in may mark this section. */
export async function mayMark(skill: SkillId): Promise<boolean> {
  const role = await currentRole();
  return role?.mark.includes(skill) ?? false;
}

/**
 * Give somebody a role, taking each of their sections off whoever had it.
 *
 * One teacher per section is the rule, and it is kept here rather than in
 * the database because "only one row may claim LISTENING" is not a
 * constraint Postgres will write for us. The whole swap is one
 * transaction, so there is never a moment with two owners or none.
 */
export async function setRole(studentId: string, role: Role): Promise<void> {
  const mark = role.mark.map((s) => SKILL_TO_DB[s]);
  await prisma.$transaction(async (tx) => {
    if (mark.length > 0) {
      const others = await tx.teacherRole.findMany({
        where: { studentId: { not: studentId }, mark: { hasSome: mark } },
        select: { id: true, mark: true },
      });
      for (const other of others) {
        await tx.teacherRole.update({
          where: { id: other.id },
          data: { mark: other.mark.filter((s: Skill) => !mark.includes(s)) },
        });
      }
    }
    await tx.teacherRole.upsert({
      where: { studentId },
      update: { review: role.review, mark },
      create: { studentId, review: role.review, mark },
    });
  });
}

export async function removeRole(studentId: string): Promise<void> {
  await prisma.teacherRole.deleteMany({ where: { studentId } });
}
