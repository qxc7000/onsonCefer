/**
 * The thinnest possible Telegram client: two calls and a guard.
 *
 * Nothing here ever logs the token, or a URL containing it. Telegram puts
 * the bot token in the path, so an unguarded error log is a leaked bot —
 * `scrub` exists so a thrown error can be printed safely.
 */

import { sniffImageType } from "@/lib/booking/screenshots";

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
    /** "private", "group", "supergroup" or "channel". We answer private only. */
    chat: { id: number; type?: string };
    from?: From;
    /** Telegram sends several sizes; the last is the largest. */
    photo?: { file_id: string; file_size?: number }[];
    /** A screenshot sent as a file rather than a photo. */
    document?: { file_id: string; mime_type?: string; file_size?: number };
    /** Only trusted when contact.user_id is the sender's own id. */
    contact?: { phone_number: string; user_id?: number };
  };
  /** A button press on one of our own messages. */
  callback_query?: {
    id: string;
    data?: string;
    from: From;
    message?: { message_id: number; chat: { id: number; type?: string } };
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

/**
 * Inline buttons, in rows.
 *
 * Rows rather than a flat list because Telegram gives every button in a
 * row an equal slice of the width: fourteen days in one row arrive as
 * fourteen slivers of "…", which is what the owner saw as "the times are
 * cut in half". A row is also capped at 8 buttons, so a long day list
 * could be refused outright and the student would get no reply at all.
 *
 * Each step chooses its own shape — choices one per row, days three,
 * times two, Back and Cancel together at the end.
 */
export type Buttons = Button[][];

/** A flat list laid out `perRow` at a time. */
export function grid(buttons: Button[], perRow: number): Button[][] {
  const rows: Button[][] = [];
  for (let i = 0; i < buttons.length; i += perRow) {
    rows.push(buttons.slice(i, i + perRow));
  }
  return rows;
}

function keyboard(buttons?: Buttons) {
  const rows = (buttons ?? []).filter((row) => row.length > 0);
  if (!rows.length) return undefined;
  return {
    inline_keyboard: rows.map((row) =>
      row.map((b) => ("url" in b ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.data })),
    ),
  };
}

/**
 * The menu under the message box.
 *
 * A reply keyboard rather than inline buttons: it stays put between
 * messages, so the three things a student ever needs are always one tap
 * away and never scrolled off the top of the chat.
 */
export type Menu = string[][];

function replyKeyboard(menu: Menu) {
  return {
    keyboard: menu.map((row) => row.map((text) => ({ text }))),
    resize_keyboard: true,
    is_persistent: true,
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

/**
 * Which keyboard a message carries, when more than one is asked for.
 *
 * Telegram allows exactly one `reply_markup` per message, and the three
 * kinds are mutually exclusive. The order here is the order of how stuck a
 * student gets without it:
 *
 * 1. **A contact request** — its own step, with nothing else to press.
 * 2. **Inline buttons** — the step's only way forward. A booking summary
 *    with no "Correct, go to payment" under it is a dead end, and that is
 *    exactly what happened: the menu was winning, the buttons were dropped
 *    on the floor, and the bot's booking flow could not be finished at all.
 * 3. **The menu** — the standing three-button keyboard. It is sticky, so
 *    the next message without inline buttons puts it back.
 *
 * Exported for the test: the precedence is the whole rule.
 */
export function markupFor(options: { buttons?: Buttons; menu?: Menu; requestContact?: string }) {
  if (options.requestContact) {
    return {
      keyboard: [[{ text: options.requestContact, request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    };
  }
  return keyboard(options.buttons) ?? (options.menu ? replyKeyboard(options.menu) : undefined);
}

export async function sendMessage(
  chatId: string | number,
  text: string,
  buttons?: Buttons,
  options: { menu?: Menu; forceReply?: boolean; requestContact?: string } = {},
): Promise<number> {
  const markup = markupFor({ buttons, menu: options.menu, requestContact: options.requestContact });

  const sent = await call<{ message_id: number }>(
    "sendMessage",
    {
      chat_id: chatId,
      text,
      // Everything the bot sends is HTML; anything a person typed is
      // escaped before it gets here.
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: markup,
    },
    15_000,
  );
  return sent.message_id;
}

/**
 * Make a person's text safe to put inside a message.
 *
 * Their name is the usual one. A name with an angle bracket in it would
 * otherwise break the message, and Telegram would refuse to send it at
 * all — so the student would get silence rather than a reply.
 */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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
  options: { menu?: Menu } = {},
): Promise<string | null> {
  type Sent = { photo?: { file_id: string; file_size?: number }[] };
  // The same choice a message makes. The welcome used to send a second
  // message whose whole text was "📝 Book a test", only to carry the
  // menu — to a student it looked like the bot pressing its own button.
  const markup = markupFor({ buttons, menu: options.menu });

  let result: Sent;
  if (typeof photo === "string") {
    result = await call<Sent>(
      "sendPhoto",
      // The caption is HTML like every other message the bot sends.
      // Without this the welcome arrives reading "<b>Welcome to CeferMock, S!</b>".
      { chat_id: chatId, photo, caption, parse_mode: "HTML", reply_markup: markup },
      20_000,
    );
  } else {
    // Bytes have to go as multipart; JSON cannot carry a file.
    const form = new FormData();
    form.set("chat_id", String(chatId));
    form.set("caption", caption);
    form.set("parse_mode", "HTML");
    if (markup) form.set("reply_markup", JSON.stringify(markup));
    form.set("photo", new Blob([photo.bytes as BlobPart], { type: "image/png" }), photo.filename);
    result = await callForm<Sent>("sendPhoto", form, 60_000);
  }

  // Telegram returns every size it made. The last is the largest, and the
  // one worth keeping: a file_id for a thumbnail would send a thumbnail.
  const sizes = result.photo ?? [];
  return sizes.length ? sizes[sizes.length - 1].file_id : null;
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
  buttons?: Buttons,
): Promise<void> {
  try {
    await call<unknown>(
      "editMessageText",
      {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        // No buttons means the question is answered and cannot be answered
        // again by somebody scrolling back to it.
        reply_markup: keyboard(buttons) ?? { inline_keyboard: [] },
      },
      15_000,
    );
  } catch (error) {
    // "message is not modified" is Telegram saying the edit would change
    // nothing — a second tap on the same button. It is the state we
    // wanted. It used to throw, and the owner got "failed to handle a
    // message" every time somebody double-tapped.
    if (!notModified(error)) throw error;
  }
}

/** True for Telegram's "message is not modified", whatever wrapped it. */
export function notModified(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes("message is not modified");
}

/* ------------------------------------------------------------- files -- */

/**
 * Fetch a file a student sent.
 *
 * The URL Telegram gives back has the bot token in its path, so it is
 * never logged, never stored and never passed anywhere but straight into
 * the fetch below.
 */
export async function downloadFile(fileId: string): Promise<{ bytes: Uint8Array; type: string }> {
  const file = await call<{ file_path: string }>("getFile", { file_id: fileId }, 15_000);
  const response = await fetch(`${API}/file/bot${token()}/${file.file_path}`);
  if (!response.ok) throw new Error(`could not fetch the file (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // The file itself first. Telegram's file server sends photos as
  // application/octet-stream, so the header alone refused every
  // screenshot a student ever sent through the bot.
  const header = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const type = sniffImageType(bytes) ?? (header.startsWith("image/") ? header : "application/octet-stream");
  return { bytes, type };
}

/* ------------------------------------------- what the bot says it is -- */

/** All three take a language, so a student sees their own in the chat list. */
export async function setMyShortDescription(text: string, languageCode?: string): Promise<void> {
  await call<unknown>("setMyShortDescription", { short_description: text, language_code: languageCode }, 15_000);
}

export async function setMyDescription(text: string, languageCode?: string): Promise<void> {
  await call<unknown>("setMyDescription", { description: text, language_code: languageCode }, 15_000);
}

export async function setMyCommands(
  commands: { command: string; description: string }[],
  languageCode?: string,
): Promise<void> {
  await call<unknown>("setMyCommands", { commands, language_code: languageCode }, 15_000);
}

/**
 * What Telegram currently holds, which is the only way to know whether
 * the three setters above actually took. They are write-only otherwise:
 * a call can succeed and still leave the menu empty if it was made
 * against the wrong language, so the bot reads its own profile back at
 * startup and says what it found.
 */
export async function getMyCommands(
  languageCode?: string,
): Promise<{ command: string; description: string }[]> {
  return call("getMyCommands", { language_code: languageCode }, 15_000);
}

export async function getMyDescription(languageCode?: string): Promise<string> {
  const r = await call<{ description: string }>("getMyDescription", { language_code: languageCode }, 15_000);
  return r.description;
}

export async function getMyShortDescription(languageCode?: string): Promise<string> {
  const r = await call<{ short_description: string }>(
    "getMyShortDescription",
    { language_code: languageCode },
    15_000,
  );
  return r.short_description;
}

/** Who the bot is, by its token. Used to name it in the startup log. */
export async function getMe(): Promise<{ id: number; username?: string }> {
  return call("getMe", {}, 15_000);
}

/** Stops the spinner on the pressed button. Telegram requires it. */
export async function answerCallbackQuery(id: string, text?: string): Promise<void> {
  await call<unknown>("answerCallbackQuery", { callback_query_id: id, text }, 15_000);
}

/** True when both the token and the username are set. */
export function configured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
}
