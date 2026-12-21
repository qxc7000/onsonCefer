/**
 * Links that open the bot.
 *
 * `https://t.me/<bot>?start=<payload>` is how every door into Telegram is
 * built — the QR code on the login screen, "Pay in Telegram" on a booking,
 * and the FAQ's "Ask in Telegram". The payload reaches the bot as the
 * argument of `/start`.
 *
 * Returns null when the bot is not configured, so a page can fall back to
 * something that works rather than linking to `https://t.me/undefined`.
 */
export function botLink(payload?: string): string | null {
  const name = process.env.TELEGRAM_BOT_USERNAME;
  if (!name) return null;
  return payload ? `https://t.me/${name}?start=${payload}` : `https://t.me/${name}`;
}
