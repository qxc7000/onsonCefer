"use server";
// Server actions for the centre PC flow.

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { CentreStudent } from "@/components/centre/CentreFlow";
import { CENTRE_ORDER, type CentreSkill } from "@/components/centre/CentreScreens";
import type { Ticket } from "@/components/centre/TicketsScreen";
import { record } from "@/lib/admin/audit";
import { claim, createLoginToken, statusOf, type LoginStatus } from "@/lib/auth/login";
import { createStudentToken, readStudentToken, studentCookie } from "@/lib/centre/session";
import { shouldReplace, type SectionProgress } from "@/lib/centre/progress";
import { paperInUse } from "@/lib/centre/papers";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB, SKILL_TO_DB } from "@/lib/db/map";
import { gradePaper } from "@/lib/exam/grade";
import { MULTILEVEL, listeningReadingScore75, shapeOf } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";
import { rememberName, saveMedia } from "@/lib/media";

/** The student signed in on this PC, or null. */
async function currentStudent() {
  const store = await cookies();
  return readStudentToken(store.get(studentCookie.name)?.value);
}

/** The student, insisting there is one. */
async function requireStudent() {
  const student = await currentStudent();
  if (!student) throw new Error("Nobody is signed in on this computer.");
  return student;
}

/**
 * Who is signed in on this PC, if anyone.
 *
 * The QR screen asks this whenever it comes back to the foreground. A
 * phone scanning the code leaves the browser, and coming back can restore
 * a cached page or a timer that was frozen while it was away — so the
 * session can exist while the screen still shows a dead QR code. Rather
 * than trust the timer, the screen asks.
 */
export async function whoami(): Promise<CentreStudent | null> {
  const student = await currentStudent();
  return student ? { firstName: student.firstName, username: student.username } : null;
}

export async function startLogin(): Promise<{ token: string; url: string; expiresAt: number }> {
  return createLoginToken("CENTRE");
}

/**
 * Where the code stands, and the session when it is confirmed.
 *
 * The cookie is set here and nowhere else, and only once: `claim` burns
 * the code in the same write that hands back the student, so a code
 * photographed off the screen cannot be redeemed twice. The screen is told
 * the status and the name; `whoami` is what it uses to learn the rest.
 */
export async function pollLogin(token: string): Promise<{ status: LoginStatus; name?: string }> {
  const status = await statusOf(token);
  if (status !== "confirmed") return { status };

  const student = await claim(token);
  // Another tab got there first between the two reads. The screen draws a
  // new code rather than pretending.
  if (!student) return { status: "expired" };

  const store = await cookies();
  store.set(
    studentCookie.name,
    await createStudentToken({
      studentId: student.id,
      firstName: student.firstName,
      username: student.username,
    }),
    studentCookie.options,
  );
  await record({
    userId: null,
    action: "student.sign-in",
    entity: "Student",
    entityId: student.id,
    after: { username: student.username },
  });

  return { status: "confirmed", name: student.firstName };
}

/** The section of this sitting, insisting it belongs to the signed-in student. */
async function sectionOfSitting(sittingId: string, skill: CentreSkill) {
  const student = await requireStudent();
  const section = await prisma.sittingSection.findFirst({
    where: { sittingId, skill: SKILL_TO_DB[skill], sitting: { studentId: student.studentId } },
    select: { id: true, state: true, paperId: true, progress: true },
  });
  if (!section) throw new Error("That section is not part of your sitting.");
  return section;
}

export async function finishCounted(
  sittingId: string,
  section: "listening" | "reading",
  result: { correct: number; total: number; answers: Record<string, string> },
): Promise<void> {
  const row = await sectionOfSitting(sittingId, section);
  if (row.state === "DONE") return;

  // The browser's count is ignored entirely. It is sent so the screen can
  // show progress, not so the server can believe it.
  let correct = 0;
  let total = 0;
  if (row.paperId) {
    const paper = await paperInUse(section);
    if (paper) {
      const graded = gradePaper(paper, result.answers);
      correct = graded.score;
      total = graded.total;
    }
  }
  const expected = shapeOf(MULTILEVEL, section).questions;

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
        after: {
          section,
          rawScore: correct,
          outOf: total || expected,
          // Kept so a disagreement can be looked at later rather than argued.
          claimedByBrowser: result.correct,
        },
      },
      tx,
    );
  });
  revalidatePath("/admin/sittings");
}

export async function finishWriting(sittingId: string): Promise<void> {
  const row = await sectionOfSitting(sittingId, "writing");
  if (row.state !== "IN_PROGRESS") return;
  await prisma.sittingSection.update({
    where: { id: row.id },
    data: { state: "AWAITING_UPLOAD" },
  });
  revalidatePath("/admin/sittings");
}

/**
 * Mark the moment a section is actually entered.
 *
 * Idempotent on purpose: it sets `startedAt` only while it is still null,
 * so reloading the page cannot restart the clock. That one `where` clause
 * is what stops a candidate reloading their way to unlimited time.
 */
export async function beginSection(sittingId: string, section: CentreSkill): Promise<void> {
  const row = await sectionOfSitting(sittingId, section);
  if (row.state !== "IN_PROGRESS") return;
  await prisma.sittingSection.updateMany({
    where: { id: row.id, startedAt: null },
    data: { startedAt: new Date() },
  });
}

/**
 * Save what the candidate has done so far.
 *
 * Called as they work, so a crash or a reload costs at most the few
 * seconds since the last save. It never touches the clock: time comes
 * from `startedAt`, which only the server sets, so this cannot be used to
 * buy more of it.
 */
export async function saveProgress(
  sittingId: string,
  section: CentreSkill,
  progress: SectionProgress,
): Promise<void> {
  const row = await sectionOfSitting(sittingId, section);
  // A finished section is final. A late save arriving after the hand-in
  // must not reopen it.
  if (row.state !== "IN_PROGRESS") return;

  // Work is only ever added during a section, so a save that holds less
  // than what is already stored is a bug somewhere upstream — a runner that
  // mounted empty, or a stale tab. Refuse it rather than lose answers.
  if (!shouldReplace(progress, (row.progress as SectionProgress | null) ?? {})) return;

  await prisma.sittingSection.update({
    where: { id: row.id },
    data: {
      progress: { ...progress, savedAt: Date.now() },
      progressAt: new Date(),
    },
  });
}

/**
 * Keep the session alive while an exam is open.
 *
 * The student cookie lasts four hours; a full mock plus the gaps between
 * sections can outlast it. Being signed out mid-Writing would lose the
 * attempt, which is the one thing that must never happen, so the runners
 * call this every few minutes and it re-issues the same session.
 */
export async function touchSession(): Promise<void> {
  const student = await requireStudent();
  const store = await cookies();
  store.set(studentCookie.name, await createStudentToken(student), studentCookie.options);
}

/**
 * The time ran out while nobody was at the screen — the PC was asleep, or
 * the tab was closed. Hand in whatever was saved rather than leaving the
 * section open forever.
 */
export async function handInExpired(sittingId: string, section: CentreSkill): Promise<void> {
  const row = await sectionOfSitting(sittingId, section);
  if (row.state !== "IN_PROGRESS") return;

  if (section === "listening" || section === "reading") {
    const saved = (row.progress as SectionProgress | null)?.sheet ?? {};
    // Graded on the server from what was saved, exactly as a normal
    // hand-in is. An unanswered question scores nothing, which is what
    // running out of time means anyway.
    await finishCounted(sittingId, section, { correct: 0, total: 0, answers: saved });
    return;
  }
  if (section === "writing") {
    await finishWriting(sittingId);
    return;
  }
  await finishSpeaking(sittingId);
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
  if (!(audio instanceof File) || audio.size === 0) {
    throw new Error("That recording arrived empty.");
  }

  const row = await sectionOfSitting(sittingId, "speaking");
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const type = audio.type && audio.type !== "" ? audio.type.split(";")[0] : "audio/webm";
  const saved = await saveMedia(bytes, type);
  await rememberName(saved.id, `sitting ${sittingId} part ${part}`, saved.bytes, type);

  // One row per part. A retry replaces that part rather than leaving two
  // recordings where the marking screen expects one.
  await prisma.recording.upsert({
    where: { sectionId_part: { sectionId: row.id, part } },
    create: { sectionId: row.id, part, mediaId: saved.id, seconds },
    update: { mediaId: saved.id, seconds },
  });
}

export async function finishSpeaking(sittingId: string): Promise<void> {
  const row = await sectionOfSitting(sittingId, "speaking");
  if (row.state === "MARKING" || row.state === "DONE") return;

  const expected = (shapeOf(MULTILEVEL, "speaking").speakingParts ?? []).length;
  const stored = await prisma.recording.count({ where: { sectionId: row.id } });
  if (stored < expected) {
    throw new Error(`Only ${stored} of ${expected} answers were saved. Call the desk.`);
  }

  await prisma.sittingSection.update({
    where: { id: row.id },
    data: { state: "MARKING" },
  });
  revalidatePath("/admin/sittings");
  revalidatePath("/admin/mark/speaking");
}

export async function studentLogout(): Promise<void> {
  const store = await cookies();
  store.delete(studentCookie.name);
}

/* ------------------------------------------------------------- tickets -- */

/**
 * What this student may sit on this computer right now.
 *
 * One ticket per section still to do inside a confirmed centre booking,
 * so a full mock is four tickets taken in order and a single section is
 * one. Nothing a student has not paid for appears here, which is the
 * whole point: the centre PC no longer offers a menu, it shows what they
 * bought.
 */
export async function myTickets(): Promise<Ticket[]> {
  const student = await requireStudent();
  const bookings = await prisma.booking.findMany({
    where: { studentId: student.studentId, status: "CONFIRMED", place: "CENTRE" },
    orderBy: { createdAt: "asc" },
    include: {
      paper: { select: { title: true } },
      sittings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { sections: { select: { skill: true, state: true } } },
      },
    },
  });

  const tickets: Ticket[] = [];
  for (const booking of bookings) {
    const skills: CentreSkill[] =
      booking.kind === "FULL" ? CENTRE_ORDER : [booking.kind.toLowerCase() as CentreSkill];
    const sitting = booking.sittings[0];
    // Every section finished: this booking is spent.
    if (sitting && sitting.sections.every((s) => s.state !== "IN_PROGRESS")) continue;

    for (const skill of skills) {
      const row = sitting?.sections.find((s) => SKILL_FROM_DB[s.skill] === skill);
      if (row && row.state !== "IN_PROGRESS") continue;
      const section = MULTILEVEL.sections.find((x) => x.id === skill);
      const minutes = section ? Math.round(section.seconds / 60) : 0;
      tickets.push({
        id: `${booking.id}:${skill}`,
        skill,
        title: booking.paper?.title ?? section?.name ?? skill,
        time: section?.transferSeconds
          ? `${minutes} min + ${Math.round(section.transferSeconds / 60)} to transfer`
          : `${minutes} minutes`,
        started: Boolean(row),
      });
    }
  }
  return tickets;
}

/**
 * Begin, or pick up, the section a ticket names.
 *
 * The sitting is created once per booking and reused for its later
 * sections, so a full mock is one attempt rather than four.
 */
export async function startTicket(
  ticketId: string,
): Promise<{ sittingId: string; sections: CentreSkill[]; papers: Partial<Record<CentreSkill, ReadingPaper>> }> {
  const student = await requireStudent();
  const [bookingId, skill] = ticketId.split(":") as [string, CentreSkill];

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, studentId: student.studentId, status: "CONFIRMED", place: "CENTRE" },
    include: { sittings: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true } } },
  });
  if (!booking) throw new Error("That test is not booked on this account.");

  const paper = await paperInUse(skill);
  if (!paper) throw new Error(`There is no ${skill} test available right now.`);

  const skills: CentreSkill[] =
    booking.kind === "FULL" ? CENTRE_ORDER : [booking.kind.toLowerCase() as CentreSkill];

  const inUse = await prisma.paper.findMany({
    where: { exam: "MULTILEVEL", inUse: true, published: true },
    select: { id: true, skill: true },
  });
  const paperIdOf = (s: CentreSkill) => inUse.find((p) => p.skill === SKILL_TO_DB[s])?.id ?? null;

  let sittingId = booking.sittings[0]?.id ?? null;
  if (!sittingId) {
    const sitting = await prisma.sitting.create({
      data: {
        studentId: student.studentId,
        bookingId: booking.id,
        kind: booking.kind === "FULL" ? "FULL" : "SINGLE",
        sections: {
          create: skills.map((s) => ({
            skill: SKILL_TO_DB[s],
            paperId: paperIdOf(s),
            state: "IN_PROGRESS" as const,
          })),
        },
      },
      select: { id: true, number: true },
    });
    sittingId = sitting.id;
    await record({
      userId: null,
      action: "sitting.start",
      entity: "Sitting",
      entityId: sitting.id,
      after: { number: sitting.number, booking: booking.code, sections: skills },
    });
  }
  revalidatePath("/admin/sittings");

  // Only the section they chose runs now; the rest wait as their own tickets.
  return { sittingId, sections: [skill], papers: { [skill]: paper } };
}
