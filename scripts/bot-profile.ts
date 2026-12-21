import "dotenv/config";
import {
  configured,
  getMe,
  getMyCommands,
  getMyDescription,
  getMyShortDescription,
  scrub,
} from "@/lib/telegram/api";

/**
 * What Telegram currently holds about the bot, per language.
 *
 * The menu button, the description and the text in an empty chat are all
 * set by the bot at startup and then never looked at again. This prints
 * them back, so "the menu shows nothing" can be answered without
 * restarting the service or guessing.
 *
 *   npm run bot:profile          # on the machine whose .env has the token
 *
 * It only reads. The two pictures — the userpic and the one above the
 * Start button — cannot be read or set through the API at all; they are
 * @BotFather's, by hand.
 */
async function main(): Promise<void> {
  if (!configured()) {
    console.error("TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME must both be set.");
    process.exitCode = 1;
    return;
  }

  const me = await getMe();
  console.log(`@${me.username ?? "?"}\n`);

  for (const lang of [undefined, "uz", "en"]) {
    const name = lang ?? "default";
    try {
      const [commands, description, short] = await Promise.all([
        getMyCommands(lang),
        getMyDescription(lang),
        getMyShortDescription(lang),
      ]);
      console.log(`[${name}]`);
      console.log(`  commands (${commands.length}):`);
      for (const c of commands) console.log(`    /${c.command} — ${c.description}`);
      if (commands.length === 0) console.log("    none — the menu button will be empty");
      console.log(`  short: ${short || "(not set)"}`);
      console.log(`  description: ${description ? `${description.slice(0, 60)}…` : "(not set)"}\n`);
    } catch (error) {
      console.error(`[${name}] ${scrub(error instanceof Error ? error.message : String(error))}\n`);
    }
  }
}

main();
