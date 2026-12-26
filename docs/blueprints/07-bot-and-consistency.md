# 07 — The bot, and where the bot, the site and the admin disagree

Written 26 Dec 2026. Every finding below names the file and the line it comes from.
Nothing in the project was changed. Claude Code builds from this file.

## What was read for this part, in full

- `src/bot/messages.ts`, `src/bot/conversation.ts`, `src/bot/state.ts`, `scripts/bot.ts`
- `src/lib/telegram/api.ts`, `notify.ts`, `bot.ts`, `link.ts`, `api.test.ts`
- `src/lib/booking/store.ts`, `catalog.ts`, `rules.ts`, `jobs.ts`, `screenshots.ts`, `settings.ts`, `settings-rules.ts`, `mine.ts`
- `src/components/booking/BookingFlow.tsx`, `src/app/book/page.tsx`, `src/app/book/actions.ts`
- `src/lib/i18n/dict.ts`, `src/lib/i18n/dates.ts`, `src/lib/exam/mock-name.ts`
- `src/lib/admin/sittings.ts`, `src/lib/student/result.ts`, `src/lib/student/results.ts`, `src/app/profile/page.tsx`
- `src/app/admin/(panel)/bookings/actions.ts`, `users/actions.ts`, `teachers/actions.ts`
- `bot/welcome.png`, `bot/userpic.png`, `bot/description-picture.png` (looked at)
- `docs/PLAN.md` §3.1 `/book`, §3.6, §4; `git log` back to 23 Dec

**Not read this time:** the rest of `src/` (about 29 000 lines). The admin, teacher and student pages
were read in full for parts 4, 5 and 6, and those findings still stand. Where this part touches them it
points there instead of repeating them.

**Not seen:** the live server and the live bot. Section 0 comes from the git log and the docs, not from the box.

---

## 0. Why there are two bots, and why the live one is worse

| | Live (@cefermock_bot) | Test (@cefermock_test_bot) |
|---|---|---|
| Runs | the VPS, code from the last deploy | the Mac, today's code |
| Last deploy written down | `055ec84` "Job 1 is live", 23 Dec 16:46 | — |
| Code since then | — | 24 commits on `main`, pushed, **not deployed** |

Four of those 24 commits fix the bot itself. Before them:

- `f36a375` — **nobody could finish a booking.** The summary message asked for two keyboards; the menu
  won and "Check your booking" came with no button to press.
- `1db74c4` — **every payment screenshot was refused**, and the student was told nothing.
- `a72baee` — the pay message kept a Cancel button after the screenshot arrived.
- `f48b44b` — "Send a new screenshot here" after a rejection did nothing.

So on the live bot, a student can't book, and can't pay if they somehow get that far. The test bot has
these fixed and still has everything in sections 1 and 2.

**Decision for the owner (Z1):** deploy the current `main` now, or wait for the one deploy at the end of
the next job. **Recommendation:** until a deploy, send no student to the live bot. Point them at the website.
The next job fixes everything below and ends with one deploy; that is less risk than two.

The old live bot token was shown in a chat earlier. **Revoke it in @BotFather (`/revoke`) before the next
deploy**, and put the new one in the server's `.env` only.

---

## 1. What a student sees that is wrong

### B1 — Every set of buttons is squeezed into one row ⚠️ the main one

`src/lib/telegram/api.ts:67-74`:

```ts
inline_keyboard: [ buttons.map(...) ]   // one row, always
```

Every inline keyboard the bot sends is a single row. On a phone each button gets a slice of the width
and its text is cut with "…". This is the "times cut in half" the owner saw.

| Step | Buttons in that one row | What shows on a phone |
|---|---|---|
| Which test? | 5 kinds with prices + Cancel = 6 | "🧩 Toʻ…", "🎧 Li…" |
| Where? | Centre, Online, Back, Cancel = 4 | "🏫 Mar…", "🏠 Onl…" |
| Pick a day | up to 14 days + Back + Cancel = up to 16 | unreadable |
| Pick a time | 2 times + Back + Cancel = 4 | "10:00 · 3…" |
| Name | Use: name, Back, Cancel = 3 | "✅ Shu ism: Az…" |
| Summary | Correct, Change, Cancel = 3 | "✅ Toʻgʻri, t…" |
| My tests | 2 links | cut |

Telegram also caps an inline row at 8 buttons (this comes from library documentation, not from a test).
So a day list with 7 or more days may be refused outright, and the student gets no reply at all.

**Fix:**
- `Buttons` becomes rows: `Button[][]`.
- Add a helper `grid(buttons, perRow)`.
- Layouts are fixed per step in §3 below:
  - choices one per row
  - days three per row
  - times two per row
  - Back and Cancel together on the last row
- `api.test.ts` gets a test: no row holds more than 3 buttons, and no button's text is longer than
  24 characters in a 2-per-row row or 12 in a 3-per-row row.

### B2 — The welcome sends a lone "📝 Testga yozilish" message

`conversation.ts:347-356`. The welcome is a photo with a caption, then a second message whose whole text
is "📝 Testga yozilish". That second message only exists to carry the menu, because `sendPhoto`
(`api.ts:216`) can only attach inline buttons. To the student it looks like the bot pressed a button by itself.

**Fix:** `sendPhoto` takes the same `{ buttons, menu }` options as `sendMessage`, through `markupFor`.
The welcome photo carries the menu, and the second message goes.

### B3 — No picture on the bot itself

The bot's avatar and the picture in an empty chat can't be set through the API. `scripts/bot.ts:190`
says so, and PLAN §3.6 lists them as "Not showing". The files are ready in the repo:

- `bot/userpic.png`, 640×640: the blue CM tile
- `bot/description-picture.png`, 640×360: the "Sit the Multilevel before the real one" card

**Owner, once for each bot (live and test), in @BotFather:**
1. `/setuserpic` → pick the bot → send `userpic.png`.
2. `/mybots` → the bot → Edit Bot → Edit Description Picture → send `description-picture.png`.
3. Admin → Settings → tick "Bot pictures done". (The `botPicturesDone` checklist already exists.)

### B4 — The result arrives in English, with no button

`lib/telegram/bot.ts:78` sends `resultMessage()` from `lib/admin/sittings.ts:198-221`:

- It's English only, though most students are Uzbek. `BOT.resultReady` and `BOT.seeResult` exist in both
  languages and are never used.
- The date comes from `toLocaleDateString("en-GB")` in the server's clock, not Tashkent. That breaks the
  dates rule, and a sitting just after midnight gets the day before.
- There's no button. The result page `/results/[id]` exists, but nothing links to it.
- The test is called "Full mock" or "Listening only". Everywhere else it's "Full mock · Mock 1".
- PLAN §3.6 says this is "📊 Your result is ready + See my result, Proven". The code doesn't do that.

**Fix:**
- A `resultText(lang, …)` in `src/bot/messages.ts`, in both languages, with the date from `dates.ts`.
- A "📊 See my result" button to `/results/[sittingId]`.
- The admin panel shows the same text in the student's language: "what the student got".

### B5 — One test, four names

| Where | What it prints | Source |
|---|---|---|
| Bot summary, My tests | 🎧 Listening · Mock 1 | `nameOfTest`, `conversation.ts:104` |
| Bot "confirmed", "extra try" | **Mock 1 — Listening** (the admin's paper title) | `testName`, `notify.ts:26-29` |
| Bot "confirmed" for a full mock | 📝 **🧩 Full mock** (two emoji, no mock name) | the same |
| Admin chat | Mock 1 — Listening, or "🧩 Toʻliq mock" in Uzbek inside an English message | `notifyAdmin`, `notify.ts:100` |
| Result message | Full mock / Listening only | `resultMessage` |
| Website | Listening · Mock 1 | `BookingFlow.tsx:171` |

`mock-name.ts` says outright that the paper title belongs to the admin. Two places use it anyway.

**Fix:** one function, `testLabel(lang, kind, mockName)`. It returns "Listening · Mock 1" or
"Full mock · Mock 1", with no emoji (the emoji comes from the message line). The bot, `notify.ts`, the
result message, the site and the admin chat all call it, and the admin chat uses `lang = "en"`.
(This is A5 in `05-admin-pages.md`, now covering the bot too.)

### B6 — The reminder says "tomorrow at Friday 19 December, 14:00"

`notify.ts:82` passes `longWhen(...)` (the whole date) into `reminder({ time })`. `messages.ts:101`
then reads "your test is tomorrow at **Friday 19 December, 14:00**". In Uzbek it's "ertaga soat
**19-dekabr, juma, 14:00**da", which is broken grammar.

**Fix:** pass `timeOf(slotStart)`. The text becomes "your test is tomorrow, Friday 19 December, at
**14:00**", with the date and time as separate fields.

### B7 — "My tests" in the bot never moves past "Booked"

`conversation.ts:431-435`: every status other than waiting, checking and refused shows "✅ Booked",
including tests that were sat, are being marked, or have a result. The site (`mine.ts:27-47`) shows
In progress, Being marked and Result ready. The bot's dictionary has those words
(`messages.ts:114-116`) and nothing uses them.

Its two buttons are also wrong:
- "📋 My tests" opens the website `/profile`, even though the student just tapped My tests.
- The second button is labelled "💳 Waiting for payment" (a status, not an action) and opens the website
  `/book?code=`. The bot can do this itself: `resumePayment` exists (`conversation.ts:449`).

**Fix:**
- The bot uses `stateOf()` from `mine.ts`, moved to `lib/booking/` and shared.
- One line per booking: label, time, status.
- Up to 3 action buttons, one per row:
  - "💳 Pay for KCT7K2" → in-bot pay
  - "📊 Result: Full mock · Mock 1" → `/results/[id]`
  - "▶️ Start: Reading · Mock 1" → `/tests/[id]`
- Then one "🌐 Open on the website" row.

### B8 — The bot never says where the centre is before you pay

The site shows the address on the place step (`BookingFlow.tsx:284-289`). The bot shows it only after
confirmation: no address on "Where?", and none in the summary. Online, the bot also never says that
Writing is on paper with photos at the end (the site does, `dict.ts:101`), and it never shows how long
the test takes.

**Fix:**
- "Where?" text: the centre line gets "📍 {address}". The online line gets the Writing-on-paper sentence.
- The summary gets a 📍 line for the centre, and a ⏱ line using `minutes` from `catalog`.

### B9 — No copy button for the card

PLAN §3.6 says "copy button". `copyCard` exists (`messages.ts:78`) and is never sent.

**Fix:** a `copy_text` inline button, "📋 Copy card number", that copies the 16 digits. The pay message
then has two rows: Copy card number, then Cancel booking.

### B10 — "We'll reply here" can't happen

The help flow forwards one message to the admin chat (`conversation.ts:320-339`) and tells the student
"📨 Sent. We'll reply here if needed." Nothing can reply. If the owner types in the admin chat, the bot
reads it as a student message and answers "use the buttons". It also clashes with the owner's rule that
nobody at the centre writes to a student.

**Decision for the owner (Z2):**
- (a) **Recommended.** The owner presses Reply on the forwarded message in the admin chat, and the bot
  sends that text to the student as "✉️ CeferMock: …". The bot still does all the talking. The forwarded
  message carries the student's chat id in a hidden way (a short reference line), and only replies from
  `ADMIN_CHAT_ID` are relayed.
- (b) The text changes to "We'll call you on {phone} if needed" and nothing else is built.

### B11 — A student who has just paid can be told "use the buttons"

`conversation.ts:263-273`. A photo with no booking waiting for one falls through to "Please use the
buttons below 👇". That covers a booking that expired at 2 h, one that was cancelled, and a booking made
in another Telegram account. The student has just sent money.

**Fix:** a new message, `photoNoBooking`: "We couldn't match this photo to a booking. If you already paid,
tap ✉️ Write to us and send the booking code." It comes with the Write-to-us button. The admin chat is
told too, without the picture.

### B12 — A big file gets silence

A screenshot sent as a file can be up to 20 MB. `takeScreenshot` (`conversation.ts:476-497`) never checks
the size, so `saveScreenshot` throws "That image is too big." The student gets nothing, and the owner gets
"failed to handle a message".

**Fix:** check `MAX_BYTES` first, and answer with a new `tooBig` message in both languages.

### B13 — A name with `<` or `&` silences the admin chat

Both messages are HTML:
- `notifyAdmin` puts `booking.fullName` in raw (`notify.ts:104`).
- The help forward puts `student.firstName` in raw (`conversation.ts:323`).

A name like "Ali <3" makes Telegram refuse the message. The owner is never told about that payment, and
the student is still told "Sent".

**Fix:** `escapeHtml` on every value from a person. A test sends a name with `<`, `>` and `&` through every
`Out` and checks each one is valid HTML.

### B14 — "Back" from the name step goes too far

`stepName` always goes back to "Where?" (`conversation.ts:188`). For a centre booking that throws away the
day and time. **Fix:** back from the name step goes to the time list for the centre, and to "Where?" for online.

### B15 — Changing language mid-booking throws the booking away

`conversation.ts:541` clears the state and re-sends the whole welcome picture. **Fix:** keep the draft.
After a language change, re-show the current step in the new language, and send no picture.

### B16 — The wrong reason when payments are closed

`startBooking` (`conversation.ts:385-387`) answers "No free times in the next two weeks" when the real
reason is that no card is set. The site says "Payments open soon" (`dict.ts:137`).

Also, "two weeks" and "2 hours" are typed into the text (`messages.ts:50`, `:83`) while `BOOKING_DAYS`
and `HOLD_MS` exist in `rules.ts`.

**Fix:**
- Use a `paymentsSoon` message in the bot, the same words as the site.
- The texts take the numbers from `rules.ts`.

### B17 — The "expired" message sends you to the website

The button on `expired` opens `/book` on the website (`notify.ts:79`). **Fix:** make it a callback
button that starts booking in the bot, the same as 📝 in the menu.

### B18 — "You're now a teacher" on every save

`teachers/actions.ts:33-36` sends it each time the role is saved, edits included. **Fix:** send it only when
the person had no role before. A change sends "Your work changed: you now mark Writing" (new string,
both languages). A removal sends nothing.

### B19 — Admin chat details

- The amount prints as "80,000 so'm" (`toLocaleString`, `notify.ts:104`), where everywhere else prints "80 000".
- The test name is in the student's language (see B5).
- The link opens the bookings list, not that booking. With the new admin, it opens `/admin/bookings/{code}`.

---

## 2. Rules that disagree between the bot, the site and the admin

### R1 — The bot can cancel a booking; the site can't

The bot has "✖️ Cancel booking" on the pay message. The site has no cancel anywhere. `rules.ts:202` also
lets a student cancel a booking that is already CHECKING, though the bot hides the button by then.

**Decision for the owner (Z3).** **Recommended:** a student can cancel before sending the screenshot, on
the site and in the bot. After the screenshot, only the owner decides. Remove `CHECKING → CANCELLED` for
"student" from `MOVES`. Add "Cancel booking" to the site's payment step and to `/profile` for waiting bookings.

### R2 — A refused booking never ends

- `holdsSeat` frees a refused booking's seat after 24 h (`rules.ts:167-168`).
- But nothing ever moves the booking on. It stays REJECTED forever.
- The student can still send a screenshot, and the owner can still confirm it
  (`MOVES.REJECTED.CONFIRMED`). That can put more people on a time than there are seats, even for a time
  that has already passed.
- PLAN §4 says "send again within 24 h". Nothing enforces it.

**Fix:** the five-minute job moves REJECTED → EXPIRED at 24 h, or at the test time if that comes first, and
tells the student in a new `rejectedExpired` message. Confirming any booking whose time has passed is
refused with "This time has passed. Move the booking first." That ties in with Move in `05-admin-design.md`.

### R3 — An unpaid hold can outlast the test

A booking made at 13:30 for 14:00 holds its seat until 15:30. **Fix:** the hold ends at
`min(createdAt + HOLD_MS, slotStart)`, in `holdsSeat` and `expireStale`. Bookings for a time inside the next
two hours get a shorter hold, and the pay message says until when: "Pay by 13:55".

### R4 — The site's screenshot upload shows raw error codes

- `BookingFlow.tsx:160` does `setError(r.error)`, and `actions.ts` returns codes. So the student reads
  `not_an_image`, `too_big`, `wrong_state`, `no_such_booking` or `not_logged_in` on screen.
- The picker accepts HEIC (`BookingFlow.tsx:615, 620`), but the server stores only PNG, JPG and WebP
  (`screenshots.ts:24-28`). An iPhone photo is HEIC, so it always fails.
- The hint says "PNG or JPG", while WebP is accepted.

**Fix:**
- Map each code to a `t.book.err.*` string in both languages.
- The picker accepts exactly what the server stores.
- The hint says "A screenshot (PNG, JPG or WebP), up to 10 MB".
- A HEIC file is stopped in the browser with: "This is an iPhone photo (HEIC). Send a screenshot instead —
  screenshots are PNG."
- A test checks that no error code string ever reaches the UI.

### R5 — The bot's pay link is built by hand

`book/page.tsx:102` builds `https://t.me/${botName}?start=pay_` itself, so an unset name gives
`https://t.me/?start=pay_`. `botLink()` in `link.ts` exists for exactly this. **Fix:** use it, and hide
"Send it in Telegram" when it returns null.

### R6 — Cash

- The site says "You can also pay in cash at our centre" (`dict.ts:132`). The bot never says it.
- The admin walk-in is broken: K-finding in `05-admin-pages.md`. `paidAtDesk` books CENTRE with no time,
  `createBooking` answers "invalid", and nothing is made. It would also store `+998000000000` as the phone.

**Fix:** the new Walk-in dialog in `05-admin-design.md`. The bot's "Where?" text gets the same cash
sentence as the site.

### R7 — The level cut-offs exist twice

`overall()` (`sittings.ts:190`) types 65 / 51 / 38 itself, while `spec.ts:300` has `levelFor75`. That breaks
the "spec.ts only" rule. "Below B1" also shows in English on the Uzbek site.

**Fix:** `overall()` calls `levelFor75`. The student pages and the bot print the level through the dictionary:
"B1 dan past" / "Below B1" (native check).

### R8 — Dates on the server's clock

- `resultMessage` uses `toLocaleDateString` (see B4).
- `isoDate()` in `sittings.ts:49-52` uses `getFullYear` and `getDate`, which follow the server's time zone.
  The admin filters and the teachers' queue dates follow it too.
- `recentSittings` subtracts days with `setDate`.

**Fix:** use `dayKey()` from `dates.ts` everywhere. Grep `getFullYear\|getDate()\|toLocale` under `src/`,
and allow none except `money()`.

### R9 — The site's "My tests" prints the booking date as if it were the test time

`mine.ts:81`: `when` is `createdAt`. It shows "Full mock · 19-dek (juma), 14:30", which reads as the test
time. **Fix:** a centre booking shows its test time. An online booking shows "booked {date}". Both are
labelled. The bot's My tests already shows the test time, and they must match.

### R10 — The two languages say different things

The site's `book.noTimes`:
- en: "No free times **this week**. Try another day."
- uz: "**Bu kunga** boʻsh vaqt yoʻq. Boshqa kunni tanlang." That means "no free times **on this day**".

The bot's says "in the next two weeks". **Fix:** one meaning: "No free seats on this day. Pick another
day." And the bot's version for an empty list: "No free times in the next {BOOKING_DAYS} days."

### R11 — "Payment not found" is the wrong word

A refusal can be for a wrong amount, a blurry picture or the wrong card, but the status reads
"❌ Payment not found" / "Toʻlov topilmadi" on the site and in the bot. The message itself says
"We couldn't confirm your payment".

**Fix:** "❌ Payment not confirmed" / "❌ Toʻlov tasdiqlanmadi" on both, with the reason underneath.

---

## 2b. The centre times: from Settings to the bot and the site

Checked 26 Dec by reading the code:
- `SettingsView.tsx`, `settings/actions.ts`, `settings-rules.ts`
- `rules.ts` (`generateSlots`), `store.ts` (`openSlots`)
- `conversation.ts` (`stepDay` and `stepTime`), `BookingFlow.tsx`

The local database is on the Mac and this check couldn't reach it, so no live numbers were read.

**Does the bot show every time set in Settings?** Yes, with four rules applied, the same on the site:
- the next 14 days only
- no closed days
- no times that have already started
- no times with no seat left

What goes wrong is below, together with B1 (the one-row buttons).

| Id | What's wrong | Where | Fix |
|---|---|---|---|
| SC1 | The owner can't see what students are offered. | — | Settings gets "What students see" (`05-admin-design.md` §8), built on the same `openSlots()`. |
| SC2 | **A full time just vanishes.** `openSlots` drops every time with 0 seats. A day that fills up disappears from the day list, and the site's "Full" look is never seen. A student can't tell "full" from "not open". | `store.ts:80`; `BookingFlow.tsx:266, 273` | `openSlots` returns full times with `seatsLeft: 0`. The bot shows "14:00 · joy yoʻq"; pressing it answers "Bu vaqtda joy qolmadi" (a callback toast) and nothing else. The site shows the chip greyed with "Joy yoʻq". A day with no free seat at all is left out, in both. |
| SC3 | **Seats are counted per start time, not per room.** A full mock is 3 h, so times at 10:00 and 12:00 can each take 6 people, which is 12 in a 6-seat room from 12:00 to 13:00. | `openSlots`, `createBooking` | P1-6: a booking holds a seat from its start to start + the test's length (from `spec.ts`). A time is free only if every minute of the new booking has a seat. Settings warns about overlaps. |
| SC4 | **A time can be booked one minute before it starts.** `generateSlots` only drops times that have started. | `rules.ts:108` | Z4: booking closes `closeBeforeMinutes` before the time (a new Setting, default 60). `generateSlots` takes it, and `createBooking` checks it again. The admin Walk-in ignores it. |
| SC5 | Neither the bot nor the site says when the test ends. | `stepTime`; `BookingFlow` time chips | The time button reads "10:00–13:00 · 3 ta joy". The end is the start plus the length of **the test being booked** (Reading: 10:00–11:00), from `catalog().minutes`. |
| SC6 | In Settings, a time typed in the box but never added with ＋ is lost on save, with no word. | `SettingsView.tsx:154-163` | "+ time" opens a picker that adds on pick (`05-admin-design.md` §8). |
| SC7 | Closed days show as raw "2026-12-31". Past ones stay forever, and the date box allows a past day. | `SettingsView.tsx:175, 186` | "Thu 31 Dec" through `dates.ts`. Past days are dropped on save, and the picker starts at today. |
| SC8 | "next 14 days" is typed into the admin text, and "two weeks" into the bot text. | `SettingsView.tsx:119`; `messages.ts:50` | Both read `BOOKING_DAYS`. |

Also still open from part 5: Save is blocked until the card has 16 digits (S1), and removing a time can strand confirmed bookings without a word (S2). Both are fixed in `05-admin-design.md` §8.

## 2c. Cancelling, as it works today

| Id | What's wrong | Where | Fix |
|---|---|---|---|
| C1 | The admin Bookings page never loads Cancelled or Expired bookings, so the owner can't see that a booking was cancelled. | `bookings/page.tsx:27` | They load under the **All** tab, with "By the student · bot · Today 14:05" (`05-admin-design.md` §2.1, §4.2). |
| C2 | A cancel in the bot writes no audit line and stores no time. | `conversation.ts:633-639` | `move(…, "CANCELLED", "student", { cancelledAt })`, plus `record({ action: "booking.cancel", after: { by: "student", via } })`. Add `cancelledAt` to Booking. |
| C3 | The cancel message says nothing to someone who has paid already. | `messages.ts:82` | "✖️ Booking cancelled. If you already paid, tap ✉️ Write to us and send the code **KCT7K2**." |
| C4 | The site has no cancel at all (R1). | — | Z3: "Cancel booking" on the payment step and in My tests, before the screenshot only, behind a confirm. |

---

## 3. The bot, redesigned: every message and its buttons

The rules for every message:
- One idea per message.
- Buttons in rows as shown. **[ ]** marks one button.
- Choices go one per row.
- Back and Cancel are always the last row, together.
- Every name and every "when" comes from one shared function: `testLabel`, plus `shortWhen` / `longWhen`
  from `dates.ts`.
- The Uzbek wording below that is new (not already in `messages.ts`) goes through the owner's native check
  before it ships.
- Nothing typed in by a person goes in without `escapeHtml`.

### 3.1 First contact

**First contact:** the two-language picker, with two buttons on one row. **[🇺🇿 Oʻzbekcha] [🇬🇧 English]**

**After the pick:**
- The picker message is edited to "✅ Til: Oʻzbekcha".
- Then the welcome photo (`bot/welcome.png`) with its caption, **and the menu attached to the photo**. No
  second message (B2).

**The menu** stays under the box:
```
[📝 Testga yozilish] [📋 Mening testlarim]
[🌐 Sayt] [❓ Yordam] [🌍 Til]
```
🌐 Sayt answers with one inline button **[🌐 cefermock.chinozlik.uz]**, a url button, not a bare link in
the text.

### 3.2 Booking

**Which test?** Text: "📝 **Qaysi test?**" plus the note about the full mock and about Writing and Speaking.
```
[🧩 Toʻliq mock · 80 000 soʻm]
[🎧 Listening · 20 000 soʻm]
[📖 Reading · 20 000 soʻm]
[✍️ Writing · 50 000 soʻm]
[🎙 Speaking · 50 000 soʻm]
[✖️ Bekor qilish]
```
The prices come from Settings, and a kind that has nothing for sale isn't listed (as now).

**Which mock?** Shown only when there are two or more: one mock per row, then **[⬅️ Orqaga] [✖️ Bekor qilish]**.

**Where?** Text: the centre line with "📍 {address}" and the cash sentence; the online line with the
Writing-on-paper sentence and "you need headphones and a microphone".
```
[🏫 Markazimizda ⭐]
[🏠 Onlayn, uyda]
[⬅️ Orqaga] [✖️ Bekor qilish]
```

**Pick a day:** days that still have a seat, three per row, in Tashkent dates.
```
[Se 29 dek] [Ch 30 dek] [Sh 2 yan]
[Se 5 yan]  [Ch 6 yan]  [Pa 7 yan]
[⬅️ Orqaga] [✖️ Bekor qilish]
```

**Pick a time:** text "🕐 **Se 29 dek** — vaqtni tanlang", plus a line: "Toʻliq mock 3 soat davom etadi." Two times per row. A full time stays on the list (SC2), and the end time is shown (SC5).
```
[10:00–13:00 · 3 ta joy] [14:00–17:00 · joy yoʻq]
[⬅️ Orqaga] [✖️ Bekor qilish]
```

**Name:** text as now. **[✅ Shu ism: Aziz Karimov]**, then **[⬅️ Orqaga] [✖️ Bekor qilish]**. Back goes to
the time list for the centre (B14).

**Phone:** the contact keyboard, as now.

**Summary:**
```
🧾 Buyurtmangizni tekshiring

📝 Test: Toʻliq mock · Mock 1
⏱ Davomiyligi: 180 daqiqa
📍 Joy: Markazimizda — {address}
🕐 Vaqt: 29-dekabr, seshanba, 10:00
👤 Ism: Aziz Karimov
📱 Telefon: +998 90 123 45 67
💰 Narx: 80 000 soʻm

❗ Toʻlov qaytarilmaydi.
```
The ⏱ minutes come from `catalog`, which reads `spec.ts`. Buttons:
```
[✅ Toʻgʻri, toʻlovga oʻtish]
[✏️ Oʻzgartirish] [✖️ Bekor qilish]
```

### 3.3 Paying

The pay message is as now, with three changes:
- A "⏳ {time} gacha toʻlang" line (R3).
- The card number in `<code>`.
- The two buttons below.

```
[📋 Karta raqamini nusxalash]        ← copy_text
[✖️ Buyurtmani bekor qilish]
```
When the screenshot arrives, the message keeps its text and loses both buttons (as now), and
"📩 Qabul qilindi!" follows with the menu.

### 3.4 What can come back

| Message | When | Buttons |
|---|---|---|
| ✅ Confirmed, online | owner confirms | [▶️ Testni ochish] → `/tests/{id}` |
| ✅ Confirmed, centre | owner confirms | none. The text has the test, the time, 📍 the address, and come 10 min early |
| ❌ Payment not confirmed + reason (in the student's language, from the reason list in `05-admin-design.md`) | owner refuses | [📸 Yangi skrinshot yuborish] (just says "send it here") · [✖️ Buyurtmani bekor qilish] |
| ⌛ Ended, not paid | 2 h, or the test time | [📝 Qaytadan yozilish] (in-bot) |
| ⌛ Refused and not resent in 24 h | R2 | [📝 Qaytadan yozilish] |
| ⏰ Reminder, the evening before at 18:00 | job | none. "Tomorrow, {date}, at **{time}**. 📍 {address}" (B6) |
| 🔁 Moved | owner moves it | none. New time and address |
| ✖️ Cancelled by the centre | owner cancels | [📝 Boshqa vaqtga yozilish] |
| 🎁 One more try | owner gives it | [▶️ Testni ochish] |
| 📊 Result ready | every section marked | [📊 Natijamni koʻrish] → `/results/{id}` |
| 📊 Result corrected | owner re-marks | [📊 Natijamni koʻrish] |
| 🎙 Please record again | owner asks | [▶️ Testni ochish] |
| ❓ Photo with no booking | B11 | [✉️ Bizga yozish] |
| 📸 Too big | B12 | none |

"Moved", "Cancelled by the centre", "Result corrected" and "Please record again" are the new strings from
`05-admin-design.md` §10. They follow the same layout.

### 3.5 Result message (B4)

```
📊 Natijangiz tayyor!
Toʻliq mock · Mock 1 · 24-dekabr 2026

🎧 Listening   52 / 75
📖 Reading     49 / 75
✍️ Writing     12 / 16 (xom ball)
🎙 Speaking    61 / 75

Daraja: B2 (Listening, Reading va Speaking boʻyicha)
```
- Writing shows its raw mark and isn't in the level, the same as the result page, until there is an
  official conversion.
- The level line names what it counts.
- Button: **[📊 Natijamni koʻrish]**.
- The English version mirrors it.

### 3.5b The result card (a picture)

The result goes out as **a photo with the text above as its caption**, so it reads well on a phone and can be shared. Mockup: board "Bot · result card".

- **Size:** 1080 × 1350 PNG (portrait, the shape a phone shows full width).
- **On the card, in the student's language:**
  - The CeferMock tile and the line "Mock imtihon natijasi" / "Mock exam result".
  - The full name they booked with, then the test ("Toʻliq mock · Mock 1"), the date (`fullDate`) and the candidate number (#0015).
  - One row per section sat: the name, then "47 / 75", or "11 / 16 xom ball" for Writing.
  - Listening and Reading are marked "≈" with a footnote that they are approximate.
  - A level block: "B2", "oʻrtacha 53", and "Listening, Reading va Speaking boʻyicha", the same wording as the result page.
  - Footer: "Mock natija — rasmiy sertifikat emas · cefermock.chinozlik.uz".
- **Never on the card:** the phone number, the booking code, the paid amount.
- **Its look:** this must never pass for an official UZBMB certificate. The CeferMock name sits at the top, it says "Mock" twice, the footer line can't be removed, and there are no seals, crests, signatures or certificate borders.
- **Made by:** `src/lib/result-card.ts`, from the same `resultFor()` data as `/results/[id]`, so the numbers can't differ.
  - Rendered in the bot process with `ImageResponse` from `next/og`, which Next already ships, using Geist from `bot/fonts/` (OFL licence). If `next/og` won't run outside Next, use `satori` + `@resvg/resvg-js`.
  - No public URL: the bot uploads the bytes.
- **The same picture on the website:** `/results/[id]` gets **Save picture** (`GET /api/results/[id]/card`, the owner of the result only, `cache-control: private, no-store`).
- **If rendering fails,** the text message goes alone. A result is never held back for a picture, and the outbox notes "card not rendered: <reason>".

### 3.6 My tests (B7)

```
📋 Mening testlarim

• Toʻliq mock · Mock 1 — 29-dek, 10:00
  ✅ Yozildingiz · KCT7K2
• Reading · Mock 1 — onlayn
  💳 Toʻlov kutilmoqda · R7PQ2M
• Toʻliq mock · Mock 1 — 24-dek
  📊 Natija tayyor · H2LM9C
```
```
[💳 R7PQ2M uchun toʻlash]
[📊 Natija: Toʻliq mock · Mock 1]
[🌐 Saytda ochish]
```
- The status words come from the shared `stateOf()`, so the site and the bot say the same thing.
- There are at most 10 rows, then "and N more on the website".

### 3.7 Help

The text is as now. **[✉️ Bizga yozish]**. After they write: "📨 Yuborildi. Javob shu yerga keladi."

- The message goes into the student's thread on the admin **Messages** page (`05-admin-design.md` §6.4). The admin chat gets an alert with a Reply button to that thread.
- The owner's reply arrives as "✉️ CeferMock: …" with **[✉️ Javob yozish]**. Pressing it lets the student write once more, into the same thread.
- In writing mode, a photo is taken too, stored privately and shown in the thread. That is the way in for "I paid after the hold ended" (B11).

---

## 4. Decisions for the owner

Answered by the owner on 26 Dec:

| # | Question | Answer |
|---|---|---|
| Z1 | Deploy `main` now, or wait? | "Do whatever." So: wait. One deploy at the end of the next job. Until then students use the website. |
| Z2 | Can the owner reply to students? | **Yes, from the admin panel.** The Messages page, `05-admin-design.md` §6.4. |
| Z3 | Can a student cancel? | **Yes**, on the site and in the bot, before the screenshot only. |
| Z4 | Last moment to book a centre time | Recommended: 60 minutes before. It is a Setting, so the owner can change it. |

---

## 5. Tests the next job adds

1. **Keyboard:** no row with more than 3 buttons; text-length limits per row width (B1).
2. **The welcome** is one message: a photo with the menu (B2).
3. **Every `Out`** in every flow is valid HTML when a name holds `<`, `>` or `&` (B13).
4. **`testLabel`** gives the same string to the bot summary, the bot "confirmed" message, the admin chat,
   the site summary and the result message (B5).
5. **The reminder text** has the time once and the date once (B6).
6. **The result message** in uz and en has a Tashkent date and a button to `/results/{id}` (B4, R8).
7. **Bot My tests and site My tests** give the same status for: sat, marking, done, refused, waiting (B7).
8. **A photo with no booking** gets `photoNoBooking`, never "use the buttons" (B11). A 15 MB file gets `tooBig` (B12).
9. **A refused booking** expires at 24 h or at its time; a past-time booking can't be confirmed (R2). A hold
   never runs past `slotStart` (R3).
10. **No error code** reaches the site's screen; HEIC is stopped in the browser (R4).
11. **Level:** `overall()` uses `levelFor75`, and no level number appears outside `spec.ts` (R7).
12. **Grep test:** no `toLocaleDateString`, `getFullYear` or `getDate()` under `src/` (R8).
13. **Back from the name step** on a centre booking shows the time list (B14).
14. **A language change** keeps the draft (B15).
15. **Times:**
    - A full time shows as "joy yoʻq" in the bot and greyed on the site; a day with no free seat is left out of both (SC2).
    - A 10:00 full mock blocks a seat at a 12:00 time (SC3).
    - A time inside `closeBeforeMinutes` isn't offered and is refused by `createBooking` (SC4).
    - Time buttons show the end time for the test being booked (SC5).
16. **Cancel:**
    - A student cancel writes `booking.cancel` and `cancelledAt` (C2), and the admin sees it under All (C1).
    - The site offers Cancel only before the screenshot (C4).
17. **Result card:**
    - It renders for a full mock and for one section, in uz and en.
    - Its numbers equal `resultFor()`.
    - It has no phone or booking code.
    - When rendering fails, the text still goes.

## 6. PLAN.md fixes, in the same commit as the code

- §3.6 Result: say what is sent now, after the fix: both languages, a button, the Tashkent date.
- §3.6 Booking: the button layout in §3 above. The copy button is built.
- §3.6 Bot profile: "owner, in BotFather", with the steps from B3.
- §4 Life of a booking:
  - REJECTED → EXPIRED at 24 h or at the time.
  - The hold ends at the earlier of 2 h or the time.
  - Cancel is the student's before the screenshot only.
