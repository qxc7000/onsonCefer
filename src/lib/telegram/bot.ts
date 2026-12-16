import { record } from "@/lib/admin/audit";
import { resultMessage } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { MULTILEVEL, listeningReadingScore75, shapeOf, speakingScore75, writingScore75 } from "@/lib/exam/spec";
import { scrub, sendMessage, type Buttons, type From, type Update } from "./api";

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
  `CeferMock — Multilevel mock exams.\n\n` +
  `To book: send a message here with your name, the day you want and which ` +
  `sections. The centre will reply in this chat.\n\n` +
  `Already at the centre? Scan the QR code on the exam computer.\n\n${SITE}`;

/** Anything that is not a command: treated as someone getting in touch. */
const RECEIVED =
  "Thanks — the centre has your message and will reply here.\n\n" +
  "If you are at the centre now, scan the QR code on the exam computer instead.";

/**
 * Logging in is two steps on purpose.
 *
 * A QR code is a thing anyone can point a phone at. If /start signed you
 * in immediately, someone could leave a code on a screen — or send one in
 * a message — and silently take over whichever PC it came from. So the
 * bot asks first, and only a press of "Yes, log me in" claims the token.
 *
 * The token still expires in two minutes and is still single use, so the
 * question has to be answered quickly and can only be answered once.
 */
export const YES = "login:yes:";
export const NO = "login:no:";

/** The reason a token cannot be used, or null if it can. */
async function refuse(token: string): Promise<string | null> {
  const row = await prisma.loginToken.findUnique({ where: { token } });
  // Unknown and spent codes get the same answer. A code photographed off
  // someone else's screen must not reveal whether it was ever real.
  if (!row || row.status === "USED" || row.status === "EXPIRED") {
    return "That code has already been used or has expired. Scan the new one on the screen.";
  }
  if (row.expiresAt.getTime() < Date.now()) {
    await prisma.loginToken.update({ where: { token }, data: { status: "EXPIRED" } });
    return "That code has expired. Scan the new one on the screen.";
  }
  if (row.status !== "PENDING") {
    return "That code has already been answered. Scan the new one on the screen.";
  }
  return null;
}

/** Step one: ask. */
async function offer(token: string): Promise<{ text: string; buttons?: Buttons }> {
  const no = await refuse(token);
  if (no) return { text: no };
  return {
    text:
      "Log in to CeferMock on the centre PC?\n\n" +
      "Only say yes if you are sitting at that computer right now. " +
      "The code works once and expires in two minutes.",
    buttons: [
      { text: "Yes, log me in", data: YES + token },
      { text: "No", data: NO + token },
    ],
  };
}

/** Step two: claim the token, now that they have said yes. */
async function confirm(token: string, from: From): Promise<string> {
  const no = await refuse(token);
  if (no) return no;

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
  // win it, and a second press of Yes changes nothing.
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

/** They said no. Burn the code so it cannot be used by anyone. */
async function decline(token: string): Promise<string> {
  await prisma.loginToken.updateMany({
    where: { token, status: "PENDING" },
    data: { status: "EXPIRED" },
  });
  return "Not logged in. The code has been cancelled.";
}

/** A button press. Returns the text to replace the question with. */
export async function press(data: string, from: From): Promise<string | null> {
  if (data.startsWith(YES)) return confirm(data.slice(YES.length), from);
  if (data.startsWith(NO)) return decline(data.slice(NO.length));
  return null;
}

/**
 * Handle one incoming message.
 *
 * `notify` is what the operator should be told about, if anything. The
 * public site's "Book on Telegram" button opens this chat, so a message
 * arriving here is usually somebody trying to book — which is no use to
 * anyone if it lands in a bot nobody reads.
 */
export async function handle(
  update: Update,
): Promise<{ chatId: number; text: string; buttons?: Buttons; notify?: string } | null> {
  const message = update.message;
  if (!message?.text || !message.from) return null;

  const text = message.text.trim();
  const who = message.from.username
    ? `@${message.from.username}`
    : `${message.from.first_name ?? "someone"} (id ${message.from.id})`;

  if (!text.startsWith("/")) {
    return {
      chatId: message.chat.id,
      text: RECEIVED,
      notify: `Message from ${who}:\n\n${text.slice(0, 600)}`,
    };
  }

  if (!text.startsWith("/start")) return null;

  const argument = text.slice("/start".length).trim();
  if (!argument) return { chatId: message.chat.id, text: WELCOME };

  const { text: reply, buttons } = await offer(argument);
  return { chatId: message.chat.id, text: reply, buttons };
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
