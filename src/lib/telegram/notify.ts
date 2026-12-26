import type { Booking, Student } from "@/generated/prisma";
import { BOT, type BotLang } from "@/bot/messages";
import { longWhen } from "@/lib/i18n/dates";
import { money } from "@/lib/i18n/dict";
import type { Prisma } from "@/generated/prisma";
import { escapeHtml, scrub, sendMessage, type Buttons } from "./api";
import { say } from "./outbox";
import { labelOfBooking } from "@/lib/booking/test-label";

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
/**
 * What this booking is called, in the student's language.
 *
 * One naming for every surface (B5). It used to print the owner's paper
 * title — "Mock 1 — Listening" — in the ✅ and the 🎁, and a bare "Full
 * mock" with no mock name at all.
 */
export function testName(
  booking: { kind: string; paper?: { mockName?: string | null; title: string } | null },
  lang: BotLang,
): string {
  // The mock name comes from the owner's editor, so it is escaped like
  // anything else a person typed before it goes into an HTML message.
  return escapeHtml(labelOfBooking(lang, booking));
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

export type BookingMessage =
  | "gotScreenshot"
  | "confirmedOnline"
  | "confirmedCentre"
  | "rejected"
  | "retryGiven"
  | "expired"
  | "reminder";

/**
 * Build one of the booking messages, in the student's language.
 *
 * Split out from sending it, so the outbox can store what to say and
 * build it at the moment it goes.
 */
export function bookingMessage(
  kind: BookingMessage,
  booking: WithStudent,
  extra?: string,
): { text: string; buttons?: Buttons } {
  const lang = langOf(booking.student);
  const m = BOT[lang];
  const name = testName(booking, lang);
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

  return { text, buttons };
}

/**
 * Queue one of the booking messages.
 *
 * It used to be sent here and now, inside a `quietly()` that logged a
 * failure and moved on — so one bad second on the network lost a ✅ and
 * the student never heard. Now it goes in the outbox, which retries, and
 * the admin can see when something did not get through.
 *
 * `key` is what makes it once: "confirm:<bookingId>" and so on. Without
 * one, a second press would queue a second message.
 */
export async function tellStudent(
  chatId: string,
  kind: BookingMessage,
  booking: WithStudent,
  extra?: string,
  options: { key?: string; tx?: Prisma.TransactionClient } = {},
): Promise<void> {
  const key = options.key ?? `${kind}:${booking.id}:${booking.decidedAt?.getTime() ?? booking.heldFrom.getTime()}`;
  await say(
    {
      studentId: booking.studentId,
      chatId,
      kind,
      payload: { bookingId: booking.id, extra: extra ?? null },
      dedupeKey: key,
    },
    options.tx,
  );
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
  // The owner is reading, not a student: English, whatever the student chose.
  const name = escapeHtml(labelOfBooking("en", booking));
  await quietly(() =>
    sendMessage(
      chat,
      `🔔 New payment to check: ${escapeHtml(booking.fullName)}, ${name}, ${money(booking.price)} so'm`,
      [[{ text: "Open bookings", url: `${SITE}/admin/bookings` }]],
    ),
  );
}
