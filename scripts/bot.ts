import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  answerCallbackQuery,
  configured,
  editMessageText,
  getUpdates,
  scrub,
  sendMessage,
  sendPhoto,
  getMyCommands,
  getMyDescription,
  getMe,
  setMyCommands,
  setMyDescription,
  setMyShortDescription,
  type Buttons,
  type Menu,
} from "@/lib/telegram/api";
import { handle, type Out } from "@/bot/conversation";
import { rememberStepMessage } from "@/bot/state";
import { PROFILE, type BotLang } from "@/bot/messages";
import { expireRejected, expireStale, remindersDue } from "@/lib/booking/jobs";
import { getSettings } from "@/lib/booking/settings";
import { pendingResults, sendResult } from "@/lib/telegram/bot";
import { bookingMessage, tellStudent, type BookingMessage } from "@/lib/telegram/notify";
import { due, markFailed, markSent } from "@/lib/telegram/outbox";
import { prisma } from "@/lib/db/client";

/**
 * The bot process.
 *
 * Long polling rather than a webhook: a webhook needs its own public route
 * and a secret path to stop anyone posting fake updates, and this box is
 * already behind Cloudflare. Polling is one held-open request every thirty
 * seconds and needs nothing exposed at all.
 *
 *   npm run bot
 *
 * Runs under systemd as cefermock-bot, which restarts it if it dies.
 *
 * It owns three clocks: the inbox, results every minute, and the booking
 * jobs every five. The conversation itself decides nothing here — it
 * hands back a list of things to send and this carries them out.
 */

const RESULTS_EVERY_MS = 60_000;
/** The outbox is what a student is waiting on, so it runs often. */
const OUTBOX_EVERY_MS = 15_000;
const BOOKING_JOBS_EVERY_MS = 5 * 60_000;
/** Stops a broken Telegram account filling the operator's chat. */
const ADMIN_QUIET_MS = 15 * 60_000;

const WELCOME_PICTURE = path.join(process.cwd(), "bot", "welcome.png");

let offset = 0;
let lastAdminAt = 0;
let stopping = false;
/** Telegram's id for the welcome picture, so it is uploaded once. */
let welcomeFileId: string | null = null;

/** Pass something on to the operator, every time. */
async function forwardToAdmin(text: string): Promise<void> {
  const chat = process.env.ADMIN_CHAT_ID;
  if (!chat) return;
  try {
    await sendMessage(chat, text);
  } catch (error) {
    console.error("could not forward to the operator:", scrub(error instanceof Error ? error.message : String(error)));
  }
}

/** Tell the operator something is wrong, at most once a quarter of an hour. */
async function tellAdmin(what: string): Promise<void> {
  const chat = process.env.ADMIN_CHAT_ID;
  if (!chat) return;
  if (Date.now() - lastAdminAt < ADMIN_QUIET_MS) return;
  lastAdminAt = Date.now();
  try {
    await sendMessage(chat, `CeferMock bot: ${what}`);
  } catch {
    // If even this fails there is nothing useful left to do.
  }
}

/** The welcome picture, uploaded the first time and reused after. */
async function sendWelcomePhoto(
  chatId: string,
  caption: string,
  buttons?: Buttons,
  menu?: Menu,
): Promise<void> {
  try {
    if (welcomeFileId) {
      await sendPhoto(chatId, welcomeFileId, caption, buttons, { menu });
      return;
    }
    const bytes = new Uint8Array(await readFile(WELCOME_PICTURE));
    welcomeFileId = await sendPhoto(chatId, { bytes, filename: "welcome.png" }, caption, buttons, { menu });
  } catch (error) {
    // A missing picture must not cost somebody their welcome.
    console.error("welcome picture:", scrub(error instanceof Error ? error.message : String(error)));
    await sendMessage(chatId, caption, buttons, { menu });
  }
}

/** Carry out what the conversation decided. */
async function perform(out: Out[]): Promise<void> {
  for (const item of out) {
    switch (item.do) {
      case "answer":
        await answerCallbackQuery(item.id, item.text);
        break;
      case "send": {
        const id = await sendMessage(item.chatId, item.text, item.buttons, {
          menu: item.menu,
          requestContact: item.requestContact,
        });
        // The conversation cannot know this id — it is handed back by
        // Telegram. A press is only believed when it comes from the
        // message the step is being drawn on, so it is kept here.
        if (item.stepMessage) await rememberStepMessage(item.chatId, id);
        break;
      }
      case "edit":
        await editMessageText(item.chatId, item.messageId, item.text, item.buttons);
        break;
      case "photo":
        await sendWelcomePhoto(item.chatId, item.caption, item.buttons, item.menu);
        break;
      case "notify":
        await forwardToAdmin(item.text);
        break;
    }
  }
}

/** One pass of the inbox. */
async function poll(): Promise<void> {
  const updates = await getUpdates(offset);
  for (const update of updates) {
    offset = Math.max(offset, update.update_id + 1);
    try {
      await perform(await handle(update));
    } catch (error) {
      // One bad message must not stop the bot for everyone else. An
      // unanswered button spins on the phone, so answer it regardless.
      console.error("update failed:", scrub(error instanceof Error ? error.message : String(error)));
      if (update.callback_query) {
        await answerCallbackQuery(update.callback_query.id).catch(() => {});
      }
      await tellAdmin("failed to handle a message. The exam side is unaffected.");
    }
  }
}

/**
 * The outbox: everything the bot owes a student.
 *
 * Every message the website or the admin causes is a row here, written
 * in the same transaction as the change it announces. Sending it is this
 * loop's job, so a bad second on the network costs a retry rather than
 * the message.
 */
async function outbox(): Promise<void> {
  for (const row of await due()) {
    try {
      const built = await buildOutboxMessage(row);
      if (!built) {
        // The thing it was about is gone. Nothing to say.
        await markSent(row.id);
        continue;
      }
      await sendMessage(row.chatId, built.text, built.buttons);
      await markSent(row.id);
    } catch (error) {
      const { blocked } = await markFailed(row.id, row.attempts, error);
      if (blocked) {
        await tellAdmin(`a student has blocked the bot, so they cannot be told anything (chat ${row.chatId}).`);
      } else {
        console.error("outbox:", scrub(error instanceof Error ? error.message : String(error)));
      }
    }
  }
}

/** Turn a queued row back into the message it stands for. */
async function buildOutboxMessage(row: {
  kind: string;
  payload: unknown;
}): Promise<{ text: string; buttons?: Buttons } | null> {
  const payload = (row.payload ?? {}) as { bookingId?: string; extra?: string | null };
  if (!payload.bookingId) return null;
  const booking = await prisma.booking.findUnique({
    where: { id: payload.bookingId },
    include: { student: true, paper: { select: { title: true } } },
  });
  if (!booking) return null;
  return bookingMessage(row.kind as BookingMessage, booking, payload.extra ?? undefined);
}

/** Anything marked and not yet sent. */
async function results(): Promise<void> {
  for (const item of await pendingResults()) {
    try {
      await sendResult(item);
      console.log(`result sent for sitting ${item.sittingId}`);
    } catch (error) {
      console.error("result send failed:", scrub(error instanceof Error ? error.message : String(error)));
      await tellAdmin(`could not send a result for sitting ${item.sittingId}. It will be retried.`);
    }
  }
}

/**
 * Bookings that ran out of time, and tomorrow's reminders.
 *
 * Both are stamped in the database before anything is sent, so running
 * this every five minutes cannot expire a booking twice or remind anybody
 * more than once.
 */
async function bookingJobs(): Promise<void> {
  const settings = await getSettings();
  try {
    for (const notice of await expireStale()) {
      const booking = await prisma.booking.findUnique({
        where: { id: notice.bookingId },
        include: { student: true, paper: { select: { title: true } } },
      });
      if (booking) await tellStudent(notice.chatId, "expired", booking);
    }
    for (const notice of await expireRejected()) {
      const booking = await prisma.booking.findUnique({
        where: { id: notice.bookingId },
        include: { student: true, paper: { select: { title: true } } },
      });
      if (booking) await tellStudent(notice.chatId, "expired", booking);
    }
    for (const notice of await remindersDue()) {
      const booking = await prisma.booking.findUnique({
        where: { id: notice.bookingId },
        include: { student: true, paper: { select: { title: true } } },
      });
      if (booking) await tellStudent(notice.chatId, "reminder", booking, settings.address);
    }
  } catch (error) {
    console.error("booking jobs failed:", scrub(error instanceof Error ? error.message : String(error)));
  }
}

/**
 * What the bot says about itself, in both languages.
 *
 * Telegram stores these against the bot rather than a message, so once
 * per start is enough. The default is Uzbek, because most students here
 * are. The two pictures — its avatar and the one in an empty chat —
 * cannot be set through the API and are done by hand in @BotFather.
 */
async function describeSelf(): Promise<void> {
  const langs: { code: BotLang; telegram: string | undefined }[] = [
    { code: "uz", telegram: undefined }, // the default
    { code: "uz", telegram: "uz" },
    { code: "en", telegram: "en" },
  ];

  // Each language on its own. These used to run in one unbroken sequence
  // inside a single try, so the first call Telegram refused took the rest
  // of them down with it — which is one way a bot ends up with an empty
  // menu while the log says nothing anybody read.
  for (const { code, telegram } of langs) {
    const profile = PROFILE[code];
    const name = telegram ?? "default";
    try {
      await setMyShortDescription(profile.short, telegram);
      await setMyDescription(profile.description, telegram);
      await setMyCommands(profile.commands, telegram);
    } catch (error) {
      console.error(`profile (${name}):`, scrub(error instanceof Error ? error.message : String(error)));
    }
  }

  // Read it back. The setters are write-only, so "it did not throw" is
  // not the same as "the menu has something in it", and the menu being
  // empty is exactly what went unnoticed until the audit.
  for (const { telegram } of langs) {
    const name = telegram ?? "default";
    try {
      const [commands, description] = await Promise.all([getMyCommands(telegram), getMyDescription(telegram)]);
      console.log(
        `profile (${name}): ${commands.length} commands [${commands.map((c) => "/" + c.command).join(" ")}], ` +
          `description ${description.length} chars`,
      );
      if (commands.length === 0) {
        await tellAdmin(`the ${name} command menu is empty in Telegram.`);
      }
    } catch (error) {
      console.error(`profile (${name}) read back:`, scrub(error instanceof Error ? error.message : String(error)));
    }
  }
}

async function main(): Promise<void> {
  if (!configured()) {
    console.error("TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME must both be set.");
    process.exitCode = 1;
    return;
  }

  try {
    const me = await getMe();
    console.log(`bot started as @${me.username ?? "?"}`);
  } catch (error) {
    // A token Telegram will not accept is worth saying out loud at once,
    // rather than as a poll failure thirty seconds later.
    console.error("getMe failed:", scrub(error instanceof Error ? error.message : String(error)));
  }
  try {
    await describeSelf();
  } catch (error) {
    console.error("could not set the bot's description:", scrub(error instanceof Error ? error.message : String(error)));
  }
  await tellAdmin("started.");

  const outboxTimer = setInterval(() => void outbox().catch(() => {}), OUTBOX_EVERY_MS);
  const resultsTimer = setInterval(() => void results().catch(() => {}), RESULTS_EVERY_MS);
  const jobsTimer = setInterval(() => void bookingJobs(), BOOKING_JOBS_EVERY_MS);
  const stop = () => {
    stopping = true;
    clearInterval(outboxTimer);
    clearInterval(resultsTimer);
    clearInterval(jobsTimer);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);

  // Anything already waiting, before the first poll blocks.
  await outbox().catch(() => {});
  await results().catch(() => {});
  await bookingJobs();

  while (!stopping) {
    try {
      await poll();
    } catch (error) {
      // Telegram being briefly unreachable is normal. Wait and carry on
      // rather than exiting and letting systemd churn.
      console.error("poll failed:", scrub(error instanceof Error ? error.message : String(error)));
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  clearInterval(resultsTimer);
  clearInterval(jobsTimer);
  await prisma.$disconnect();
  console.log("bot stopped");
}

void main();
