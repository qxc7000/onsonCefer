# 01 — The website and the bot as one booking system

Read in full for this part, at commit `f48b44b` (26 Dec 2026):
`src/bot/conversation.ts`, `src/bot/messages.ts`, `src/bot/state.ts`, `scripts/bot.ts`,
`src/lib/booking/{rules,store,catalog,settings,settings-rules,jobs,screenshots,mine,sample}.ts`,
`src/lib/telegram/{api,notify,bot,link}.ts`, `src/app/book/{page,actions}.ts(x)`,
`src/components/booking/BookingFlow.tsx`, `src/lib/i18n/dict.ts` (common, kind, tests, book, status, start, refund — en and uz),
`src/lib/i18n/dates.ts`, `src/app/admin/(panel)/bookings/actions.ts`, `giveRetry` in `src/app/admin/(panel)/users/actions.ts`,
`myTickets` / `startTicket` in `src/app/centre/actions.ts`, `src/app/tests/[id]/start/actions.ts`, `resultMessage` in `src/lib/admin/sittings.ts`.

**The rule this file enforces:** a student who books on the site and one who books in the bot meet the same steps, the same rules, the same words and the same statuses. Anything below marked **DIFF** is a bug unless the owner decides otherwise.

---

## A. Step by step

| # | Step | Website (`/book`) | Bot | Verdict and fix |
|---|---|---|---|---|
| 1 | Who can start | Logged in only; otherwise `/login?next=/book?test=…`. **`code` is dropped** from `next`, so `/book?code=X` opened logged out comes back as a fresh booking. | Anyone who pressed Start; language asked first. | **DIFF (site bug).** Keep `code` in `next`. |
| 2 | Payments not set up (no card) | Page: "Payments open soon. Write to us in our Telegram bot and we'll book you in." (`book.paymentsSoon`) | Sends `noTimes`: "No free times in the next two weeks." (`conversation.ts:385`) — wrong message. | **DIFF.** Bot sends the same meaning as `paymentsSoon`. One key, both surfaces. |
| 3 | Pick the test | One list, every test: "Listening · Mock 1", minutes, price, the two notes. | Kind first ("🎧 Listening — 20 000 so'm"), then the paper if there is more than one. No minutes. | Same rules. Fine. Bot: Back on the place step goes to kind, skipping the paper choice (`stepPlace` → `b:back:kind`); make it go back to the paper when there was one. |
| 4 | Place | Centre (Recommended) / Online, same reasons. | Same reasons, same words. | Same. ✓ |
| 5 | Day | Chips, 14 days, only days with a free seat. **No centre times at all → an empty row and no message; Continue just stays grey.** | Buttons, same days. No times → `noTimes`. **All buttons in ONE row** (`api.ts:67-74` puts every button in `inline_keyboard[0]`), so 14 days + Back + Cancel are squeezed into one line and cut off. | **DIFF.** Site shows the no-times message. Bot lays buttons out in rows (see 02-bot.md §4). |
| 6 | Time | Grid with seats left; ≤2 seats in amber. | "10:00 · 6 seats" buttons — same one-row problem. | Same data (`openSlots`). Layout fix in the bot. |
| 7 | Full name | Prefilled from the profile/Telegram, typed. Two words. | "✅ Use: <name>" button, or typed. Two words. | Same rule (`isFullName`). ✓ |
| 8 | Phone | 9 digits after a fixed +998. | Share contact (only the sender's own) or typed. | Same rule (`normalisePhone`). ✓ After sharing, the bot's one-time "📱 Share my phone" keyboard can stay on screen until the next menu message — remove it explicitly on the summary step. |
| 9 | Summary | Side card: test, place/time, name; amount; "No refunds." | Summary message with every field and "❗ Payments are not refunded." | Same meaning. ✓ |
| 10 | Booking is made | At "Continue" on step 3. | At "✅ Correct, go to payment". | Same function (`createBooking`), same reuse of an open booking for the same test. ✓ But see C1–C4: the shared function has rule bugs that hit both. |
| 11 | No-refund agreement | Tick box required before sending (`noRefundAt` stamped). | No tick. Sending the screenshot is the agreement; the pay message says "❗ Payments are not refunded." | **DIFF, acceptable.** Owner decision D7: make the bot line say that sending the screenshot means agreeing. |
| 12 | Amount shown on the payment step | `test.price` — **today's catalog price**, not the booking's. | `booking.price` — the price saved on the booking. | **DIFF (site bug).** Both show `booking.price`. If the owner changes prices while a booking is open, the site shows the wrong amount. |
| 13 | Card | Big card block, Copy buttons for card and amount. | `<code>card</code>` (tap to copy), holder. The `copyCard` text exists and is never used. | Fine. Delete `copyCard` or use it. |
| 14 | Cash | "You can also pay in cash at our centre. The test opens once you've paid." | Not mentioned. | **DIFF.** Owner decision D2. |
| 15 | Sending the screenshot | File picker; PNG/JPG/WebP; **trusts the browser's type**; picker **accepts HEIC but the server refuses it**; a wrong type or >10 MB in the picker is **silently ignored**; server errors are shown **raw** ("not_an_image", "too_big", "wrong_state", "no_refund_required"). Old screenshot deleted on replace. | Photo or image-as-file; type read from the bytes; HEIC → "📸 Please send the screenshot as a photo"; **>10 MB throws** (owner gets "failed to handle a message", student gets nothing); old file **not** deleted on resend. | **DIFF.** One intake function for both (sniff bytes, clear translated message for every refusal, HEIC handled the same way, delete the replaced file). |
| 16 | "Send it in Telegram" | Link `https://t.me/<bot>?start=pay_<code>`, built by hand (`page.tsx:102`); empty bot name → `https://t.me/?start=pay_…`. `botLink()` in `link.ts` exists for exactly this and isn't used. | `/start pay_<code>` → pay message. **The message id isn't saved**, so Cancel can't be taken off it later. | Use `botLink`. Save the message id in `resumePayment` too. |
| 17 | Cancel before paying | **None.** | "✖️ Cancel booking" until the screenshot arrives. | **DIFF.** Owner decision D3. |
| 18 | After the screenshot | "⏳ We're checking your payment" screen. **It never changes**: no polling after this point, so a confirm or a reject is never shown here. The owner's question "why isn't it updated after I confirm" is this. | "📩 Got it! We're checking…" + admin 🔔. | Site: keep polling `status()` on this screen and the test page; show Confirmed / Rejected when it happens (04-student-pages.md). |
| 19 | Confirmed | Only visible by reloading the test page or profile. | ✅ message. Online: "Open the test" → `/tests/<id>` (a logged-out phone sees "Book this test" there). Centre: time + address. | Site updates by itself (18). Test page: a guest who has a paid booking must see "Log in to start", not "Book this test". |
| 20 | Rejected | `/book?code=` resumes the payment step **without the reason**. | ❌ with the reason; a new photo is accepted (fixed in `f48b44b`). | **DIFF.** The site shows the reason on the payment step and on the test page. |
| 21 | Unpaid for 2 hours | The payment step keeps saying "awaiting" (`status()` maps EXPIRED and CANCELLED to "awaiting"); an upload then fails with raw `wrong_state`. | ⌛ message with a "Book" button that opens **the website** `/book`. | **DIFF.** `status()` returns "expired"/"cancelled"; the site says so and offers Book again. The bot's button starts the booking in the bot. |
| 22 | Reminder | — | 18:00 the evening before, centre only. **Text bug:** the template says "tomorrow at <b>{time}</b>" but is given the full date, so it reads "your test is tomorrow at Monday 29 December, 17:00" / "ertaga soat 29-dekabr, dushanba, 17:00da". | Pass the time only (`timeOf`). |
| 23 | One more try | Test page offers it (fixed in `d7d33a4`). | 🎁 "It's open on the website" — **wrong for a centre booking**, and the centre PC ignores extra tries (`myTickets` treats a finished sitting as spent). | Centre must honour `extraTries`; the message says where to go based on the booking's place. |
| 24 | Result | `/results/[id]`, both languages, approximate note. | **The admin's English text** (`resultMessage` in `admin/sittings.ts`), with `toLocaleDateString("en-GB")` — which CLAUDE.md forbids — and **no button**. `resultReady` and `seeResult` exist in `messages.ts` in both languages and **nothing sends them**. | **DIFF, big.** An Uzbek student gets an English result. Send `resultReady` with "📊 See my result" → `/results/<sitting>`, in the student's language. |
| 25 | My tests | Profile: every booking, status, one next step; "when" is the **booking's creation date**, not the seat time. | List with status; "when" = seat time. Only 4 statuses ever shown — in progress / being marked / result ready exist in `messages.ts` and are never used, so a finished test still says "✅ Booked". Buttons go to the website. | **DIFF.** One "what's next for this booking" function used by the profile, the test page, bot My tests and the centre (see E). |

---

## B. Status words (what the student reads)

| Booking state | Site en | Site uz | Bot en | Bot uz | Same? |
|---|---|---|---|---|---|
| AWAITING_PAYMENT | Waiting for payment | Toʻlov kutilmoqda | 💳 Waiting for payment | 💳 Toʻlov kutilmoqda | ✓ |
| CHECKING | Checking payment | Toʻlov tekshirilmoqda | ⏳ Checking payment | ⏳ Toʻlov tekshirilmoqda | ✓ |
| REJECTED | Payment not found | Toʻlov topilmadi | ❌ Payment not found | ❌ Toʻlov topilmadi | ✓ |
| CONFIRMED, not sat | Booked | Yozildingiz | ✅ Booked | ✅ Yozildingiz | ✓ |
| Sitting in progress | In progress | Jarayonda | (shown as ✅ Booked) | (✅ Yozildingiz) | **DIFF** |
| Being marked | Being marked | Tekshirilmoqda | (✅ Booked) | (✅ Yozildingiz) | **DIFF** |
| Result ready | Result ready | Natija tayyor | (✅ Booked) | (✅ Yozildingiz) | **DIFF** |
| EXPIRED / CANCELLED | hidden | hidden | hidden | hidden | ✓ |

Note: uz "Tekshirilmoqda" means both "payment being checked" (bot) and "being marked" (site). Two different states, one word. Fix: "Baholanmoqda" for being marked. (Native-speaker check, owner list.)

---

## C. Rule bugs in the shared code (they hit the site AND the bot)

1. **Two people can take the last seat.** `createBooking` counts seats and inserts inside `prisma.$transaction`, but Postgres's default isolation is READ COMMITTED, so two transactions at once both see 5 of 6 taken and both insert. The comment says a transaction prevents this; it doesn't. Fix: lock per slot — `pg_advisory_xact_lock(hashtext('slot:' || <iso>))` at the top of the transaction, or `isolationLevel: Serializable` with a retry. Same flaw in `start()` for online tests (two taps → two sittings).
2. **A reused booking expires within five minutes.** Reuse (`store.ts:149-168`) resets the status to AWAITING_PAYMENT but keeps the old `createdAt`, and both the 2-hour hold (`holdsSeat`) and the expiry job (`expireStale`) count from `createdAt`. A student who comes back to a refused booking the next day gets a booking that has already run out. Fix: a `heldFrom` column set on create and on reuse; hold and expiry use it.
3. **A refused booking never ends.** REJECTED stops holding its seat after 24 h but stays REJECTED forever, and `acceptsScreenshot` still takes a photo for it — days later, after the seat time has passed. Fix: the job expires REJECTED after the grace period (with the ⌛ message), and a screenshot for a centre booking whose time has passed is refused with a clear message.
4. **A late screenshot takes back a seat that was given away.** Between the 2-hour mark and the next five-minute job run, the booking is still AWAITING_PAYMENT, so a screenshot moves it to CHECKING — which holds a seat again, even if somebody else took it in between. Fix: the student's move to CHECKING checks the hold in the same statement (or re-checks the seat under the slot lock).
5. **The rules still let a student cancel after the screenshot.** `MOVES.CHECKING.CANCELLED = ["student"]`, while the bot now hides Cancel once the photo is in. Fix: remove that move, so no surface can do it.
6. **Walk-in can never work.** `paidAtDesk` calls `createBooking` with `place: "CENTRE"` and `slotStart: null`, and `createBooking` refuses a centre booking without a time (`store.ts:105-106`). It returns silently, so the admin button does nothing. It also stores a made-up phone `+998000000000` when the student has none. Fix: a desk path that makes a centre booking for "now" without a seat time, marks it cash and confirmed, and asks for the phone instead of inventing one.
7. **Text that breaks Telegram.** The reject reason (`bookings/actions.ts:59` → `rejected(reason)`) and the student's full name in the admin alert (`notify.ts:104`) go into HTML messages unescaped. A "<" in either makes Telegram refuse the message; `quietly()` swallows the error, so the student never gets the ❌ and the owner never gets the 🔔. Fix: escape at every place user or owner text enters a message.
8. **The centre sits the wrong paper for a single section.** `startTicket` serves `paperInUse(skill)`, ignoring the paper on the booking; online `start()` uses the booked paper. A student who booked "Reading · Mock 2" sits Mock 1 at the centre. Fix: single sections sit `booking.paperId`; a full mock takes the papers in use when its sitting is created, and every later ticket serves the paper stored on its section row, never a fresh lookup.
9. **Centre tickets show every confirmed booking, on any day,** and ignore extra tries. See 03-edge-cases.md and owner decision D4.
10. **The same student can book two tests at the same centre time.** The seat check excludes the student's own bookings (`NOT: { studentId }`), so three bookings at 10:00 by one person count as zero against themselves. Fix: refuse a second booking at a time where the student already holds one, with a clear message.
11. **Seats ignore how long a test lasts.** A full mock at 10:00 runs past 11:00, but an 11:00 slot would still sell all six seats. Owner decision D6.

---

## D. Decisions for the owner (my recommendation first)

1. **"Usually under an hour during working hours"** is printed on the site and in the bot. It's a promise about hours nobody has given us. **Recommend:** drop the time: "We'll write to you here as soon as it's checked." Or give the real working hours and it goes in Settings.
2. **Cash.** The site says anyone can pay cash at the centre; the bot doesn't say it. **Recommend:** say it in both, and only for centre bookings.
3. **Cancel on the website.** **Recommend:** add "Cancel booking" on the payment step until the screenshot is sent — the same as the bot.
4. **Which centre bookings show on the PC.** **Recommend:** only today's. Others show "Booked for <date>" and can't be started; the desk can still sit a student today with Walk-in.
5. **Changing a confirmed centre time** (a student asks to move). There is no way today; CONFIRMED is final. **Recommend:** an owner-only "Move to another time" on the booking in admin, which takes a seat in the new time, with an audit line and a bot message. No refund wording changes.
6. **Seats and test length.** **Recommend:** count a seat as taken for the whole length of the test (a full mock blocks the times it overlaps), so the owner can set times at any spacing. Simpler alternative: keep counting per time and say in Settings that times must be at least the full mock's length apart.
7. **No refunds in the bot.** **Recommend:** the pay message ends "By sending the screenshot you agree: payments are not refunded." Same in uz.
8. **"Bring your ID"** is in the ✅, the reminder and the test page. Confirm it's a real rule, or it comes out.

---

## E. How it should be: five shared pieces

Everything a student sees about a booking comes from these. No surface builds its own.

1. **`testLabel(kind, mockName, lang)`** — "Listening · Mock 1" / "Toʻliq mock · Mock 1". Used by the site, every bot message (booking, ✅, ❌, ⌛, ⏰, 🎁, result), the admin alert and the centre tickets. Today there are five different namings: the booking step's "🎧 Listening · Mock 1", notifications' `paper.title` ("Mock 1 — Listening") or a bare "🧩 Full mock", the job's English "Full mock" (`jobs.ts:35`), and the tickets' `paper.title`.
2. **`nextStep(booking, sittings)`** — one answer to "what does this student do next with this booking": pay / wait / send a new screenshot (with the reason) / start (online) / come at <time> (centre) / continue / being marked / see result / one more try. Used by the test page, the profile, bot My tests and the centre tickets. Replaces `stateOf` in `mine.ts`, `stateOfTest`, the bot's 4-way status, and `myTickets`' own logic.
3. **`takeScreenshot(booking, bytes)`** — the one intake for site and bot: checks state and hold (C3, C4), sniffs the type, refuses HEIC/PDF/too big with a translated reason, stores, deletes the replaced file, moves to CHECKING, writes the audit line, queues the student and admin messages.
4. **`say(studentId, message, data)`** — the outbox (03-edge-cases.md §5). Every student message goes through it: stored, sent once, retried, visible in admin when it fails.
5. **`statusOf(code)` for pages** — returns every real state (including expired, cancelled and the reason), and is what every waiting page polls.
