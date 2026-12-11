"use server";
// Server actions the admin views call. Every one checks the session and role
// on the server and writes an AuditLog row where centre-build.md says so.

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Section } from "@/components/admin/types";
import { record } from "@/lib/admin/audit";
import { NotAllowed, requireStaff, requireSuperAdmin } from "@/lib/admin/auth";
import { sessionCookie } from "@/lib/admin/session";
import { SKILL_OF, markParts } from "@/lib/admin/sittings";
import { replaceTeacher, resetPassword } from "@/lib/admin/users";
import { prisma } from "@/lib/db/client";
import { saveMedia, rememberName } from "@/lib/media";

function refresh(): void {
  revalidatePath("/admin/sittings");
  revalidatePath("/admin/teachers");
  revalidatePath("/admin/mark/writing");
  revalidatePath("/admin/mark/speaking");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(sessionCookie.name);
  redirect("/admin/login");
}

/* ------------------------------------------------------------ sittings -- */

/** The Writing section of a sitting, insisting it exists. */
async function writingSection(sittingId: string) {
  const section = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: "WRITING" },
    select: { id: true, state: true },
  });
  if (!section) throw new Error("This sitting has no Writing section.");
  return section;
}

/** Pages lock the moment they go to the teacher. */
function assertUnlocked(state: string): void {
  if (state !== "AWAITING_UPLOAD") {
    throw new NotAllowed(403, "These pages have gone to the teacher already.");
  }
}

export async function uploadPages(sittingId: string, files: File[]): Promise<void> {
  const staff = await requireSuperAdmin();
  const section = await writingSection(sittingId);
  assertUnlocked(section.state);

  const last = await prisma.writingPage.findFirst({
    where: { sectionId: section.id },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  let order = (last?.order ?? -1) + 1;

  for (const file of files) {
    // HEIC is refused rather than silently mangled: a page nobody can read
    // is worse than an upload that failed loudly.
    if (/heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
      throw new Error(
        `${file.name} is a HEIC photo, which browsers cannot show. Export it as JPEG and upload that.`,
      );
    }
    if (!/^image\/(jpeg|png)$/i.test(file.type)) {
      throw new Error(`${file.name} is not a JPEG or PNG.`);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const saved = await saveMedia(bytes, file.type);
    await rememberName(saved.id, file.name, saved.bytes, file.type);

    const page = await prisma.writingPage.create({
      data: { sectionId: section.id, mediaId: saved.id, order, uploadedById: staff.id },
    });
    await record({
      userId: staff.id,
      action: "page.upload",
      entity: "WritingPage",
      entityId: page.id,
      after: { sittingId, order, name: file.name },
    });
    order += 1;
  }
  refresh();
}

export async function removePage(sittingId: string, pageId: string): Promise<void> {
  const staff = await requireSuperAdmin();
  const section = await writingSection(sittingId);
  assertUnlocked(section.state);

  const page = await prisma.writingPage.findFirst({
    where: { id: pageId, sectionId: section.id },
    select: { id: true, mediaId: true, order: true },
  });
  if (!page) return;

  await prisma.writingPage.delete({ where: { id: page.id } });
  await record({
    userId: staff.id,
    action: "page.remove",
    entity: "WritingPage",
    entityId: page.id,
    before: { sittingId, order: page.order, mediaId: page.mediaId },
  });
  refresh();
}

export async function reorderPages(sittingId: string, pageIds: string[]): Promise<void> {
  const staff = await requireSuperAdmin();
  const section = await writingSection(sittingId);
  assertUnlocked(section.state);

  const existing = await prisma.writingPage.findMany({
    where: { sectionId: section.id },
    select: { id: true, order: true },
  });
  const known = new Set(existing.map((p) => p.id));
  if (pageIds.length !== known.size || pageIds.some((id) => !known.has(id))) {
    throw new Error("That page order does not match this script.");
  }

  await prisma.$transaction(async (tx) => {
    // Two passes: the order column is unique per section only by convention,
    // but shuffling in place still trips over itself without a gap.
    for (const [i, id] of pageIds.entries()) {
      await tx.writingPage.update({ where: { id }, data: { order: -1 - i } });
    }
    for (const [i, id] of pageIds.entries()) {
      await tx.writingPage.update({ where: { id }, data: { order: i } });
    }
    await record(
      {
        userId: staff.id,
        action: "pages.reorder",
        entity: "SittingSection",
        entityId: section.id,
        before: { order: existing.sort((a, b) => a.order - b.order).map((p) => p.id) },
        after: { order: pageIds },
      },
      tx,
    );
  });
  refresh();
}

export async function sendWriting(sittingId: string): Promise<void> {
  const staff = await requireSuperAdmin();
  const section = await writingSection(sittingId);
  assertUnlocked(section.state);

  const pages = await prisma.writingPage.count({ where: { sectionId: section.id } });
  if (pages === 0) throw new Error("Upload at least one page first.");

  await prisma.$transaction(async (tx) => {
    await tx.sittingSection.update({
      where: { id: section.id },
      data: { state: "MARKING" },
    });
    await record(
      {
        userId: staff.id,
        action: "pages.send",
        entity: "SittingSection",
        entityId: section.id,
        before: { state: "AWAITING_UPLOAD" },
        after: { state: "MARKING", pages },
      },
      tx,
    );
  });
  refresh();
}

export async function reopenSection(sittingId: string, section: Section): Promise<void> {
  const staff = await requireSuperAdmin();
  const row = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: SKILL_OF[section] },
    select: { id: true, state: true, rawScore: true, score75: true, marks: true },
  });
  if (!row || row.state !== "DONE") return;

  await prisma.$transaction(async (tx) => {
    await tx.sittingSection.update({
      where: { id: row.id },
      data: { state: "MARKING", markedById: null, markedAt: null },
    });
    // The marks themselves stay. What they were is the thing a dispute six
    // months later needs, so it goes in the log before anything changes.
    await record(
      {
        userId: staff.id,
        action: "mark.reopen",
        entity: "SittingSection",
        entityId: row.id,
        before: {
          state: "DONE",
          rawScore: row.rawScore,
          score75: row.score75,
          marks: row.marks.map((m) => ({ key: m.key, value: m.value })),
        },
        after: { state: "MARKING" },
      },
      tx,
    );
  });
  refresh();
}

export async function resendResult(sittingId: string): Promise<void> {
  const staff = await requireSuperAdmin();
  // The bot is step 4 of docs/centre-build.md. Recording the attempt and
  // failing honestly beats pretending a message went out.
  const send = await prisma.telegramSend.create({
    data: { sittingId, ok: false, error: "Telegram is not configured." },
  });
  await record({
    userId: staff.id,
    action: "result.resend",
    entity: "Sitting",
    entityId: sittingId,
    after: { ok: false, error: "Telegram is not configured.", sendId: send.id },
  });
  refresh();
  throw new Error("Telegram is not configured, so nothing was sent.");
}

/* ------------------------------------------------------------ teachers -- */

const ROLE_OF = { W: "WRITING_TEACHER", S: "SPEAKING_TEACHER" } as const;

export async function saveTeacher(
  section: "W" | "S",
  name: string,
  login: string,
): Promise<{ password: string }> {
  const staff = await requireSuperAdmin();
  const created = await replaceTeacher(ROLE_OF[section], name, login, staff.id);
  refresh();
  return { password: created.password };
}

export async function resetTeacherPassword(section: "W" | "S"): Promise<{ password: string }> {
  const staff = await requireSuperAdmin();
  const teacher = await prisma.user.findFirst({
    where: { role: ROLE_OF[section], active: true },
    select: { id: true },
  });
  if (!teacher) throw new Error("There is no teacher in that post yet.");
  const password = await resetPassword(teacher.id, staff.id);
  refresh();
  return { password };
}

/* ------------------------------------------------------------- marking -- */

export async function submitMarks(itemId: string, marks: Record<string, number>): Promise<void> {
  const row = await prisma.sittingSection.findUnique({
    where: { id: itemId },
    select: { id: true, skill: true, state: true, sittingId: true },
  });
  if (!row) throw new Error("That work is no longer in the queue.");
  if (row.skill !== "WRITING" && row.skill !== "SPEAKING") {
    throw new NotAllowed(403, "That section is not marked by hand.");
  }

  const section = row.skill === "WRITING" ? "W" : "S";
  // The Writing teacher cannot mark Speaking, and neither can mark a section
  // that is not with them.
  const staff = await requireStaff(section === "W" ? "writing-marking" : "speaking-marking");
  if (row.state !== "MARKING") {
    throw new NotAllowed(403, "That work is not waiting to be marked.");
  }

  const parts = markParts(section);
  const given: Array<{ key: string; value: number; maxValue: number | null }> = [];
  for (const part of parts) {
    const value = marks[part.key];
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new Error(`Part ${part.key} has no mark.`);
    }
    if (value < 0) throw new Error(`Part ${part.key} cannot be below zero.`);
    if (part.max !== null && value > part.max) {
      throw new Error(`Part ${part.key} is out of ${part.max}.`);
    }
    given.push({ key: part.key, value, maxValue: part.max });
  }
  const rawScore = given.reduce((t, m) => t + m.value, 0);

  // One transaction: the marks, the score, the log and the state move
  // together, or none of them do.
  await prisma.$transaction(async (tx) => {
    await tx.mark.deleteMany({ where: { sectionId: row.id } });
    await tx.mark.createMany({
      data: given.map((m) => ({ sectionId: row.id, ...m })),
    });
    await tx.sittingSection.update({
      where: { id: row.id },
      data: {
        rawScore,
        // score75 is derived from spec.ts when the result is read, never
        // frozen here, so a corrected conversion corrects old results too.
        state: "DONE",
        markedById: staff.id,
        markedAt: new Date(),
      },
    });
    await record(
      {
        userId: staff.id,
        action: "mark.submit",
        entity: "SittingSection",
        entityId: row.id,
        after: { rawScore, marks: given },
      },
      tx,
    );

    // The result goes out once every section of the sitting is marked. The
    // bot is step 4, so for now the sitting is simply left unsent.
    const open = await tx.sittingSection.count({
      where: { sittingId: row.sittingId, state: { not: "DONE" } },
    });
    if (open === 0) {
      await tx.telegramSend.create({
        data: {
          sittingId: row.sittingId,
          ok: false,
          error: "Telegram is not configured.",
        },
      });
    }
  });

  refresh();
}
