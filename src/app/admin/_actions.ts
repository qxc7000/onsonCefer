"use server";
// Server actions the admin views call. Every one checks the session and role
// on the server and writes an AuditLog row where centre-build.md says so.

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Section } from "@/components/admin/types";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { sessionCookie } from "@/lib/admin/session";
import { SKILL_OF } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { saveMedia, rememberName } from "@/lib/media";
import { failed, ok, type ActionResult } from "@/lib/admin/result";

function refresh(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/sittings");
  revalidatePath("/admin/teachers");
  revalidatePath("/teach/mark/writing");
  revalidatePath("/teach/mark/speaking");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(sessionCookie.name);
  redirect("/admin/login");
}

/* ------------------------------------------------------------ sittings -- */

/** The Writing section of a sitting, or null. */
async function writingSection(sittingId: string) {
  const section = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: "WRITING" },
    select: { id: true, state: true },
  });
  return section;
}

/**
 * The Writing section, ready to be changed, or the sentence to show.
 *
 * Pages lock the moment they go to the teacher. This used to throw, and
 * a thrown message is the one thing a production build will not show the
 * owner.
 */
async function unlockedWriting(sittingId: string) {
  const section = await writingSection(sittingId);
  if (!section) return { ok: false as const, error: "This sitting has no Writing section." };
  if (section.state !== "AWAITING_UPLOAD") {
    return { ok: false as const, error: "These pages have gone to the teacher already." };
  }
  return { ok: true as const, section };
}

export async function uploadPages(sittingId: string, files: File[]): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const found = await unlockedWriting(sittingId);
  if (!found.ok) return failed(found.error);
  const { section } = found;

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
      return failed(
        `${file.name} is a HEIC photo, which browsers cannot show. Export it as JPEG and upload that.`,
      );
    }
    if (!/^image\/(jpeg|png)$/i.test(file.type)) {
      return failed(`${file.name} is not a JPEG or PNG.`);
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
  return ok();
}

export async function removePage(sittingId: string, pageId: string): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const found = await unlockedWriting(sittingId);
  if (!found.ok) return failed(found.error);
  const { section } = found;

  const page = await prisma.writingPage.findFirst({
    where: { id: pageId, sectionId: section.id },
    select: { id: true, mediaId: true, order: true },
  });
  if (!page) return failed("That page is already gone.");

  await prisma.writingPage.delete({ where: { id: page.id } });
  await record({
    userId: staff.id,
    action: "page.remove",
    entity: "WritingPage",
    entityId: page.id,
    before: { sittingId, order: page.order, mediaId: page.mediaId },
  });
  refresh();
  return ok();
}

export async function reorderPages(sittingId: string, pageIds: string[]): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const found = await unlockedWriting(sittingId);
  if (!found.ok) return failed(found.error);
  const { section } = found;

  const existing = await prisma.writingPage.findMany({
    where: { sectionId: section.id },
    select: { id: true, order: true },
  });
  const known = new Set(existing.map((p) => p.id));
  if (pageIds.length !== known.size || pageIds.some((id) => !known.has(id))) {
    return failed("That page order does not match this script.");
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
  return ok();
}

export async function sendWriting(sittingId: string): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const found = await unlockedWriting(sittingId);
  if (!found.ok) return failed(found.error);
  const { section } = found;

  const pages = await prisma.writingPage.count({ where: { sectionId: section.id } });
  if (pages === 0) return failed("Upload at least one page first.");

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
  return ok();
}

export async function reopenSection(sittingId: string, section: Section): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  const row = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: SKILL_OF[section] },
    select: { id: true, state: true, rawScore: true, score75: true, marks: true },
  });
  if (!row) return failed("This sitting has no such section.");
  if (row.state !== "DONE") return failed("That section is not marked yet, so there is nothing to reopen.");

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
  return ok();
}

export async function resendResult(sittingId: string): Promise<ActionResult> {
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
  return failed("Telegram is not configured, so nothing was sent.");
}


