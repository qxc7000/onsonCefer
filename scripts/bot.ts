import "dotenv/config";
import {
  answerCallbackQuery,
  configured,
  editMessageText,
  getUpdates,
  scrub,
  sendMessage,
} from "@/lib/telegram/api";
import { describeSelf, handle, pendingResults, press, sendResult, sendWelcome } from "@/lib/telegram/bot";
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
 */

const RESULTS_EVERY_MS = 60_000;
/** Stops a broken Telegram account filling the operator's chat. */
const ADMIN_QUIET_MS = 15 * 60_000;

let offset = 0;
let lastAdminAt = 0;
let stopping = false;

/**
 * Pass something on to the operator, every time.
 *
 * Separate from tellAdmin, which is rate-limited: a repeated error must
 * not fill the chat, but every booking message must arrive.
 */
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

/** One pass of the inbox. */
async function poll(): Promise<void> {
  const updates = await getUpdates(offset);
  for (const update of updates) {
    offset = Math.max(offset, update.update_id + 1);
    try {
      const query = update.callback_query;
      if (query) {
        // Answer first, whatever happens next: an unanswered press leaves
        // the button spinning on the phone.
        await answerCallbackQuery(query.id);
        const text = query.data ? await press(query.data, query.from) : null;
        if (text && query.message) {
          // Replace the question rather than adding a message, so the
          // Yes/No pair cannot be pressed a second time.
          await editMessageText(query.message.chat.id, query.message.message_id, text);
        } else if (text) {
          await sendMessage(query.from.id, text);
        }
        continue;
      }

      const reply = await handle(update);
      if (reply) {
        if ("photo" in reply) await sendWelcome(reply.chatId);
        else await sendMessage(reply.chatId, reply.text, reply.buttons);
        if (reply.notify) await forwardToAdmin(reply.notify);
      }
    } catch (error) {
      // One bad message must not stop the bot for everyone else.
      console.error("update failed:", scrub(error instanceof Error ? error.message : String(error)));
      await tellAdmin("failed to handle a message. The exam side is unaffected.");
    }
  }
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

async function main(): Promise<void> {
  if (!configured()) {
    console.error("TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME must both be set.");
    process.exitCode = 1;
    return;
  }

  console.log("bot started");
  // What the bot says about itself: the one-liner in a chat list, the
  // paragraph in an empty chat, and the command menu. Telegram stores
  // these against the bot, so once per start is enough — and a refusal
  // here is not worth taking the bot down for.
  try {
    await describeSelf();
  } catch (error) {
    console.error("could not set the bot's description:", scrub(error instanceof Error ? error.message : String(error)));
  }
  await tellAdmin("started.");

  const timer = setInterval(() => void results().catch(() => {}), RESULTS_EVERY_MS);
  const stop = () => {
    stopping = true;
    clearInterval(timer);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);

  // Send anything that was already waiting before the first poll blocks.
  await results().catch(() => {});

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

  clearInterval(timer);
  await prisma.$disconnect();
  console.log("bot stopped");
}

void main();
