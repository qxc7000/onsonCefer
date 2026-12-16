import { record } from "@/lib/admin/audit";
import { resultMessage } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { MULTILEVEL, listeningReadingScore75, shapeOf, speakingScore75, writingScore75 } from "@/lib/exam/spec";
import { scrub, sendMessage, type Update } from "./api";

/**
 * What the bot does.
 *
 * Two jobs, both small. It turns a scanned QR code into a signed-in
 * student, and it sends a result once every section of a sitting has been
 * marked. Everything else — who may sit what, how a paper is scored —
 * already lives elsewhere and is not repeated here.
 */

const SITE = "https://cefermock.chinozlik.uz";

const WELCOME =
  `This bot signs you in at the CeferMock exam centre and sends your result.\n\n` +
  `Scan the QR code on the exam computer to start.\n\n${SITE}`;

/** /start carrying a login token from the QR code. */
async function signIn(
  token: string,
  from: { id: number; first_name?: string; last_name?: string; username?: string },
): Promise<string> {
  const row = await prisma.loginToken.findUnique({ where: { token } });

  // Unknown or spent codes get the same answer as expired ones. A code
  // photographed off someone else's screen must not reveal whether it was
  // ever real.
  if (!row || row.status === "USED" || row.status === "EXPIRED") {
    return "That code has already been used or has expired. Scan the new one on the screen.";
  }
  if (row.expiresAt.getTime() < Date.now()) {
    await prisma.loginToken.update({ where: { token }, data: { status: "EXPIRED" } });
    return "That code has expired. Scan the new one on the screen.";
  }

  const telegramId = String(from.id);
  const student = await prisma.student.upsert({
    where: { telegramId },
    // Their name may have changed in Telegram since they last sat one.
    update: {
      firstName: from.first_name ?? "Student",
      lastName: from.last_name ?? null,
      username: from.username ?? null,
    },
    create: {
      telegramId,
      firstName: from.first_name ?? "Student",
      lastName: from.last_name ?? null,
      username: from.username ?? null,
    },
  });

  // Only from PENDING, so two phones racing on the same code cannot both
  // win it.
  const claimed = await prisma.loginToken.updateMany({
    where: { token, status: "PENDING" },
    data: { status: "CONFIRMED", studentId: student.id },
  });
  if (claimed.count === 0) {
    return "That code has already been used. Scan the new one on the screen.";
  }

  await record({
    userId: null,
    action: "student.confirm",
    entity: "Student",
    entityId: student.id,
    after: { username: student.username },
  });

  return "You're logged in on the centre PC.";
}

/** Handle one incoming message. Returns the reply, or null to stay silent. */
export async function handle(update: Update): Promise<{ chatId: number; text: string } | null> {
  const message = update.message;
  if (!message?.text || !message.from) return null;

  const text = message.text.trim();
  if (!text.startsWith("/start")) return null;

  const argument = text.slice("/start".length).trim();
  const reply = argument
    ? await signIn(argument, message.from)
    : WELCOME;

  return { chatId: message.chat.id, text: reply };
}

/* ------------------------------------------------------------------ results */

const SECTION_OF = { LISTENING: "L", READING: "R", WRITING: "W", SPEAKING: "S" } as const;

function score75(skill: keyof typeof SECTION_OF, raw: number | null, stored: number | null) {
  if (raw === null) return { score75: stored, raw: null, rawMax: null };
  switch (skill) {
    case "LISTENING":
    case "READING": {
      const max = shapeOf(MULTILEVEL, skill === "LISTENING" ? "listening" : "reading").questions;
      return { score75: listeningReadingScore75(raw), raw, rawMax: max };
    }
    case "SPEAKING": {
      const stages = shapeOf(MULTILEVEL, "speaking").speakingStages ?? [];
      return { score75: speakingScore75(raw), raw, rawMax: stages.reduce((t, s) => t + s.max, 0) };
    }
    case "WRITING": {
      const tasks = shapeOf(MULTILEVEL, "writing").writingTasks ?? [];
      const maxes = tasks.map((t) => t.max);
      const max = maxes.every((m) => m !== null) ? (maxes as number[]).reduce((a, b) => a + b, 0) : null;
      return { score75: writingScore75(raw), raw, rawMax: max };
    }
  }
}

/**
 * Sittings whose every section is marked and whose result has not gone out.
 *
 * "Every section" is the rule that matters: a candidate who sat a full
 * mock must not learn their Reading score on the day and wait a week for
 * the rest. One message, once, when it is all in.
 */
export async function pendingResults(): Promise<
  { sittingId: string; telegramId: string; text: string }[]
> {
  const rows = await prisma.sitting.findMany({
    where: { resultSentAt: null },
    select: {
      id: true,
      date: true,
      kind: true,
      student: { select: { telegramId: true } },
      sections: { select: { skill: true, state: true, rawScore: true, score75: true } },
    },
  });

  const ready = [];
  for (const row of rows) {
    if (row.sections.length === 0) continue;
    if (!row.sections.every((s) => s.state === "DONE")) continue;

    const sections: Record<string, ReturnType<typeof score75>> = {};
    for (const s of row.sections) {
      sections[SECTION_OF[s.skill as keyof typeof SECTION_OF]] = score75(
        s.skill as keyof typeof SECTION_OF,
        s.rawScore,
        s.score75,
      );
    }
    ready.push({
      sittingId: row.id,
      telegramId: row.student.telegramId,
      // The same builder the panel uses, so the two can never drift.
      text: resultMessage(
        { date: row.date, kind: row.kind as "FULL" | "SINGLE" },
        sections as never,
      ),
    });
  }
  return ready;
}

/** Send one result, and record whether it arrived. */
export async function sendResult(item: {
  sittingId: string;
  telegramId: string;
  text: string;
}): Promise<void> {
  try {
    await sendMessage(item.telegramId, item.text);
    await prisma.$transaction([
      prisma.telegramSend.create({ data: { sittingId: item.sittingId, ok: true } }),
      // Stamped only on success, so a failed send is tried again next tick
      // rather than silently swallowed.
      prisma.sitting.update({
        where: { id: item.sittingId },
        data: { resultSentAt: new Date() },
      }),
    ]);
    await record({
      userId: null,
      action: "result.send",
      entity: "Sitting",
      entityId: item.sittingId,
      after: { to: item.telegramId },
    });
  } catch (error) {
    await prisma.telegramSend.create({
      data: {
        sittingId: item.sittingId,
        ok: false,
        error: scrub(error instanceof Error ? error.message : String(error)).slice(0, 400),
      },
    });
    throw error;
  }
}
