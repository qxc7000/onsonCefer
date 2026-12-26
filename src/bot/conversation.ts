import { record } from "@/lib/admin/audit";
import { kindOf, markSeen, offerable } from "@/lib/auth/login";
import { catalog, type CatalogTest } from "@/lib/booking/catalog";
import { mockNameOf } from "@/lib/exam/mock-name";
import {
  acceptsScreenshot,
  cleanFullName,
  isFullName,
  normalisePhone,
  type Kind,
} from "@/lib/booking/rules";
import { isAllowedType, saveScreenshot } from "@/lib/booking/screenshots";
import { getSettings, paymentsOpen } from "@/lib/booking/settings";
import { testLabel, type LabelKind } from "@/lib/booking/test-label";
import {
  bookingByCode,
  createBooking,
  move,
  openSlots,
} from "@/lib/booking/store";
import { prisma } from "@/lib/db/client";
import { dayChip, dayKey, longWhen, shortWhen, timeOf } from "@/lib/i18n/dates";
import { money } from "@/lib/i18n/dict";
import { notifyAdmin, tellStudent } from "@/lib/telegram/notify";
import {
  downloadFile,
  escapeHtml,
  grid,
  type Buttons,
  type From,
  type Menu,
  type Update,
} from "@/lib/telegram/api";
import { BOT, LANG_PICK, type BotLang } from "./messages";
import { clearState, readState, writeState, type Draft, type State } from "./state";

/**
 * The bot's conversation.
 *
 * Everything a student can do in Telegram happens here, and every booking
 * it makes goes through the same `createBooking` the website uses. Two
 * booking paths with two sets of rules is two products.
 *
 * What this file returns, rather than does: a list of things to send. The
 * process that owns the Telegram connection carries them out. That keeps
 * the decisions testable and stops a half-sent conversation from leaving
 * the database in a state nobody chose.
 */

export type Out =
  | {
      do: "send";
      chatId: string;
      text: string;
      buttons?: Buttons;
      menu?: Menu;
      requestContact?: string;
      /** This message is the live booking step: remember its id. */
      stepMessage?: boolean;
    }
  | { do: "edit"; chatId: string; messageId: number; text: string; buttons?: Buttons }
  | { do: "photo"; chatId: string; caption: string; buttons?: Buttons; menu?: Menu }
  | { do: "answer"; id: string; text?: string }
  | { do: "notify"; text: string };

export const YES = "login:yes:";
export const NO = "login:no:";

const SITE = process.env.SITE_URL ?? "https://cefermock.chinozlik.uz";

/* ------------------------------------------------------------- helpers -- */

function menuOf(lang: BotLang): Menu {
  const m = BOT[lang].menu;
  return [
    [m.book, m.myTests],
    [m.website, m.help, m.language],
  ];
}

async function studentOf(from: From) {
  const telegramId = String(from.id);
  return prisma.student.upsert({
    where: { telegramId },
    // Their Telegram name may have changed since they last sat one.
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
}

function langOf(student: { lang: "UZ" | "EN" | null }): BotLang {
  return student.lang === "EN" ? "en" : "uz";
}

function kindLabel(lang: BotLang, kind: Kind): string {
  return BOT[lang].kind[kind.toLowerCase() as "full"];
}

/**
 * "Listening · Mock 1" — the section, then the mock's name.
 *
 * `test.title` is already the mock's name on its own: the catalogue
 * stopped handing out "Mock 1 — Listening" when the section started
 * being printed next to it.
 */
function nameOfTest(lang: BotLang, test: CatalogTest): string {
  // One naming for every surface — the bot, the site, the admin chat and
  // the result — so a student reads one name for what they paid for.
  return testLabel(lang, test.kind as LabelKind, test.title);
}

/** Back and Cancel, together on the last row of every booking step. */
function nav(lang: BotLang, back: string): Buttons {
  return [[
    { text: BOT[lang].back, data: back },
    { text: BOT[lang].cancel, data: "b:cancel" },
  ]];
}

/** Cancel on its own, for the first step, which has nothing to go back to. */
function cancelOnly(lang: BotLang): Buttons {
  return [[{ text: BOT[lang].cancel, data: "b:cancel" }]];
}

/* ------------------------------------------------------- booking steps -- */

async function stepKind(lang: BotLang): Promise<{ text: string; buttons: Buttons }> {
  const settings = await getSettings();
  const items = await catalog(settings);
  const kinds = [...new Set(items.map((i) => i.kind))];
  // One kind per row: the text carries a name and a price and needs the width.
  const buttons: Buttons = kinds.map((kind) => [{
    text: BOT[lang].kindButton(kindLabel(lang, kind), `${money(settings.prices[kind.toLowerCase() as "full"])} ${lang === "uz" ? "soʻm" : "so'm"}`),
    data: `b:kind:${kind}`,
  }]);
  return { text: `${BOT[lang].pickKind}\n\n${BOT[lang].kindNote}`, buttons: [...buttons, ...cancelOnly(lang)] };
}

async function stepTest(lang: BotLang, kind: Kind): Promise<{ text: string; buttons: Buttons } | null> {
  const settings = await getSettings();
  const items = (await catalog(settings)).filter((i) => i.kind === kind);
  if (items.length <= 1) return null;
  return {
    text: BOT[lang].pickTest(kindLabel(lang, kind)),
    buttons: [...items.map((i) => [{ text: i.title, data: `b:test:${i.id}` }]), ...nav(lang, "b:back:kind")],
  };
}

function stepPlace(lang: BotLang): { text: string; buttons: Buttons } {
  return {
    text: BOT[lang].pickPlace,
    buttons: [
      [{ text: BOT[lang].centre, data: "b:place:CENTRE" }],
      [{ text: BOT[lang].online, data: "b:place:ONLINE" }],
      ...nav(lang, "b:back:kind"),
    ],
  };
}

async function stepDay(lang: BotLang): Promise<{ text: string; buttons: Buttons }> {
  const settings = await getSettings();
  const slots = await openSlots(settings);
  if (slots.length === 0) {
    return { text: BOT[lang].noTimes, buttons: nav(lang, "b:back:place") };
  }
  // Only days that still have a seat.
  const days = [...new Set(slots.map((s) => dayKey(s.start.toISOString())))];
  return {
    text: BOT[lang].pickDay,
    buttons: [
      ...grid(
        days.map((d) => {
          const chip = dayChip(`${d}T12:00:00.000Z`, lang);
          return { text: `${chip.weekday} ${chip.day} ${chip.month}`, data: `b:day:${d}` };
        }),
        3,
      ),
      ...nav(lang, "b:back:place"),
    ],
  };
}

async function stepTime(lang: BotLang, day: string): Promise<{ text: string; buttons: Buttons }> {
  const settings = await getSettings();
  const slots = (await openSlots(settings)).filter((s) => dayKey(s.start.toISOString()) === day);
  const chip = dayChip(`${day}T12:00:00.000Z`, lang);
  return {
    text: BOT[lang].pickTime(`${chip.weekday} ${chip.day} ${chip.month}`),
    buttons: [
      ...grid(
        slots.map((s) => ({
          text: BOT[lang].timeButton(timeOf(s.start.toISOString()), s.seatsLeft),
          data: `b:time:${s.start.toISOString()}`,
        })),
        2,
      ),
      ...nav(lang, "b:back:day"),
    ],
  };
}

function stepName(lang: BotLang, suggestion: string | null): { text: string; buttons: Buttons } {
  const buttons: Buttons = suggestion
    ? [[{ text: BOT[lang].useName(suggestion), data: "b:name:use" }], ...nav(lang, "b:back:place")]
    : nav(lang, "b:back:place");
  return { text: BOT[lang].askName, buttons };
}

async function stepSummary(
  lang: BotLang,
  draft: Draft,
): Promise<{ text: string; buttons: Buttons }> {
  const settings = await getSettings();
  const test = (await catalog(settings)).find((i) => i.id === draft.testId);
  return {
    text: BOT[lang].summary({
      test: test ? escapeHtml(nameOfTest(lang, test)) : "—",
      place: draft.place === "CENTRE" ? BOT[lang].centre : BOT[lang].online,
      time: draft.slotStart ? longWhen(draft.slotStart, lang) : null,
      name: escapeHtml(draft.fullName ?? ""),
      phone: escapeHtml(draft.phone ?? ""),
      price: `${money(test?.price ?? 0)} ${lang === "uz" ? "soʻm" : "so'm"}`,
    }),
    buttons: [
      [{ text: BOT[lang].correct, data: "b:confirm" }],
      [
        { text: BOT[lang].change, data: "b:back:place" },
        { text: BOT[lang].cancel, data: "b:cancel" },
      ],
    ],
  };
}

async function stepPay(lang: BotLang, code: string): Promise<{ text: string; buttons: Buttons }> {
  const settings = await getSettings();
  const booking = await bookingByCode(code);
  const test = booking
    ? (await catalog(settings)).find((i) => i.id === (booking.paperId ?? "full"))
    : null;
  return {
    text: BOT[lang].pay({
      price: `${money(booking?.price ?? test?.price ?? 0)} ${lang === "uz" ? "soʻm" : "so'm"}`,
      card: settings.card.replace(/(\d{4})(?=\d)/g, "$1 "),
      holder: escapeHtml(settings.cardHolder),
      code,
    }),
    buttons: [[{ text: BOT[lang].cancelBooking, data: `b:drop:${code}` }]],
  };
}

/* ------------------------------------------------------------- the bot -- */

/**
 * One update in, a list of things to send out.
 *
 * Nothing in the callback data is trusted: every id it carries is looked
 * up again, and every booking is made by the shared function that checks
 * the seat inside the transaction that takes it.
 */
/**
 * Private chats only.
 *
 * Telegram lets anyone add a bot to a group. This one books tests and
 * logs people in; in a group it would do both for whoever typed, in front
 * of everyone. BotFather's /setjoingroups → Disable is the other half of
 * this, and the owner does that; this is the half that holds even if the
 * setting is ever turned back on.
 *
 * A missing `type` is treated as private: Telegram always sends it, and
 * refusing a real student over a missing field would be worse.
 */
function isPrivate(update: Update): boolean {
  const type = update.callback_query?.message?.chat.type ?? update.message?.chat.type;
  return type === undefined || type === "private";
}

export async function handle(update: Update): Promise<Out[]> {
  if (!isPrivate(update)) return [];
  if (update.callback_query) return onPress(update);
  if (update.message) return onMessage(update);
  return [];
}

/* ---------------------------------------------------------- messages -- */

async function onMessage(update: Update): Promise<Out[]> {
  const message = update.message!;
  if (!message.from) return [];
  const chatId = String(message.chat.id);
  const student = await studentOf(message.from);
  const lang = langOf(student);
  const m = BOT[lang];
  const state = await readState(chatId);

  // A photo while a booking is waiting on one is a payment screenshot,
  // whatever step the conversation thinks it is on.
  const photo = message.photo?.[message.photo.length - 1]?.file_id;
  const asFile = message.document?.mime_type?.startsWith("image/") ? message.document.file_id : null;
  if (photo || asFile) {
    // The draft holds a code while a booking is being made. Afterwards it
    // is cleared — and a refused booking says "send a new screenshot
    // here", which then landed on a conversation with no code and was
    // answered "use the buttons". So ask the bookings instead.
    const code = state.draft.code ?? (await waitingForScreenshot(student.id));
    if (code) {
      const draft = { ...state.draft, code };
      return takeScreenshot(chatId, lang, { ...state, draft }, (photo ?? asFile)!);
    }
  }

  // A shared contact is only believed when it is the sender's own.
  if (message.contact && state.step === "phone") {
    if (message.contact.user_id !== message.from.id) {
      return [{ do: "send", chatId, text: m.badPhone, requestContact: m.sharePhone }];
    }
    const phone = normalisePhone(message.contact.phone_number);
    if (!phone) return [{ do: "send", chatId, text: m.badPhone, requestContact: m.sharePhone }];
    return afterPhone(chatId, lang, state, phone, student.id);
  }

  const text = (message.text ?? "").trim();
  if (!text) return [{ do: "send", chatId, text: m.useButtons, menu: menuOf(lang) }];

  /* ---- commands ---- */
  if (text.startsWith("/start")) {
    const argument = text.slice("/start".length).trim();
    if (!argument) return welcome(chatId, student, lang);
    if (argument.startsWith("pay_")) return resumePayment(chatId, lang, argument.slice(4), student.id);
    // The FAQ's "Ask in Telegram" button. Without this the word "help"
    // would be read as a login code and answered "that code has expired".
    if (argument === "help") return [{ do: "send", chatId, text: m.help, buttons: [[{ text: m.writeToUs, data: "h:write" }]] }];
    return login(chatId, lang, argument, student.lang === null);
  }
  if (text.startsWith("/language")) return [{ do: "send", chatId, text: LANG_PICK.text, buttons: LANG_PICK.buttons }];
  if (text.startsWith("/help") || text === m.menu.help) {
    return [{ do: "send", chatId, text: m.help, buttons: [[{ text: m.writeToUs, data: "h:write" }]] }];
  }
  if (text.startsWith("/book") || text === m.menu.book) return startBooking(chatId, lang, student.lang === null);
  // /mytests is in the command menu, so it has to do something. It was
  // advertised and unhandled, which answered "use the buttons".
  if (text.startsWith("/mytests") || text === m.menu.myTests) return myTests(chatId, lang, student.id);
  if (text === m.menu.website) return [{ do: "send", chatId, text: SITE, menu: menuOf(lang) }];
  if (text === m.menu.language) return [{ do: "send", chatId, text: LANG_PICK.text, buttons: LANG_PICK.buttons }];

  /* ---- a step that is waiting for typed text ---- */
  if (state.step === "name") {
    const name = cleanFullName(text);
    if (!isFullName(name)) return [{ do: "send", chatId, text: m.badName }];
    return afterName(chatId, lang, state, name);
  }
  if (state.step === "phone") {
    const phone = normalisePhone(text);
    if (!phone) return [{ do: "send", chatId, text: m.badPhone, requestContact: m.sharePhone }];
    return afterPhone(chatId, lang, state, phone, student.id);
  }
  if (state.step === "writing") {
    // They tapped "Write to us" and this is the one message that goes on.
    await clearState(chatId);
    // Their name and username are theirs to choose, and "Ali <3" would
    // make Telegram refuse the whole message: the owner would never hear
    // about the question, and the student would still be told "Sent".
    const who = student.username
      ? `@${escapeHtml(student.username)}`
      : `${escapeHtml(student.firstName)} (id ${student.telegramId})`;
    const codes = await prisma.booking.findMany({
      where: { studentId: student.id },
      select: { code: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    return [
      { do: "send", chatId, text: m.sentToUs, menu: menuOf(lang) },
      {
        do: "notify",
        text:
          `✉️ ${who}\n📱 ${escapeHtml(student.phone ?? "—")}\n🧾 ${codes.map((c) => c.code).join(", ") || "—"}\n\n` +
          escapeHtml(text.slice(0, 1000)),
      },
    ];
  }

  // Anything else. The owner does not want loose messages arriving.
  return [{ do: "send", chatId, text: m.useButtons, menu: menuOf(lang) }];
}

/* --------------------------------------------------------- the pieces -- */

async function welcome(chatId: string, student: { lang: "UZ" | "EN" | null; firstName: string }, lang: BotLang): Promise<Out[]> {
  if (student.lang === null) {
    return [{ do: "send", chatId, text: LANG_PICK.text, buttons: LANG_PICK.buttons }];
  }
  await clearState(chatId);
  // One message, not two: the menu rides on the photo.
  return [{ do: "photo", chatId, caption: BOT[lang].welcome(escapeHtml(student.firstName)), menu: menuOf(lang) }];
}

async function login(chatId: string, lang: BotLang, token: string, needsLang: boolean): Promise<Out[]> {
  if (needsLang) {
    // Ask the language first, then carry on with the login they came for.
    await writeState(chatId, { step: "idle", draft: { code: `login:${token}` } });
    return [{ do: "send", chatId, text: LANG_PICK.text, buttons: LANG_PICK.buttons }];
  }
  if (!(await offerable(token))) {
    return [{ do: "send", chatId, text: BOT[lang].loginExpired }];
  }
  await markSeen(token);
  const where = (await kindOf(token)) === "WEB" ? "website" : "centre";
  return [
    {
      do: "send",
      chatId,
      text: BOT[lang].loginAsk(where),
      buttons: [[
        { text: BOT[lang].loginYes, data: YES + token },
        { text: BOT[lang].loginNo, data: NO + token },
      ]],
    },
  ];
}

async function startBooking(chatId: string, lang: BotLang, needsLang: boolean): Promise<Out[]> {
  if (needsLang) return [{ do: "send", chatId, text: LANG_PICK.text, buttons: LANG_PICK.buttons }];
  const settings = await getSettings();
  if (!paymentsOpen(settings)) {
    return [{ do: "send", chatId, text: BOT[lang].noTimes, menu: menuOf(lang) }];
  }
  await writeState(chatId, { step: "kind", draft: {} });
  const step = await stepKind(lang);
  return [{ do: "send", chatId, text: step.text, buttons: step.buttons }];
}

async function afterName(chatId: string, lang: BotLang, state: State, name: string): Promise<Out[]> {
  await writeState(chatId, { step: "phone", draft: { ...state.draft, fullName: name } });
  return [{ do: "send", chatId, text: BOT[lang].askPhone, requestContact: BOT[lang].sharePhone }];
}

async function afterPhone(
  chatId: string,
  lang: BotLang,
  state: State,
  phone: string,
  studentId: string,
): Promise<Out[]> {
  await prisma.student.update({ where: { id: studentId }, data: { phone } });
  const draft = { ...state.draft, phone };
  await writeState(chatId, { step: "summary", draft });
  const step = await stepSummary(lang, draft);
  return [
    { do: "send", chatId, text: step.text, buttons: step.buttons, menu: menuOf(lang) },
  ];
}

async function myTests(chatId: string, lang: BotLang, studentId: string): Promise<Out[]> {
  const settings = await getSettings();
  const items = await catalog(settings);
  const rows = await prisma.booking.findMany({
    where: { studentId, status: { notIn: ["EXPIRED", "CANCELLED"] } },
    orderBy: { createdAt: "desc" },
    include: { paper: { select: { title: true, mockName: true } } },
    take: 20,
  });
  if (rows.length === 0) {
    return [{ do: "send", chatId, text: `${BOT[lang].myTestsTitle}\n\n${BOT[lang].myTestsEmpty}`, menu: menuOf(lang) }];
  }

  const lines = rows.map((b) => {
    const test = items.find((i) => i.id === (b.paperId ?? "full"));
    const mock = b.paper ? mockNameOf(b.paper) : test?.title;
    const name = escapeHtml(mock ? `${kindLabel(lang, b.kind)} · ${mock}` : "—");
    const status =
      b.status === "AWAITING_PAYMENT" ? BOT[lang].status.awaiting
      : b.status === "CHECKING" ? BOT[lang].status.checking
      : b.status === "REJECTED" ? BOT[lang].status.rejected
      : BOT[lang].status.confirmed;
    const when = b.slotStart ? ` · ${shortWhen(b.slotStart.toISOString(), lang)}` : "";
    return `• <b>${name}</b>${when}\n  ${status} · <code>${b.code}</code>`;
  });

  // One button for the one thing most likely to be next.
  const open = rows.find((b) => b.status === "AWAITING_PAYMENT" || b.status === "REJECTED");
  const buttons: Buttons | undefined = open
    ? [[{ text: BOT[lang].menu.myTests, url: `${SITE}/profile` }], [{ text: BOT[lang].status.awaiting, url: `${SITE}/book?code=${open.code}` }]]
    : [[{ text: BOT[lang].menu.myTests, url: `${SITE}/profile` }]];

  return [{ do: "send", chatId, text: `${BOT[lang].myTestsTitle}\n\n${lines.join("\n\n")}`, buttons }];
}

async function resumePayment(chatId: string, lang: BotLang, code: string, studentId: string): Promise<Out[]> {
  const booking = await bookingByCode(code, studentId);
  // Each of these used to answer "⌛ This code has expired. Make a new
  // one on the website." — which is about a login code and tells a
  // student with a real booking nothing they can act on.
  if (!booking) {
    return [{ do: "send", chatId, text: BOT[lang].noBookingForPhoto, menu: menuOf(lang) }];
  }
  if (!acceptsScreenshot(booking.status)) {
    return [{ do: "send", chatId, text: closedBookingText(lang, booking.status, booking.code), menu: menuOf(lang) }];
  }
  await writeState(chatId, { step: "pay", draft: { code } });
  const step = await stepPay(lang, code);
  return [{ do: "send", chatId, text: step.text, buttons: step.buttons, menu: menuOf(lang) }];
}

/**
 * The booking a photo sent out of the blue belongs to.
 *
 * `acceptsScreenshot` is the rule: one waiting to be paid, or one that
 * was refused and is being sent again. Newest first, because that is the
 * one they are looking at.
 */
async function waitingForScreenshot(studentId: string): Promise<string | null> {
  const rows = await prisma.booking.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    select: { code: true, status: true },
    take: 10,
  });
  return rows.find((b) => acceptsScreenshot(b.status))?.code ?? null;
}

/** What a booking that cannot take a screenshot should say about itself. */
function closedBookingText(lang: BotLang, status: string, code: string): string {
  const m = BOT[lang];
  if (status === "CHECKING") return m.alreadyChecking(code);
  if (status === "CONFIRMED") return m.alreadyConfirmed(code);
  return m.bookingClosed(code);
}

async function takeScreenshot(chatId: string, lang: BotLang, state: State, fileId: string): Promise<Out[]> {
  const code = state.draft.code!;
  const booking = await bookingByCode(code);
  if (!booking) return [{ do: "send", chatId, text: BOT[lang].noBookingForPhoto, menu: menuOf(lang) }];
  if (!acceptsScreenshot(booking.status)) {
    return [{ do: "send", chatId, text: closedBookingText(lang, booking.status, booking.code), menu: menuOf(lang) }];
  }

  const file = await downloadFile(fileId);
  // A file we cannot store is the student's to fix, not an error for the
  // owner to read about. Before this, an unstorable file threw: the owner
  // got "failed to handle a message" and the student got silence.
  if (!isAllowedType(file.type)) {
    return [{ do: "send", chatId, text: BOT[lang].notAPhoto }];
  }
  const saved = await saveScreenshot(file.bytes, file.type);
  const moved = await move(booking.id, "CHECKING", "student", {
    screenshotPath: saved.name,
    screenshotVia: "BOT",
    sentAt: new Date(),
    // Sending the screenshot is how they accept it in the bot; the pay
    // message says so right above the card number.
    noRefundAt: booking.noRefundAt ?? new Date(),
  });
  // The rules refused the move — the booking changed under them between
  // the two reads. Say what it is now, not "that code has expired".
  if (!moved) {
    const now = await bookingByCode(code);
    return [
      {
        do: "send",
        chatId,
        text: now ? closedBookingText(lang, now.status, now.code) : BOT[lang].noBookingForPhoto,
        menu: menuOf(lang),
      },
    ];
  }

  await record({
    userId: null,
    action: "booking.screenshot",
    entity: "Booking",
    entityId: booking.id,
    after: { code: booking.code, via: "BOT" },
  });
  const payMessage = state.draft.messageId;
  await clearState(chatId);
  await notifyAdmin(booking);

  const out: Out[] = [];
  // Take Cancel off the payment message. The booking is being checked
  // now, and a button that undoes it is no longer the student's move —
  // the owner's decision is. The text stays: the code and the card are
  // worth keeping on screen.
  if (payMessage) {
    const step = await stepPay(lang, code);
    out.push({ do: "edit", chatId, messageId: payMessage, text: step.text });
  }
  out.push({ do: "send", chatId, text: BOT[lang].gotScreenshot, menu: menuOf(lang) });
  return out;
}

/* ----------------------------------------------------------- presses -- */

/** A toast on the button itself, changing nothing in the chat. */
function toast(id: string, text: string): Out {
  return { do: "answer", id, text };
}

/**
 * Which step each button belongs to.
 *
 * Back and Cancel sit on every step of the booking; the rest belong to
 * exactly the step that drew them. Anything arriving on the wrong step
 * is an old message being tapped, and gets the `oldButton` toast.
 */
const BOOKING_STEPS: State["step"][] = ["kind", "test", "place", "day", "time", "name", "phone", "summary"];
const STEP_OF_VERB: Record<string, State["step"][]> = {
  kind: ["kind"],
  test: ["test"],
  place: ["place"],
  day: ["day"],
  time: ["time"],
  name: ["name"],
  confirm: ["summary"],
  drop: ["pay", "idle"],
  back: BOOKING_STEPS,
  cancel: BOOKING_STEPS,
};

function belongsToStep(verb: string, step: State["step"]): boolean {
  return STEP_OF_VERB[verb]?.includes(step) ?? false;
}

async function onPress(update: Update): Promise<Out[]> {
  const query = update.callback_query!;
  const data = query.data ?? "";
  const chatId = String(query.message?.chat.id ?? query.from.id);
  const messageId = query.message?.message_id;
  const student = await studentOf(query.from);
  const out: Out[] = [{ do: "answer", id: query.id }];
  const state = await readState(chatId);

  /* language */
  if (data.startsWith("lang:")) {
    const picked: BotLang = data.slice(5) === "en" ? "en" : "uz";
    await prisma.student.update({ where: { id: student.id }, data: { lang: picked === "en" ? "EN" : "UZ" } });
    if (messageId) out.push({ do: "edit", chatId, messageId, text: BOT[picked].languageSet });
    // Whatever they were doing before the question, carry on with it.
    const pending = state.draft.code?.startsWith("login:") ? state.draft.code.slice(6) : null;
    await clearState(chatId);
    if (pending) return [...out, ...(await login(chatId, picked, pending, false))];
    return [...out, ...(await welcome(chatId, { ...student, lang: picked === "en" ? "EN" : "UZ" }, picked))];
  }

  const lang = langOf(student);
  const m = BOT[lang];

  /* login */
  if (data.startsWith(YES) || data.startsWith(NO)) {
    const token = data.slice((data.startsWith(YES) ? YES : NO).length);
    const text = await answerLogin(data.startsWith(YES), token, query.from, student.id, lang);
    if (messageId) out.push({ do: "edit", chatId, messageId, text });
    else out.push({ do: "send", chatId, text });
    return out;
  }

  /* help */
  if (data === "h:write") {
    await writeState(chatId, { step: "writing", draft: {} });
    if (messageId) out.push({ do: "edit", chatId, messageId, text: m.writeNow });
    return out;
  }

  /* booking */
  if (!data.startsWith("b:")) return out;
  const [, verb, ...rest] = data.split(":");
  const value = rest.join(":");

  // A press that does not belong to the step the conversation is on is
  // somebody scrolling back and tapping an old message. It used to be
  // obeyed: a second tap on "✅ Correct, go to payment" ran makeBooking
  // with an empty draft and answered "Please write your first name".
  if (!belongsToStep(verb, state.step)) return [toast(query.id, m.oldButton)];
  // And it has to come from the message the step is being drawn on.
  if (state.draft.messageId && messageId && state.draft.messageId !== messageId) {
    return [toast(query.id, m.oldButton)];
  }

  const draft = { ...state.draft };

  const show = async (step: State["step"], made: { text: string; buttons: Buttons }) => {
    await writeState(chatId, { step, draft });
    if (messageId) out.push({ do: "edit", chatId, messageId, text: made.text, buttons: made.buttons });
    else out.push({ do: "send", chatId, text: made.text, buttons: made.buttons, stepMessage: true });
    return out;
  };

  switch (verb) {
    case "cancel":
      await clearState(chatId);
      if (messageId) out.push({ do: "edit", chatId, messageId, text: m.cancelled });
      return out;

    case "kind": {
      const kind = value as Kind;
      draft.kind = kind;
      const chooseTest = await stepTest(lang, kind);
      if (chooseTest) return show("test", chooseTest);
      // Only one paper for this kind: take it and move on.
      const settings = await getSettings();
      draft.testId = (await catalog(settings)).find((i) => i.kind === kind)?.id;
      return show("place", stepPlace(lang));
    }

    case "test":
      draft.testId = value;
      return show("place", stepPlace(lang));

    case "place":
      draft.place = value === "CENTRE" ? "CENTRE" : "ONLINE";
      if (draft.place === "ONLINE") {
        draft.slotStart = undefined;
        return show("name", stepName(lang, suggestedName(student)));
      }
      return show("day", await stepDay(lang));

    case "day":
      draft.day = value;
      return show("time", await stepTime(lang, value));

    case "time":
      draft.slotStart = value;
      return show("name", stepName(lang, suggestedName(student)));

    case "name": {
      const suggestion = suggestedName(student);
      if (!suggestion) return out;
      draft.fullName = suggestion;
      await writeState(chatId, { step: "phone", draft });
      out.push({ do: "send", chatId, text: m.askPhone, requestContact: m.sharePhone });
      return out;
    }

    case "back":
      if (value === "kind") return show("kind", await stepKind(lang));
      if (value === "place") return show("place", stepPlace(lang));
      if (value === "day") return show("day", await stepDay(lang));
      return out;

    case "confirm":
      return [...out, ...(await makeBooking(chatId, lang, draft, student.id, messageId))];

    case "drop": {
      const booking = await bookingByCode(value, student.id);
      if (booking) await move(booking.id, "CANCELLED", "student");
      await clearState(chatId);
      if (messageId) out.push({ do: "edit", chatId, messageId, text: m.cancelled });
      return out;
    }
  }
  return out;
}

function suggestedName(student: { firstName: string; lastName: string | null; fullName: string | null }): string | null {
  if (student.fullName && isFullName(student.fullName)) return student.fullName;
  const both = [student.firstName, student.lastName].filter(Boolean).join(" ");
  return isFullName(both) ? both : null;
}

async function makeBooking(
  chatId: string,
  lang: BotLang,
  draft: Draft,
  studentId: string,
  messageId?: number,
): Promise<Out[]> {
  const result = await createBooking({
    studentId,
    testId: draft.testId ?? "",
    place: draft.place ?? "ONLINE",
    slotStart: draft.slotStart ?? null,
    fullName: draft.fullName ?? "",
    phone: draft.phone ?? "",
  });

  if (!result.ok) {
    // The seat went while they were typing, or booking closed for it, or
    // they already hold one at that time. All three mean: look at the
    // day list again, which now shows what is really free.
    if (result.error === "slot_full" || result.error === "too_late" || result.error === "already_booked_at_time") {
      await writeState(chatId, { step: "day", draft: { ...draft, slotStart: undefined } });
      const step = await stepDay(lang);
      const say = result.error === "already_booked_at_time" ? BOT[lang].oneAtATime : BOT[lang].slotFull;
      const back: Out[] = messageId
        ? [{ do: "edit", chatId, messageId, text: `${say}\n\n${step.text}`, buttons: step.buttons }]
        : [{ do: "send", chatId, text: `${say}\n\n${step.text}`, buttons: step.buttons, stepMessage: true }];
      return back;
    }
    // Already paid for this test and not sat it: selling it twice would
    // be taking money for something they already hold.
    if (result.error === "already_have") {
      await clearState(chatId);
      return [
        {
          do: "send",
          chatId,
          text: BOT[lang].alreadyConfirmed(result.code ?? ""),
          menu: menuOf(lang),
        },
      ];
    }
    return [{ do: "send", chatId, text: BOT[lang].badName }];
  }

  const code = result.booking.code;
  // The id is kept so the Cancel button can be taken off this message once
  // the screenshot arrives: cancelling a booking that is already being
  // checked is not something the student should still be offered.
  await writeState(chatId, { step: "pay", draft: { code, messageId } });
  const step = await stepPay(lang, code);
  return messageId
    ? [{ do: "edit", chatId, messageId, text: step.text, buttons: step.buttons }]
    : [{ do: "send", chatId, text: step.text, buttons: step.buttons }];
}

async function answerLogin(
  yes: boolean,
  token: string,
  from: From,
  studentId: string,
  lang: BotLang,
): Promise<string> {
  if (!(await offerable(token))) return BOT[lang].loginExpired;

  if (!yes) {
    await prisma.loginToken.updateMany({
      where: { token, status: { in: ["PENDING", "SEEN"] } },
      data: { status: "DECLINED" },
    });
    return BOT[lang].loginDeclined;
  }

  const claimed = await prisma.loginToken.updateMany({
    where: { token, status: { in: ["PENDING", "SEEN"] } },
    data: { status: "CONFIRMED", studentId },
  });
  if (claimed.count === 0) return BOT[lang].loginExpired;

  await record({
    userId: null,
    action: "student.confirm",
    entity: "Student",
    entityId: studentId,
    after: { username: from.username ?? null },
  });
  return BOT[lang].loginDone;
}

export { tellStudent };
