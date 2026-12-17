"use server";
// The online runner's server side. The same rules as the centre's actions:
// the clock comes from startedAt and only the server sets it, the browser's
// score is never believed, and a finished section is final.

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma";
import { record } from "@/lib/admin/audit";
import { currentStudentId } from "@/lib/auth/web-session";
import { shouldReplace, type SectionProgress } from "@/lib/centre/progress";
import { prisma } from "@/lib/db/client";
import { SKILL_TO_DB } from "@/lib/db/map";
import { gradePaper } from "@/lib/exam/grade";
import { MULTILEVEL, listeningReadingScore75, shapeOf, type SkillId } from "@/lib/exam/spec";

/** How long after the writing clock a student has to send their photos. */
const UPLOAD_WINDOW_SECONDS = 20 * 60;
import { getPaper } from "@/lib/db/papers";
import { rememberName, saveMedia } from "@/lib/media";

/** The section of this student's own attempt. Anything else is refused. */
async function sectionOf(sittingId: string, skill: SkillId) {
  const studentId = await currentStudentId();
  if (!studentId) throw new Error("Nobody is signed in.");
  const section = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: SKILL_TO_DB[skill], sitting: { studentId } },
    select: { id: true, state: true, paperId: true, progress: true },
  });
  if (!section) throw new Error("That section is not part of your test.");
  return section;
}

export async function beginSection(sittingId: string, skill: SkillId): Promise<void> {
  const row = await sectionOf(sittingId, skill);
  if (row.state !== "IN_PROGRESS") return;
  // Only while still null, so reloading cannot restart the clock.
  await prisma.sittingSection.updateMany({
    where: { id: row.id, startedAt: null },
    data: { startedAt: new Date() },
  });
}

export async function saveProgress(
  sittingId: string,
  skill: SkillId,
  progress: SectionProgress,
): Promise<void> {
  const row = await sectionOf(sittingId, skill);
  if (row.state !== "IN_PROGRESS") return;
  // Work is only ever added, so a save holding less came from a stale tab.
  if (!shouldReplace(progress, (row.progress as SectionProgress | null) ?? {})) return;
  await prisma.sittingSection.update({
    where: { id: row.id },
    data: { progress: { ...progress, savedAt: Date.now() } as Prisma.InputJsonValue, progressAt: new Date() },
  });
}

export async function finishCounted(
  sittingId: string,
  skill: "listening" | "reading",
  result: { answers: Record<string, string> },
): Promise<void> {
  const row = await sectionOf(sittingId, skill);
  if (row.state === "DONE") return;

  // Graded here from the stored paper. The browser's own count is never
  // asked for and never believed.
  let correct = 0;
  if (row.paperId) {
    const paper = await prisma.paper.findUnique({ where: { id: row.paperId }, select: { slug: true } });
    const loaded = paper ? await getPaper("multilevel", skill, paper.slug) : null;
    if (loaded) correct = gradePaper(loaded, result.answers).score;
  }
  const outOf = shapeOf(MULTILEVEL, skill).questions;

  await prisma.$transaction(async (tx) => {
    await tx.sittingSection.update({
      where: { id: row.id },
      data: {
        rawScore: correct,
        score75: listeningReadingScore75(correct),
        state: "DONE",
        markedAt: new Date(),
      },
    });
    await record(
      {
        userId: null,
        action: "mark.submit",
        entity: "SittingSection",
        entityId: row.id,
        after: { section: skill, rawScore: correct, outOf, online: true },
      },
      tx,
    );
  });
  revalidatePath("/admin/sittings");
  revalidatePath("/profile");
}

/** Writing at home: the clock is over, the photos come next. */
export async function finishWriting(sittingId: string): Promise<void> {
  const row = await sectionOf(sittingId, "writing");
  if (row.state !== "IN_PROGRESS") return;
  await prisma.sittingSection.update({ where: { id: row.id }, data: { state: "AWAITING_UPLOAD" } });
  revalidatePath("/admin/sittings");
}

export async function uploadRecording(form: FormData): Promise<void> {
  const sittingId = String(form.get("sittingId") ?? "");
  const part = Number(form.get("part"));
  const seconds = Math.max(0, Math.round(Number(form.get("seconds")) || 0));
  const audio = form.get("audio");

  const shape = shapeOf(MULTILEVEL, "speaking").speakingParts ?? [];
  if (!Number.isInteger(part) || !shape.some((p) => p.part === part)) {
    throw new Error(`Part ${part} is not a part of this exam.`);
  }
  if (!(audio instanceof File) || audio.size === 0) throw new Error("That recording arrived empty.");

  const row = await sectionOf(sittingId, "speaking");
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const type = audio.type && audio.type !== "" ? audio.type.split(";")[0] : "audio/webm";
  const saved = await saveMedia(bytes, type);
  await rememberName(saved.id, `online sitting ${sittingId} part ${part}`, saved.bytes, type);

  await prisma.recording.upsert({
    where: { sectionId_part: { sectionId: row.id, part } },
    create: { sectionId: row.id, part, mediaId: saved.id, seconds },
    update: { mediaId: saved.id, seconds },
  });
}

export async function finishSpeaking(sittingId: string): Promise<void> {
  const row = await sectionOf(sittingId, "speaking");
  if (row.state === "MARKING" || row.state === "DONE") return;
  const expected = (shapeOf(MULTILEVEL, "speaking").speakingParts ?? []).length;
  const stored = await prisma.recording.count({ where: { sectionId: row.id } });
  if (stored < expected) throw new Error(`Only ${stored} of ${expected} answers were saved.`);
  await prisma.sittingSection.update({ where: { id: row.id }, data: { state: "MARKING" } });
  revalidatePath("/admin/sittings");
  revalidatePath("/admin/mark/speaking");
}

/** The clock ran out while nobody was at the screen. */
export async function handInExpired(sittingId: string, skill: SkillId): Promise<void> {
  const row = await sectionOf(sittingId, skill);
  if (row.state !== "IN_PROGRESS") return;
  if (skill === "listening" || skill === "reading") {
    const saved = (row.progress as SectionProgress | null)?.sheet ?? {};
    await finishCounted(sittingId, skill, { answers: saved });
    return;
  }
  if (skill === "writing") return finishWriting(sittingId);
  await finishSpeaking(sittingId);
}

/**
 * The photographed Writing pages, from a student at home.
 *
 * The 20-minute window starts when the writing clock ends. Pages that
 * arrive after it are still taken — refusing them would lose the work —
 * but marked late, so the teacher sees it and the centre can decide.
 */
export async function uploadWriting(form: FormData): Promise<void> {
  const sittingId = String(form.get("sittingId") ?? "");
  const row = await sectionOf(sittingId, "writing");
  const pages = form.getAll("pages").filter((p): p is File => p instanceof File && p.size > 0);
  if (pages.length === 0) throw new Error("No pages arrived.");

  const section = await prisma.sittingSection.findUnique({
    where: { id: row.id },
    select: { startedAt: true },
  });
  const writingSeconds = MULTILEVEL.sections.find((s) => s.id === "writing")?.seconds ?? 0;
  const deadline = section?.startedAt
    ? section.startedAt.getTime() + (writingSeconds + UPLOAD_WINDOW_SECONDS) * 1000
    : null;
  const late = deadline !== null && Date.now() > deadline;

  let order = await prisma.writingPage.count({ where: { sectionId: row.id } });
  for (const page of pages) {
    const bytes = new Uint8Array(await page.arrayBuffer());
    const type = page.type && page.type !== "" ? page.type.split(";")[0] : "image/jpeg";
    const saved = await saveMedia(bytes, type);
    await rememberName(saved.id, `writing ${sittingId} page ${order + 1}`, saved.bytes, type);
    await prisma.writingPage.create({
      data: { sectionId: row.id, mediaId: saved.id, order: order++ },
    });
  }

  await prisma.sittingSection.update({
    where: { id: row.id },
    data: { state: "MARKING", lateUpload: late },
  });
  await record({
    userId: null,
    action: "page.upload",
    entity: "SittingSection",
    entityId: row.id,
    after: { pages: pages.length, online: true, late },
  });
  revalidatePath("/admin/sittings");
}
