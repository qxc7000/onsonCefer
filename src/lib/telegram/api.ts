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

export type From = { id: number; first_name?: string; last_name?: string; username?: string };

export type Update = {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number };
    from?: From;
  };
  /** A button press on one of our own messages. */
  callback_query?: {
    id: string;
    data?: string;
    from: From;
    message?: { message_id: number; chat: { id: number } };
  };
};

/**
 * One row of buttons under a message.
 *
 * A button either sends something back to us (`data`) or opens a link
 * (`url`). Telegram will not accept both on the same button, so they are
 * separate shapes rather than one with two optional fields.
 */
export type Button = { text: string; data: string } | { text: string; url: string };
export type Buttons = Button[];

function keyboard(buttons?: Buttons) {
  if (!buttons?.length) return undefined;
  return {
    inline_keyboard: [
      buttons.map((b) => ("url" in b ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.data })),
    ],
  };
}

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

/** The same, for the one method that has to carry a file. */
async function callForm<T>(method: string, form: FormData, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API}/bot${token()}/${method}`, {
      method: "POST",
      body: form,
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
    // callback_query as well, or button presses never arrive.
    { offset, timeout: seconds, allowed_updates: ["message", "callback_query"] },
    (seconds + 15) * 1000,
  );
}

export async function sendMessage(
  chatId: string | number,
  text: string,
  buttons?: Buttons,
): Promise<void> {
  await call<unknown>(
    "sendMessage",
    {
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
      reply_markup: keyboard(buttons),
    },
    15_000,
  );
}

/**
 * A picture with a caption under it.
 *
 * `photo` is either a file_id Telegram already holds or the bytes of a
 * file. Sending the bytes once and reusing the file_id it hands back turns
 * every later send into one short request instead of a 125 KB upload —
 * which matters on the first message of every conversation the bot has.
 *
 * Returns the file_id, so the caller can do exactly that.
 */
export async function sendPhoto(
  chatId: string | number,
  photo: string | { bytes: Uint8Array; filename: string },
  caption: string,
  buttons?: Buttons,
): Promise<string | null> {
  type Sent = { photo?: { file_id: string; file_size?: number }[] };
  const markup = keyboard(buttons);

  let result: Sent;
  if (typeof photo === "string") {
    result = await call<Sent>(
      "sendPhoto",
      { chat_id: chatId, photo, caption, reply_markup: markup },
      20_000,
    );
  } else {
    // Bytes have to go as multipart; JSON cannot carry a file.
    const form = new FormData();
    form.set("chat_id", String(chatId));
    form.set("caption", caption);
    if (markup) form.set("reply_markup", JSON.stringify(markup));
    form.set("photo", new Blob([photo.bytes as BlobPart], { type: "image/png" }), photo.filename);
    result = await callForm<Sent>("sendPhoto", form, 60_000);
  }

  // Telegram returns every size it made. The last is the largest, and the
  // one worth keeping: a file_id for a thumbnail would send a thumbnail.
  const sizes = result.photo ?? [];
  return sizes.length ? sizes[sizes.length - 1].file_id : null;
}

/* ------------------------------------------------------ the bot's profile */

/** The one line under the bot's name in a chat list. Max 120 characters. */
export async function setMyShortDescription(text: string): Promise<void> {
  await call<unknown>("setMyShortDescription", { short_description: text }, 15_000);
}

/** The paragraph shown in an empty chat, above the Start button. */
export async function setMyDescription(text: string): Promise<void> {
  await call<unknown>("setMyDescription", { description: text }, 15_000);
}

/** The menu beside the message box. */
export async function setMyCommands(
  commands: { command: string; description: string }[],
): Promise<void> {
  await call<unknown>("setMyCommands", { commands }, 15_000);
}

/**
 * Replace the text of a message we sent, dropping its buttons.
 *
 * Used the moment a login is answered, so the Yes/No pair cannot be
 * pressed twice — or pressed again tomorrow by someone scrolling back.
 */
export async function editMessageText(
  chatId: string | number,
  messageId: number,
  text: string,
): Promise<void> {
  await call<unknown>(
    "editMessageText",
    { chat_id: chatId, message_id: messageId, text, reply_markup: { inline_keyboard: [] } },
    15_000,
  );
}

/** Stops the spinner on the pressed button. Telegram requires it. */
export async function answerCallbackQuery(id: string, text?: string): Promise<void> {
  await call<unknown>("answerCallbackQuery", { callback_query_id: id, text }, 15_000);
}

/** True when both the token and the username are set. */
export function configured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
}
