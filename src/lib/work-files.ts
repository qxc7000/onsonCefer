import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { roleOf } from "@/lib/teach/roles";

/**
 * A candidate's own work: Writing photos and Speaking recordings.
 *
 * These are not exam files. A Writing page carries somebody's
 * handwriting and, until the answer sheet changes, their name; a
 * recording carries their voice. They were served from `/api/media`,
 * which checks nothing and answers `public, max-age=31536000, immutable`
 * — so any proxy could keep a copy, and a teacher whose role was taken
 * away kept working links in their browser history. The ids are random,
 * but a link that leaks opens for anyone.
 *
 * So they move here, where three people and no one else may look:
 *
 * - the owner,
 * - the teacher who holds that section,
 * - the student whose work it is.
 *
 * Paper audio and Speaking pictures stay on `/api/media`: they are the
 * exam, the same for everybody, and worth caching hard.
 */

export type WorkFile = { mediaId: string; sittingId: string; studentId: string; skill: "writing" | "speaking" };

/** What a work id is, and whose it is. Null when there is no such file. */
export async function findWork(id: string): Promise<WorkFile | null> {
  const page = await prisma.writingPage.findFirst({
    where: { mediaId: id },
    select: { mediaId: true, section: { select: { sittingId: true, sitting: { select: { studentId: true } } } } },
  });
  if (page) {
    return {
      mediaId: page.mediaId,
      sittingId: page.section.sittingId,
      studentId: page.section.sitting.studentId,
      skill: "writing",
    };
  }

  const recording = await prisma.recording.findFirst({
    where: { mediaId: id },
    select: { mediaId: true, section: { select: { sittingId: true, skill: true, sitting: { select: { studentId: true } } } } },
  });
  if (recording) {
    return {
      mediaId: recording.mediaId,
      sittingId: recording.section.sittingId,
      studentId: recording.section.sitting.studentId,
      skill: SKILL_FROM_DB[recording.section.skill] === "speaking" ? "speaking" : "writing",
    };
  }
  return null;
}

/**
 * Whether whoever is asking may open this file.
 *
 * Refusals are 404, never 403: the ids are random, and confirming that
 * one exists tells somebody with a stolen link that they have something
 * real.
 */
export async function mayOpenWork(work: WorkFile): Promise<boolean> {
  const staff = await currentStaff().catch(() => null);
  if (staff) return true;

  const studentId = await currentStudentId();
  if (!studentId) return false;
  if (studentId === work.studentId) return true;

  const role = await roleOf(studentId);
  return role?.mark.includes(work.skill) ?? false;
}
