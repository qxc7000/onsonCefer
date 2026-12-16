import { readFile } from "node:fs/promises";
import path from "node:path";
import { record } from "@/lib/admin/audit";
import { resultMessage } from "@/lib/admin/sittings";
import { kindOf, markSeen, offerable } from "@/lib/auth/login";
import { prisma } from "@/lib/db/client";
import { MULTILEVEL, listeningReadingScore75, shapeOf, speakingScore75, writingScore75 } from "@/lib/exam/spec";
import {
  scrub,
  sendMessage,
  sendPhoto,
  setMyCommands,
  setMyDescription,
  setMyShortDescription,
  type Buttons,
  type From,
  type Update,
} from "./api";

/**
 * What the bot does.
 *
 * Two jobs, both small. It turns a scanned QR code into a signed-in
 * student, and it sends a result once every section of a sitting has been
 * marked. Everything else — who may sit what, how a paper is scored —
 * already lives elsewhere and is not repeated here.
 */

const SITE = "https://cefermock.chinozlik.uz";

/** The picture an empty chat's Start button leads to. */
const WELCOME_PICTURE = path.join(process.cwd(), "bot", "welcome.png");

const WELCOME_CAPTION =
  "CeferMock — Multilevel mock exams in Tashkent. Results come here in Telegram.";

const WELCOME_BUTTONS: Buttons = [
  { text: "Open website", url: SITE },
  { text: "Book a mock", url: `${SITE}/#book` },
];

const HELP =
  "CeferMock bot.\n\n" +
  "Log in: scan the QR code on the exam computer, or on the website's login " +
  "page, then tap Yes here.\n" +
  "Book a mock: /book, or just write to this chat.\n" +
  "Results: they arrive here once every section has been marked.\n\n" +
  SITE;

const BOOK =
  "To book, send your name, the day you want and which sections — a full " +
  "mock or one section. The centre will reply in this chat.";

/** Anything that is not a command: treated as someone getting in touch. */
const RECEIVED =
  "Thanks — the centre has your message and will reply here.\n\n" +
  "If you are at the centre now, scan the QR code on the exam computer instead.";

/**
 * Telegram's id for the welcome picture, once it has it.
 *
 * Kept in memory rather than in git or the database on purpose: it is not
 * a secret and not worth a migration, it is only valid for this bot token,
 * and the cost of losing it is one upload after a restart.
 */
let welcomeFileId: string | null = null;

/** Send the welcome picture, uploading it the first time and reusing it after. */
export async function sendWelcome(chatId: number): Promise<void> {
  if (welcomeFileId) {
    await sendPhoto(chatId, welcomeFileId, WELCOME_CAPTION, WELCOME_BUTTONS);
    return;
  }
  try {
    const bytes = new Uint8Array(await readFile(WELCOME_PICTURE));
    welcomeFileId = await sendPhoto(
      chatId,
      { bytes, filename: "welcome.png" },
      WELCOME_CAPTION,
      WELCOME_BUTTONS,
    );
  } catch (error) {
    // A missing or rejected picture must not cost somebody their welcome.
    console.error("welcome picture:", scrub(error instanceof Error ? error.message : String(error)));
    await sendMessage(chatId, `${WELCOME_CAPTION}\n\n${SITE}`, WELCOME_BUTTONS);
  }
}

/**
 * The things the bot can only say about itself once, at startup.
 *
 * Telegram stores these against the bot, not against a message, so they
 * are set when the process starts and never again. The two pictures —
 * the bot's own avatar and the one shown in an empty chat — cannot be set
 * through the API at all and are done by hand in @BotFather.
 */
export async function describeSelf(): Promise<void> {
  await setMyShortDescription("Multilevel mock exams in Tashkent. Log in, book, get results.");
  await setMyDescription(
    "CeferMock — mock exams in the Multilevel CEFR format. Use this bot to log in to " +
      "the website, book a mock and get your results. Press Start.",
  );
  await setMyCommands([
    { command: "start", description: "Start" },
    { command: "book", description: "Book a mock" },
    { command: "help", description: "Help" },
  ]);
}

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

/**
 * What a code that cannot be used is told, which is always the same thing.
 *
 * Unknown, spent, refused and timed-out codes get one answer on purpose.
 * A code photographed off someone else's screen must not reveal whether it
 * was ever real, and "scan the new one" is the right instruction in every
 * one of those cases anyway.
 */
const DEAD_CODE = "That code has already been used or has expired. Scan the new one on the screen.";

/**
 * Step one: say the bot has it, then ask.
 *
 * Marking it SEEN first is what lets the screen stop showing a QR code and
 * say "Check Telegram" instead. Without it the student is looking at a
 * code that behaves exactly as it did before the bot ever received it, so
 * they scan it again and burn their own login.
 */
async function offer(token: string, where: string): Promise<{ text: string; buttons?: Buttons }> {
  if (!(await offerable(token))) return { text: DEAD_CODE };
  await markSeen(token);
  return {
    text:
      `Log in to CeferMock ${where}?\n\n` +
      "Only say yes if you asked for this just now. " +
      "The code works once and expires in two minutes.",
    buttons: [
      { text: "Yes, log me in", data: YES + token },
      { text: "No", data: NO + token },
    ],
  };
}

/** Step two: claim the token, now that they have said yes. */
async function confirm(token: string, from: From): Promise<string> {
  if (!(await offerable(token))) return DEAD_CODE;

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

  // Only from a code still waiting on an answer, so two phones racing on
  // the same code cannot both win it and a second press of Yes changes
  // nothing. The screen is the only thing that may move it on from here.
  const claimed = await prisma.loginToken.updateMany({
    where: { token, status: { in: ["PENDING", "SEEN"] } },
    data: { status: "CONFIRMED", studentId: student.id },
  });
  if (claimed.count === 0) return DEAD_CODE;

  await record({
    userId: null,
    action: "student.confirm",
    entity: "Student",
    entityId: student.id,
    after: { username: student.username },
  });

  const row = await prisma.loginToken.findUnique({ where: { token }, select: { kind: true } });
  return row?.kind === "WEB"
    ? "You're logged in on the website."
    : "You're logged in on the centre PC.";
}

/**
 * They said no. Burn the code so it cannot be used by anyone.
 *
 * DECLINED rather than EXPIRED, because the screen says different things:
 * a refusal gets "Login cancelled in Telegram" and a fresh code, which is
 * the truth, where an expiry would quietly draw a new code and leave them
 * wondering what they just pressed.
 */
async function decline(token: string): Promise<string> {
  await prisma.loginToken.updateMany({
    where: { token, status: { in: ["PENDING", "SEEN"] } },
    data: { status: "DECLINED" },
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
export type Reply =
  | { chatId: number; text: string; buttons?: Buttons; notify?: string }
  /** The welcome picture, which the bot sends itself so it can keep the file_id. */
  | { chatId: number; photo: "welcome"; notify?: string };

export async function handle(update: Update): Promise<Reply | null> {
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

  if (text.startsWith("/help")) return { chatId: message.chat.id, text: HELP };
  if (text.startsWith("/book")) {
    return {
      chatId: message.chat.id,
      text: BOOK,
      notify: `${who} opened /book.`,
    };
  }

  if (!text.startsWith("/start")) return null;

  const argument = text.slice("/start".length).trim();
  // A plain /start is somebody arriving: a picture, a line about what this
  // is, and the two things they might want.
  if (!argument) return { chatId: message.chat.id, photo: "welcome" };

  const where = (await kindOf(argument)) === "WEB" ? "on the website" : "on the centre PC";
  const { text: reply, buttons } = await offer(argument, where);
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
