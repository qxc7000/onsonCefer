# 02 — The bot: every message, every button, every wrong input

Built from the code read for 01 (`src/bot/*`, `scripts/bot.ts`, `src/lib/telegram/*`, `src/lib/booking/*`), at commit `f48b44b`.
Current behaviour is quoted with file:line so it can be checked. **Target** is what to build.

Words: new and changed texts are in §8, in both languages. They follow DESIGN.md §6 (ʻ U+02BB in oʻ/gʻ, ʼ U+02BC for the tutuq belgisi). They need the same native-speaker check as the rest of the Uzbek.

---

## 1. Ground rules for the whole bot

1. **Private chats only.** `Update` has no `chat.type`; a bot added to a group would book and log people in from the group. Add `chat.type` to the type and ignore anything that isn't `"private"` (or turn groups off in BotFather with /setjoingroups — do both).
2. **Every press is checked against the step it belongs to.** Today a `b:confirm` arriving when the step isn't `summary` still runs `makeBooking` with an empty draft and answers "Please write your first name and surname" (`conversation.ts:630, 676`). That is what a double tap on "✅ Correct" does now. Target: a press whose verb doesn't belong to the current step, or that comes from a message that isn't the current step message, gets the callback toast `oldButton` and changes nothing.
3. **The current step message is known.** Store its `message_id` in the draft as soon as it's sent (make `perform()` return the ids it sent, and the conversation saves the step message's id). Steps keep being edited in place, as now.
4. **No generic error text.** `loginExpired` ("⌛ This code has expired. Make a new one on the website.") is used today for: a login code that ran out (right), a `pay_` code that isn't payable (`:452`), a booking not found for a photo (`:479`), and a photo the rules refuse (`:497`). Each gets its own message (§8).
5. **Nothing a person typed goes into HTML unescaped.** Today: the reject reason (owner) and the full name in the admin alert (student). Escape both.
6. **"message is not modified" is not an error.** Telegram returns it when an edit changes nothing (a second tap on the same button). Today it throws, the owner gets "CeferMock bot: failed to handle a message". Catch and ignore it in `editMessageText`.
7. **Every outgoing student message that isn't a direct reply goes through the outbox** (03-edge-cases.md §5): ✅ ❌ ⌛ ⏰ 🎁 📊 🧑‍🏫, and the 📩 for a website upload.
8. **Names of tests** everywhere come from one `testLabel(kind, mockName, lang)` (01 §E). Never `paper.title`, never a bare "Full mock".

---

## 2. Ways in

| Input | Now | Target |
|---|---|---|
| First ever message, any | Language pick (both languages in one message). | Same. ✓ |
| `/start` | Welcome photo + a second message whose text is just "📝 Book a test", sent only to carry the menu (`:351-355`). Clears any draft. | **One** message: the welcome photo **with the menu keyboard on it** (`sendPhoto` can carry a reply keyboard). Clears the draft. If the student has a booking waiting for payment, or a refused one, add one line under the welcome: "💳 You have a booking waiting for payment: <test> · <code>" with a "💳 Show payment" button. |
| `/start <login token>` | Asks Yes/No. Language first if unknown. | Same. ✓ After Yes, `loginDone` must say **where to look**: today it says "Go back to the website" even for the centre PC. Two texts (§8). |
| `/start pay_<code>` | Pay message for that booking; any other state → `loginExpired`. Message id not saved. | Pay message; **save its id** so Cancel can be removed later. Not payable → the right message for its state: checking / confirmed / expired / cancelled / not yours (§8). |
| `/start help` | Help + "✉️ Write to us". | Same. ✓ |
| `/book`, 📝 menu | Starts at kind. Payments not set up → `noTimes` (wrong). | Payments not set up → `paymentsSoon`. A booking already waiting for payment → `openBookingExists` with [💳 Show payment] [✖️ Cancel it] / [📝 Book another test]. Otherwise start at kind. |
| `/mytests`, 📋 menu | List with 4 statuses, buttons to the website. | §6. |
| `/help`, ❓ menu | Help. | Same. ✓ |
| `/language`, 🌍 menu | Language pick; picking **clears the draft** and sends the welcome (`:541-543`). | Keep the draft. After picking, re-send the step they were on, in the new language. If idle, the welcome. |
| 🌐 menu | Sends the site URL as text. | A message with a "🌐 Open the website" URL button. |

---

## 3. The booking conversation, step by step

Each row: what the student sees → the buttons (one row per `[ ]` line) → what each does.

| Step | Message (key) | Buttons | Notes |
|---|---|---|---|
| kind | `pickKind` + `kindNote` | one per kind, one per row: `[🧩 Full mock — 80 000 so'm]` `[🎧 Listening — 20 000 so'm]` … then `[✖️ Cancel]` | Prices from Settings. Kinds that have nothing on sale aren't shown. |
| test | `pickTest(kind)` (only when there are 2+ papers of that kind) | one per paper, one per row (`Mock 1`, `Mock 2`) · `[⬅️ Back] [✖️ Cancel]` | |
| place | `pickPlace` | `[🏫 At our centre ⭐]` · `[🏠 Online, at home]` · `[⬅️ Back] [✖️ Cancel]` | Back goes to **test** when there was a test step, else kind. |
| day | `pickDay`, or `noTimes` | days **3 per row**: `[Du 29 dek] [Se 30 dek] [Ch 31 dek]` … · `[⬅️ Back] [✖️ Cancel]` | Only days with a free seat. `noTimes` must match `BOOKING_DAYS` (14). |
| time | `pickTime(day)` | times **3 per row**: `[10:00 · 6] [14:00 · 2] [17:00 · 1]` · `[⬅️ Back] [✖️ Cancel]` | Seats in the label. A time that filled up meanwhile → back to the day list with `slotFull`. |
| name | `askName` | `[✅ Use: Saidikrom Saidusmonov]` (when the Telegram name has two words) · `[⬅️ Back] [✖️ Cancel]` | Typed text is the name. Back goes to time (centre) or place (online) — today it always goes to place. |
| phone | `askPhone` | reply keyboard: `[📱 Share my phone number]` (one-time) | Typed text is the phone. A contact that isn't their own → `badPhone`. |
| summary | `phoneSaved` (carries the menu, so the share keyboard goes away) **then** `summary` | `[✅ Correct, go to payment]` · `[✏️ Change] [✖️ Cancel]` | ✏️ goes to place, keeping what was chosen. |
| pay | `pay` | `[✖️ Cancel booking]` | The booking exists from here. Cancel is removed the moment a screenshot is accepted (done). |
| after photo | `gotScreenshot` (+ admin 🔔) | menu | |

**Button layout (fix `api.ts` `keyboard()`):** `Buttons` becomes rows (`Button[][]`). Rule: choices one per row, except days and times (3 per row); Back and Cancel share the last row. Telegram limits: callback data ≤ 64 bytes (all current ones fit), ≤ 100 buttons per message.

---

## 4. Wrong input, in every state

States: **idle** (no booking draft), **choosing** (kind/test/place/day/time), **name**, **phone**, **summary**, **pay**, **writing** (after "✉️ Write to us"), **which** (new: a photo is waiting for the student to say which booking it pays for).

| Input ↓ / State → | idle | choosing | name | phone | summary | pay | writing | which |
|---|---|---|---|---|---|---|---|---|
| **Text** | `useButtons` + menu | `chooseAbove`, then re-send the step as a new message | the name (two words, else `badName`) | the phone (else `badPhone`) | `chooseAbove` + re-send summary | `payWaiting` (code + 📎 → Photo) | forwarded to the owner, `sentToUs` | `chooseAbove` + re-send the question |
| **Photo / image file** | → §5 photo rules | → §5 | → §5 | → §5 | → §5 | → §5 | → §5 (clears writing) | replaces the waiting photo, asks again |
| **Other file** (PDF, HEIC, video) | `notAPhoto` | `notAPhoto` | `notAPhoto` | `notAPhoto` | `notAPhoto` | `notAPhoto` | `writeText` | `notAPhoto` |
| **Sticker, voice, GIF** | `useButtons` | `chooseAbove` + step | `badName` | `badPhone` | `chooseAbove` + summary | `payWaiting` | `writeText` | `chooseAbove` |
| **Contact** | ignore → `useButtons` | ignore → `chooseAbove` | ignore → `badName` | own → phone; other's → `badPhone` | ignore | ignore → `payWaiting` | `writeText` | ignore |
| **Command / menu button** | §2 | §2 — leaving the draft is fine, it's what they asked | §2 | §2 | §2 | §2 (the booking stays; `/start` shows the 💳 line) | §2, clears writing | §2 |
| **Old button** (from a message that isn't the current step) | toast `oldButton` | toast `oldButton` | toast | toast | toast | toast | toast | toast |
| **The same button twice** | — | second press: toast, no edit | — | — | second ✅: toast, nothing else | — | — | — |

Today (for contrast): every "Text" cell outside name/phone/writing answers `useButtons` and nothing else, so the student doesn't know which step they're on; stickers in name/phone say `useButtons`; old buttons act on the current draft (a `b:kind` press on last week's message changes today's booking).

---

## 5. Photos

When a photo (or an image sent as a file) arrives, in any state:

1. **Which booking?** Every booking of this student that is AWAITING_PAYMENT, or REJECTED within its grace period:
   - **none** → is there a CHECKING one? → `alreadyChecking(code)`. A CONFIRMED one? → `alreadyConfirmed(code)`. An EXPIRED one in the last 24 h? → the late-payment path (step 4). Otherwise `noBookingForPhoto`.
   - **one** → that one.
   - **two or more** → keep the `file_id` in the draft, state `which`, ask `whichBooking` with one button per booking (`[🎧 Listening · Mock 1 · K7Q2MX]`). The press attaches the photo to that booking. **Never pick silently.** Today `waitingForScreenshot` takes the newest (`:466-474`).
   - The draft's `code` is only used when it's a real booking code; today a pending login keeps `login:<token>` in `draft.code` (`:361`), and a photo sent then is looked up as a booking called "login:…".
2. **The file.** Read the bytes (done). PNG/JPEG/WebP → on. Anything else → `notAPhoto`. **Over 10 MB → `tooBig`** (today it throws; the student gets nothing). Telegram's own photos are JPEG and small, so this only happens with files.
3. **The hold.** For AWAITING_PAYMENT older than the hold, or a centre booking whose time has passed: don't move it (01 §C3, C4) — go to step 4.
4. **Late payment** (paid after the booking ended): store the screenshot on the booking, tell the student `lateAfterExpiry`, tell the owner "⌛ Payment after expiry: <name>, <test>, <code> — seat still free / seat taken" with a link. The owner decides in admin (05-admin-pages.md): re-open it into CHECKING if the seat is free, or offer another time. **A student who paid must never be told nothing.**
5. **Accepted** → `takeScreenshot` (01 §E3): CHECKING, audit, remove Cancel from the pay message, `gotScreenshot` + menu, admin 🔔.

---

## 6. My tests

One message. One line per booking (newest first, up to 10; older ones: "… and N more on the website"):

```
📋 My tests

• Toʻliq mock · Mock 1 — 29-dek (dushanba), 17:00
  ✅ Yozildingiz · K7Q2MX
• Reading · Mock 1
  📊 Natija tayyor · M4ZP8R
• Listening · Mock 1
  💳 Toʻlov kutilmoqda · C9TW3E
```

Status from `nextStep` (01 §E2) — all seven: 💳 waiting for payment, ⏳ checking, ❌ payment not found (with the reason on the next line), ✅ booked (with the time and address for the centre), 📝 in progress, 🔍 being marked, 📊 result ready.

Buttons, one row each, at most five, in this order of need:
- each booking waiting for payment → `[💳 Pay · C9TW3E]` (callback: shows the pay message here, not the website)
- each online booking ready to sit → `[▶️ Open the test · Reading]` (URL)
- each result ready → `[📊 See my result · Reading]` (URL `/results/<sitting>`)
- always last → `[🌐 All my tests on the website]` (URL `/profile`)

---

## 7. Messages the bot sends by itself

All through the outbox, all in the student's language, all with `testLabel`.

| Message | When | Text (key) | Buttons | Once rule |
|---|---|---|---|---|
| 📩 got it | screenshot uploaded **on the website** | `gotScreenshot` | — | per screenshot |
| ✅ online | owner confirms an online booking | `confirmedOnline(test)` | `[▶️ Open the test]` → `/login?next=/tests/<id>/start` (logs them in on a new phone, then lands on Start) | per booking |
| ✅ centre | owner confirms a centre booking | `confirmedCentre(test, when, address)` | — | per booking |
| ✅ cash at desk | Walk-in | `confirmedDesk(test)` (new — no time, "you're booked in at the desk, log in at the computer") | — | per booking |
| ❌ | owner rejects | `rejected(reason)` — reason **escaped** | — | per decision |
| ⌛ expired | job, AWAITING_PAYMENT past the hold; and REJECTED past its grace | `expired` | `[📝 Book again]` (callback, starts in the bot — today it opens the website) | per booking |
| ⏰ reminder | 18:00 the evening before, confirmed centre bookings | `reminder(time, address)` — **time only** | — | `reminderSentAt` (exists). A booking confirmed after 18:00 the evening before gets no reminder: its ✅ already has the time. |
| 🎁 one more try | owner gives a try | online: `retryGiven(test)`; centre: `retryGivenCentre(test)` | online: `[▶️ Open the test]` | per press (and the press itself must not double — 05) |
| 📊 result | every section marked | `resultReady(...)` with the scores in their language (§8) | `[📊 See my result]` → `/results/<sitting>` | `resultSentAt` (exists) |
| 🧑‍🏫 teacher | owner adds a teacher | `teacherMade(site)` | `[🧑‍🏫 Open my work]` → `/login?next=/teach` | per role change |

**To the owner (ADMIN_CHAT_ID), English, escaped:**
- 🔔 "New payment to check: <name>, <test>, <price> so'm · <code>" + [Open bookings]. Today the code is missing, and the name is unescaped.
- ⌛ "Payment after expiry: …" (§5.4).
- ✉️ a student's help message.
- ⚠️ "Can't reach <name> on Telegram (blocked the bot). Phone <phone>. Unsent: <message kind>." — once per student per message kind.
- the existing "CeferMock bot: …" errors, rate-limited (exists).

**Owner decision — replying to help messages.** `sentToUs` says "We'll reply here if needed", but there is no way for the owner to answer through the bot: the forwarded text sits in his chat, and the student can only be reached through the bot. **Recommend:** the owner replies to the forwarded message in Telegram (swipe → Reply) and the bot relays the reply to the student (match the student by an id kept on the forwarded message). Otherwise change the text to "We'll call you if needed."

---

## 8. Final wording — new and changed keys for `src/bot/messages.ts`

Existing keys not listed stay as they are, except where noted.

```ts
// ---- en ----
paymentsSoon: "💳 Payments open soon. Tap ❓ Help → ✉️ Write to us, and we'll book you in.",
chooseAbove: "👇 Please choose with the buttons below.",
payWaiting: (code: string) =>
  `📸 We're waiting for your payment screenshot. Send it here as a photo: 📎 → Photo.\nBooking code: <code>${code}</code>`,
noBookingForPhoto: "📸 There's no booking waiting for payment, so we can't use this picture. To book, tap 📝 Book a test.",
whichBooking: "📸 Which booking is this payment for?",
alreadyChecking: (code: string) => `📩 We already have your screenshot for <code>${code}</code> and we're checking it. We'll write to you here.`,
alreadyConfirmed: (code: string) => `✅ Booking <code>${code}</code> is already confirmed. There's nothing more to send.`,
bookingClosed: (code: string) => `This booking (<code>${code}</code>) is closed. To book again, tap 📝 Book a test.`,
lateAfterExpiry: "⌛ This booking had ended before your screenshot arrived. We've passed it to the centre and will write to you here.",
tooBig: "📸 That file is too big. Send the screenshot as a photo (📎 → Photo), not as a file.",
writeText: "✉️ Please write your question as text, in one message.",
oldButton: "This message is out of date. Please use the latest one.", // callback toast, keep under 200 characters
cantCancel: "This booking can't be cancelled any more.",
slotFull: "😕 That time has just filled up. Please pick another.",
phoneSaved: "📱 Number saved.",
openBookingExists: (test: string, code: string) =>
  `💳 You have a booking waiting for payment:\n<b>${test}</b> · <code>${code}</code>\n\nPay it and send the screenshot here, or cancel it.`,
showPayment: "💳 Show payment",
cancelIt: "✖️ Cancel it",
bookAnother: "📝 Book another test",
bookAgain: "📝 Book again",
openWebsite: "🌐 Open the website",
allOnWebsite: "🌐 All my tests on the website",
payButton: (code: string) => `💳 Pay · ${code}`,
openTestFor: (test: string) => `▶️ Open the test · ${test}`,
seeResultFor: (test: string) => `📊 See my result · ${test}`,
loginDoneWebsite: "✅ You're logged in. Go back to the website — it continues by itself.",
loginDoneCentre: "✅ You're logged in. Look at the centre computer — it continues by itself.",
confirmedDesk: (test: string) => `✅ <b>You're booked in at the desk.</b>\n📝 ${test}\n\nLog in at the centre computer with the QR code.`,
retryGivenCentre: (test: string) => `🎁 Good news: you have one more try at <b>${test}</b>. Come to our centre and log in at the computer as before.`,
reminder: (s: { time: string; address: string }) =>
  `⏰ <b>Reminder:</b> your test is tomorrow at <b>${s.time}</b>.\n📍 ${s.address}\nCome 10 minutes early and bring your ID.`, // unchanged text; s.time is now "17:00" only
resultReady: (s: { test: string; date: string; lines: string[]; average: string | null; notes: string[] }) =>
  `📊 <b>Your result is ready!</b>\n${s.test} · ${s.date}\n\n${s.lines.join("\n")}` +
  (s.average ? `\n\n${s.average}` : "") +
  (s.notes.length ? `\n\n${s.notes.map((n) => `ℹ️ ${n}`).join("\n")}` : ""),
// lines, average and notes are built by the SAME function the result page uses, in the student's language:
//   "Listening: 58 / 75", "Writing: 20 raw" (from dict resultPage.raw), "Average: 54.7 → B2",
//   notes: the short form of resultPage.approximate and of the Writing-not-in-average line (04).
// Owner decisions that change texts:
//   gotScreenshot and the site's sentBody: drop "Usually under an hour during working hours" (01 §D1).
//   pay: last line becomes "❗ By sending the screenshot you agree: payments are not refunded." (01 §D7)
//   sentToUs: depends on the reply decision in §7.

// ---- uz ----
paymentsSoon: "💳 Toʻlovlar tez orada ochiladi. ❓ Yordam → ✉️ Bizga yozish tugmasini bosing, sizni yozib qoʻyamiz.",
chooseAbove: "👇 Iltimos, quyidagi tugmalardan birini tanlang.",
payWaiting: (code) =>
  `📸 Toʻlov skrinshotingizni kutyapmiz. Uni shu yerga rasm qilib yuboring: 📎 → Rasm.\nBuyurtma kodi: <code>${code}</code>`,
noBookingForPhoto: "📸 Toʻlov kutayotgan buyurtma yoʻq, shuning uchun bu rasmni qabul qila olmaymiz. Yozilish uchun 📝 Testga yozilish tugmasini bosing.",
whichBooking: "📸 Bu toʻlov qaysi buyurtma uchun?",
alreadyChecking: (code) => `📩 <code>${code}</code> buyurtmangiz skrinshoti bizda bor, uni tekshiryapmiz. Shu yerga yozamiz.`,
alreadyConfirmed: (code) => `✅ <code>${code}</code> buyurtmangiz allaqachon tasdiqlangan. Boshqa hech narsa yuborish shart emas.`,
bookingClosed: (code) => `Bu buyurtma (<code>${code}</code>) yopilgan. Qaytadan yozilish uchun 📝 Testga yozilish tugmasini bosing.`,
lateAfterExpiry: "⌛ Skrinshotingiz kelguncha bu buyurtmaning muddati tugagan edi. Uni markazga yubordik, shu yerga yozamiz.",
tooBig: "📸 Bu fayl juda katta. Skrinshotni fayl emas, rasm qilib yuboring (📎 → Rasm).",
writeText: "✉️ Iltimos, savolingizni matn bilan, bitta xabarda yozing.",
oldButton: "Bu xabar eskirgan. Iltimos, eng oxirgisidan foydalaning.",
cantCancel: "Bu buyurtmani endi bekor qilib boʻlmaydi.",
slotFull: "😕 Bu vaqtda joy hozirgina tugadi. Iltimos, boshqasini tanlang.",
phoneSaved: "📱 Raqam saqlandi.",
openBookingExists: (test, code) =>
  `💳 Toʻlov kutayotgan buyurtmangiz bor:\n<b>${test}</b> · <code>${code}</code>\n\nToʻlab, skrinshotni shu yerga yuboring yoki uni bekor qiling.`,
showPayment: "💳 Toʻlov maʼlumotlari",
cancelIt: "✖️ Bekor qilish",
bookAnother: "📝 Boshqa testga yozilish",
bookAgain: "📝 Qaytadan yozilish",
openWebsite: "🌐 Saytni ochish",
allOnWebsite: "🌐 Barcha testlarim saytda",
payButton: (code) => `💳 Toʻlash · ${code}`,
openTestFor: (test) => `▶️ Testni ochish · ${test}`,
seeResultFor: (test) => `📊 Natijamni koʻrish · ${test}`,
loginDoneWebsite: "✅ Kirdingiz. Saytga qayting — u oʻzi davom etadi.",
loginDoneCentre: "✅ Kirdingiz. Markazdagi kompyuterga qarang — u oʻzi davom etadi.",
confirmedDesk: (test) => `✅ <b>Siz kassada roʻyxatga olindingiz.</b>\n📝 ${test}\n\nMarkazdagi kompyuterga QR kod orqali kiring.`,
retryGivenCentre: (test) => `🎁 Xushxabar: <b>${test}</b> uchun sizga yana bir imkoniyat berildi. Markazimizga keling va avvalgidek kompyuterda kiring.`,
resultReady: (s) =>
  `📊 <b>Natijangiz tayyor!</b>\n${s.test} · ${s.date}\n\n${s.lines.join("\n")}` +
  (s.average ? `\n\n${s.average}` : "") +
  (s.notes.length ? `\n\n${s.notes.map((n) => `ℹ️ ${n}`).join("\n")}` : ""),
// also fix: teacherMade uz uses an ASCII ' in "CeferMock'da" — make it "CeferMockʼda".
```

---

## 9. Tests to add (no database needed unless marked)

- `markupFor` / keyboard rows: kinds one per row, days 3 per row, Back+Cancel last row; ≤ 100 buttons.
- Every `b:*` verb is refused outside its step; a press from a non-current message is refused (toast).
- Photo routing: none / one / two waiting / only CHECKING / only CONFIRMED / EXPIRED within 24 h / login pending in the draft.
- `tooBig`, PDF, HEIC → the right reply, never a throw (feed `takeScreenshot` fake bytes).
- `escapeHtml` applied to the reject reason and the admin alert (a name with `<b>` arrives as text).
- `reminder` gets `HH:MM` only.
- `resultReady` built from the same function as the result page; en and uz; full mock and single section; Writing raw.
- Non-private chat ignored.
- Language change keeps the draft and re-sends the step.
- (DB) double ✅ makes one booking and one pay message.
