/**
 * The thinnest possible Telegram client: two calls and a guard.
 *
 * Nothing here ever logs the token, or a URL containing it. Telegram puts
 * the bot token in the path, so an unguarded error log is a leaked bot —
 * `scrub` exists so a thrown error can be printed safely.
 */

const API = "https://api.telegram.org";

export class TelegramNotConfigured extends Error {
  constructor() {
    super("TELEGRAM_BOT_TOKEN is not set");
    this.name = "TelegramNotConfigured";
  }
}

function token(): string {
  const value = process.env.TELEGRAM_BOT_TOKEN;
  if (!value) throw new TelegramNotConfigured();
  return value;
}

/** Replace the token wherever it appears, so an error can be printed. */
export function scrub(text: string): string {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  return t ? text.split(t).join("<token>") : text;
}

export type Update = {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number };
    from?: { id: number; first_name?: string; last_name?: string; username?: string };
  };
};

async function call<T>(method: string, body: unknown, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API}/bot${token()}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await response.json()) as { ok: boolean; result?: T; description?: string };
    if (!data.ok) throw new Error(`${method} failed: ${scrub(data.description ?? "no reason given")}`);
    return data.result as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Long poll. Telegram holds the request open until something happens or the
 * timeout passes, so this is one request every thirty seconds when idle,
 * not a busy loop.
 */
export async function getUpdates(offset: number, seconds = 30): Promise<Update[]> {
  return call<Update[]>(
    "getUpdates",
    { offset, timeout: seconds, allowed_updates: ["message"] },
    (seconds + 15) * 1000,
  );
}

export async function sendMessage(chatId: string | number, text: string): Promise<void> {
  await call<unknown>(
    "sendMessage",
    { chat_id: chatId, text, disable_web_page_preview: true },
    15_000,
  );
}

/** True when both the token and the username are set. */
export function configured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
}
