import type { Booking, Student } from "@/generated/prisma";
import { BOT, type BotLang } from "@/bot/messages";
import { longWhen } from "@/lib/i18n/dates";
import { money } from "@/lib/i18n/dict";
import { escapeHtml, scrub, sendMessage, type Buttons } from "./api";

/**
 * Messages the website causes the bot to send.
 *
 * The owner's rule is that the bot does all the talking: nobody at the
 * centre writes to a student. So a confirm pressed in the panel, or a
 * screenshot uploaded on the site, ends up here.
 *
 * Nothing in this file is allowed to stop the thing that called it. A
 * student whose payment was confirmed is confirmed whether or not
 * Telegram was reachable at that second, and the panel must not show an
 * error for it.
 */

const SITE = process.env.SITE_URL ?? "https://cefermock.chinozlik.uz";

export function langOf(student: { lang: "UZ" | "EN" | null }): BotLang {
  return student.lang === "EN" ? "en" : "uz";
}

/** The name of what was booked, in their language. */
export function testName(booking: { kind: string }, lang: BotLang, paperTitle?: string | null): string {
  if (booking.kind === "FULL") return BOT[lang].kind.full;
  // The title is typed by the owner in the paper editor and goes into an
  // HTML message, so it is escaped like anything else a person wrote.
  return paperTitle ? escapeHtml(paperTitle) : BOT[lang].kind[booking.kind.toLowerCase() as "listening"];
}

type WithStudent = Booking & { student: Student; paper?: { title: string } | null };

async function quietly(what: () => Promise<unknown>): Promise<void> {
  try {
    await what();
  } catch (error) {
    // Logged, never thrown: see the note at the top.
    console.error("telegram notify:", scrub(error instanceof Error ? error.message : String(error)));
  }
}

/** One of the booking messages, in the student's language. */
export async function tellStudent(
  chatId: string,
  kind: "gotScreenshot" | "confirmedOnline" | "confirmedCentre" | "rejected" | "retryGiven" | "expired" | "reminder",
  booking: WithStudent,
  /** The rejection reason, or the centre's address — whichever the
   *  message needs. Both come from the caller, which has them already. */
  extra?: string,
): Promise<void> {
  const lang = langOf(booking.student);
  const m = BOT[lang];
  const name = testName(booking, lang, booking.paper?.title);
  const when = booking.slotStart ? longWhen(booking.slotStart.toISOString(), lang) : "";

  let text: string;
  let buttons: Buttons | undefined;

  switch (kind) {
    case "gotScreenshot":
      text = m.gotScreenshot;
      break;
    case "confirmedOnline":
      text = m.confirmedOnline(name);
      buttons = [[{ text: m.openTest, url: `${SITE}/tests/${booking.paperId ?? "full"}` }]];
      break;
    case "confirmedCentre":
      text = m.confirmedCentre({ test: name, when, address: escapeHtml(extra ?? "") });
      break;
    case "rejected":
      // Typed by the owner, in a hurry, into an HTML message. A "<" in
      // it made Telegram refuse the message, quietly: the student never
      // learned their payment was refused.
      text = m.rejected(escapeHtml(extra ?? ""));
      break;
    case "retryGiven":
      text = m.retryGiven(name);
      buttons = [[{ text: m.openTest, url: `${SITE}/tests/${booking.paperId ?? "full"}` }]];
      break;
    case "expired":
      text = m.expired;
      buttons = [[{ text: m.menu.book, url: `${SITE}/book` }]];
      break;
    case "reminder":
      text = m.reminder({ time: when, address: escapeHtml(extra ?? "") });
      break;
  }

  await quietly(() => sendMessage(chatId, text, buttons));
}

/**
 * Tell the operator a payment is waiting.
 *
 * The screenshot itself never goes to the chat. It is a picture of
 * somebody's banking app; it belongs in the panel, behind a login, and
 * nowhere a message can be forwarded out of.
 */
export async function notifyAdmin(booking: WithStudent): Promise<void> {
  const chat = process.env.ADMIN_CHAT_ID;
  if (!chat) return;
  const lang = langOf(booking.student);
  const name = testName(booking, lang, booking.paper?.title);
  await quietly(() =>
    sendMessage(
      chat,
      `🔔 New payment to check: ${escapeHtml(booking.fullName)}, ${name}, ${money(booking.price)} so'm`,
      [[{ text: "Open bookings", url: `${SITE}/admin/bookings` }]],
    ),
  );
}
