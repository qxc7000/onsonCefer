"use server";

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { removeRole, setRole, type Role } from "@/lib/teach/roles";
import { prisma } from "@/lib/db/client";
import { BOT } from "@/bot/messages";
import { sendMessage, scrub } from "@/lib/telegram/api";

const SITE = process.env.SITE_URL ?? "https://cefermock.chinozlik.uz";

/**
 * Make somebody a teacher, or change what they mark.
 *
 * One teacher per section: giving Writing to one person takes it from
 * whoever had it, in the same transaction, so there is never a moment
 * with two owners or none.
 */
export async function saveTeacher(userId: string, role: Role): Promise<void> {
  const staff = await requireSuperAdmin();
  await setRole(userId, role);
  await record({
    userId: staff.id,
    action: "teacher.set",
    entity: "Student",
    entityId: userId,
    after: { review: role.review, mark: role.mark },
  });

  const student = await prisma.student.findUnique({ where: { id: userId }, select: { telegramId: true, lang: true } });
  if (student) {
    const lang = student.lang === "EN" ? "en" : "uz";
    try {
      await sendMessage(student.telegramId, BOT[lang].teacherMade(SITE));
    } catch (error) {
      // Telling them is a courtesy; the role is already theirs.
      console.error("teacher notice:", scrub(error instanceof Error ? error.message : String(error)));
    }
  }
  revalidatePath("/admin/teachers");
}

export async function removeTeacher(userId: string): Promise<void> {
  const staff = await requireSuperAdmin();
  await removeRole(userId);
  await record({ userId: staff.id, action: "teacher.remove", entity: "Student", entityId: userId, after: {} });
  revalidatePath("/admin/teachers");
}
