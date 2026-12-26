# Job 2 progress

Full rehearsal on the Mac. Update after every part.
If a session is cleared, read this and carry on from the first **next** below.

---

## Part 0: setup — **done**

| Step | State |
|---|---|
| Local `.env` points at the test bot, never @cefermock_bot | **done** — `TELEGRAM_BOT_USERNAME=onsoncefer_test_bot` |
| `ADMIN_CHAT_ID` added (8858978653) | **done** |
| Test bot token pasted by the owner | **done** — verified as @cefermock_test_bot (id 9015269851), checked it is *not* the live bot before use |
| Owner logs in to local admin once | **done** |
| Dev settings through the admin (card, times, seats) | **done** — card 1111222233334444 / TEST CARD, 10:00+14:00+17:00 every day, 6 seats, prices untouched |
| Dev content (Mock 1 published + in use, 4 samples published) | **done** — needed a real bug fixed first, below |
| `DEV_TIME_SCALE` | **done** — `src/lib/exam/dev-time.ts`, 8 tests, production-proof |
| Dev server running | **done**. Bot: next, with Owner moment 2 |

Notes:
- The local token was already a placeholder (`000000…`), so the live bot was
  never at risk from this machine.
- `ADMIN_CHAT_ID` was missing from local `.env` entirely; added.
- The owner's test bot is **@cefermock_test_bot**, not the `onsoncefer_test_bot`
  the job file guessed; `TELEGRAM_BOT_USERNAME` corrected.
- Settings were driven headlessly, in a throwaway Chrome profile, so the
  owner's own windows were never touched.
- **My own bug, caught and fixed:** the first pass picked the seats field by
  nearby text, matched the address input instead and wrote `6` over
  "Tashkent, Chilonzor". Restored by selecting on the Field label.

## Part 1: docs — **done**

| Step | State |
|---|---|
| README rewritten (44 lines), old text → `docs/history/README-old.md` | done |
| CLAUDE.md kept true — `/results/[id]` marked as being built in part 2 | done |
| `ui-for-designer/` → `docs/history/ui-for-designer/`, zip deleted | done |
| tsconfig excludes removed | done — replaced with a single `docs` exclude |
| `JOB1-README.md`, `JOB1-PROGRESS.md` → `docs/jobs/` | done |

Notes:
- `ui-for-designer/` was **gitignored**, which is why `git mv` refused it. Moved
  with `mv` and the two ignore lines removed, so the history folder is tracked.
- Dropping the `ui-for-designer` tsconfig excludes broke typecheck: the moved
  `.tsx` files were then compiled and import components that no longer exist.
  Excluding `docs` instead is the right boundary — documentation is not source.
- `docs/status-report.md` still mentions the old zip. It is history, not
  instructions (CLAUDE.md says so), so it was left alone.

Checks after part 1: typecheck clean, lint 0 errors, 442 tests pass.

## Part 2: result page `/results/[id]` — **done**

| Piece | State |
|---|---|
| `src/lib/student/result.ts` — the data, reusing `overall` / `scoreOfSection` | done |
| `src/components/online/ResultPage.tsx` — landing-card look, `max-w-3xl` | done |
| `src/app/results/[id]/page.tsx` — the route | done |
| Both languages in `dict.ts` | done |
| Linked from profile rows, MyTests, test page, bot button | done |

Decisions:
- **404, not 403,** for a sitting that is not yours. A 403 would confirm the
  id exists.
- The data layer returns **no scores at all** while any section is unmarked,
  so a page that forgot to check the status still cannot leak a part result.
- Listening and Reading carry the approximate caveat; **Writing shows the raw
  mark and no invented band**, per `docs/marking.md`.
- `outOf: "/ 75"` was going to be a dictionary key, but the parity test
  rightly flagged it as identical in both languages. It is a numeral, not a
  word, and the landing card already prints it inline — so it is not in the
  dictionary.
- `resultHref` pointed at `/tests/[id]` and the test page's done state at
  `/profile`, both placeholders from when the page did not exist. Both now
  point at `/results/<sitting>`.

## Part 3: the eight journeys — **in progress**

| # | Journey | Result |
|---|---|---|
| 1 | Visitor → sample | **PASS** — after fixing bugs 1 and 3. Landing → sample list → Reading sample → sat it → scored "6 tadan 1 tasi toʻgʻri, Below B1" → Book a test → `/login?next=%2Fbook`. All Uzbek. |
| 2 | Online student, website | **PASS** — after bugs 4–8 and 10. Booked → paid → confirmed → sat all four → marked blind → result sent and correct, reload included. |
| 3 | Centre student, bot only | **in progress** — booked in the bot and confirmed; the reminder and the centre PC are left |
| 4 | Cash walk-in | — |
| 5 | Rejected payment | **in progress** — rejected with a reason; the second screenshot needed bug 14 fixing first |
| 6 | Mistakes | **PASS** — after bugs 9 and 10. Red warning at 3 of 35, extra try given and used, unpaid booking expired and the seat came back. |
| 7 | Teacher | **PASS** — role given (🧑‍🏫 sent), two parts reviewed, both on the Feedback page, role removed and `/teach` closed. |
| 8 | Owner's day | — |

## Part 4: backup restore — not started

## Part 5: checks — not started

## Part 6: deploy and report — not started

---

## Bugs found

**1. Free samples could never be published — `/sample` was a 404 everywhere.**
`validate.ts` already exempts a sample from the exam's part and question
counts (`if (!paper.sample && …)`), but **neither loader carried `freeSample`
through to `paper.sample`**, so every sample was judged as a full paper:
"1 parts — a Multilevel Reading paper has 5." The publish gate refused all
four, silently, and `sampleList()` needs `published`, so the page 404'd.
Fixed in `db/admin.ts` (the loader the publish gate validates) and
`db/papers.ts` (the one students read), so the same paper is the same shape
everywhere. 5 new tests in `validate.test.ts`, including that a short paper
*without* the flag is still refused.
`/sample` now returns 200 for the first time.

**3. The exam runner was not translated. FIXED.** Journey 1 is specified at phone
width in Uzbek. The page chrome, the sample wrapper and the finish card are
all Uzbek, but the **exam cover itself is English**: "0 minutes for all 1
parts. Move between parts freely…", "The screen goes fullscreen and the clock
starts…", "Start Reading", "Parts", "Questions", "Time", "Mock exam".

Hard-coded literals, not dictionary lookups:
- `PaperRunner.tsx:521` the blurb, `:528` `startLabel`, `:529` `note`
- `shell.tsx:222` `startLabel = "Start the clock"`, `:246` `sub="Mock exam"`,
  `:291` `cancelLabel = "Keep working"`

This breaks the hard rule in CLAUDE.md: every student-facing string lives in
`dict.ts` in both languages. The `exam:` block that already exists in
`dict.ts` belongs to the **landing page's** section list, not the runner, so
there is nowhere for these to go yet — the fix needs a new block plus the
wiring. **My first measurement of this was wrong** — I counted `t.` occurrences and
reported the components "already use a dictionary". Those were `part.`. The
runner used no dictionary at all, so the job was bigger than I said: about
fifty strings across the cover, question navigation, hand-in, score screen,
Speaking and Writing.

Fixed with a `runner` block in `dict.ts` in both languages. `LangProvider`
already wraps the app, so each component calls `useT()` — nothing had to be
threaded through. Two defaults in `shell.tsx` could not stay as parameter
defaults, because a parameter cannot call a hook; `startLabel`,
`cancelLabel`, `finishLabel` and `confirmLabel` are optional now and fall
back to the dictionary in the body.

Nothing student-facing is left hard-coded in the five exam components.

**Still English, on purpose:** the band caveat under the score
(`LR_SCORE_CAVEAT` in `spec.ts`) and the band line. They are a quotation of
UZBMB's own guidance and live in the spec, not the dictionary. Worth a
decision later, not changed unasked.

**Not a bug, worth knowing:** with `DEV_TIME_SCALE=30` the cover reads
"0 daqiqa", because the Reading sample's 600 s becomes 20 s and the cover
prints whole minutes. Correct on live, where the scale is 1.

**Worth a look, not changed:** on `/sample/[id]` the "Namuna tugadi" card
sits under the live exam the whole time it is being sat, so "the sample is
over" is on screen while the candidate is still working. It is the designed
layout — a persistent call to action — but it reads oddly.

**4. The exam screens were still half in English. FIXED.** Journey 2 is sat in
Uzbek. The cover and the navigation were translated in bug 3, but five more
screens a candidate looks at for the whole exam were not:

- `AudioPart` — the whole recording panel: "Recording", "Playing",
  "Finished", "Plays twice · 2 left", "Press play when you are ready. It
  plays straight through.", "As in the exam, it cannot be played again.",
  both of its error messages and both aria-labels.
- `SpeakerTest` — "Test headphones" and the two lines under it.
- `SpeakingCentre` — the microphone check ("Microphone check", "We can hear
  you", "Say your name out loud"), "Question 3 of 8", "Recording", "I've
  finished early", "Question 2 saved", "3 questions left", "Next question",
  "For"/"Against", every "Tell the desk" error.
- `WritingAtHome` — "Time's up. Upload photos of your pages.", the
  instructions under it, "Late", "Page 2", "Add a page", "Hand in 2 pages",
  and the line about using a phone.
- `shell.tsx` and `PaperRunner` — "Next part" (while `runner.nextPart`
  already existed and was used by nothing), "Try again" twice, the slow
  hand-in paragraph, "Write your answers in the gaps in the text.", the
  locked-audio reasons and the "Checking" clock label.

About 60 strings, now in the `runner` block of `dict.ts` in both languages.
Where adding the dictionary to a hook's dependencies would have re-made a
callback that drives the clock or the recorder, the dependency list is left
alone with the reason written above it — a language switch must never cost a
candidate a take.

**The test that stops it coming back a third time:**
`src/lib/i18n/no-english-in-exam.test.ts` reads the nine screens a candidate
sees and fails on an English sentence written into the markup, into a prop
that is shown or read out, or into an error. It is what found "Next part",
"Try again" and "Write your answers in the gaps in the text." after I thought
I was finished.

**5. Rehearsal screenshots were being committed.** The job file says they are
gitignored, because from journey 2 on they carry a real name, a phone number
and a payment screenshot. Journey 1's seven files were tracked instead.
`/docs/rehearsal` is now in `.gitignore` and the seven are untracked. They
were a logged-out visitor's screens, so nothing personal reached the history.

**6. A reload during Listening handed back ten extra minutes. FIXED, and it was live too.**
The server keeps one budget for Listening: the recordings plus the ten minutes
for copying answers across (`limitSeconds`). The runner took the server's
remaining as if it were the recordings alone, then started a *fresh* transfer
window when it ran out. Every reload bought ten more minutes, on live as much
as here. `openingClock()` in `src/lib/exam/clock.ts` takes the one budget
apart; 8 tests, including the case that used to overrun.

The same fix closed a rehearsal-only mismatch: the transfer window came from
`spec.ts` unscaled while the section clock was scaled, so the two clocks
disagreed whenever `DEV_TIME_SCALE` was set. The window is now handed down
from the server (`totalSeconds`), which is the only side allowed to read the
scale.

**7. The Writing photo window ignored DEV_TIME_SCALE. FIXED.** The deadline
that decides "late" was `startedAt + writing.seconds + 20 min` with both
numbers raw, while the section clock they follow is scaled — so a rehearsal
could never reach the late case, and the countdown on screen disagreed with
the server that judges it. `uploadWindowSeconds()` and `uploadDeadline()` now
live beside `limitSeconds` and are scaled the same way, and the browser is
handed the server's number instead of assuming twenty minutes. 4 tests.

A reload while the photos were due also reported **zero** seconds left, so the
screen said **Late** over a window the server would have accepted as on time
for another twenty minutes. `onlineSections` now counts the photo window for a
section in `AWAITING_UPLOAD`.

**8. The Writing-on-paper screen was entirely English. FIXED.** The cover
blurb, the clock note, "I've finished", both "Write on paper" reminders, the
task labels and the picture alt text. It was not in the guard test's list;
it is now, which is how the alt text was found.

**9. A try the owner gave back could not be reached. FIXED.** "Give one more
try" raised the booking's `extraTries` and the bot told the student, but
`stateOfTest` read only the latest sitting: finished meant finished. So the 🎁
message opened a test page that said "see my result", and `/tests/<id>/start`
redirected away. The server action that starts an attempt had always counted
against `attemptsAllowed`; the screen that offers Start now counts the same
way. 4 tests in `rules.test.ts`.

**10. A reload at home cost every answer since the last save. FIXED.** The
online runner kept only the server's copy, written every thirty seconds, and
passed `catchUp={null}`. A reload inside the first thirty seconds of a section
— or any reload between flushes — lost the lot. The centre has had a
localStorage mirror all along, written on every change, with `newest()`
choosing between the two on resume. That mirror now lives in
`src/lib/centre/local-progress.ts` and both runners use it, so there is one
copy of the rule rather than two.

Proved by the journey: before, a reload turned 4 answers into 0 and sent the
candidate back to part 1; after, the section, the part, the answers and the
running clock all survive.

**11. The bot's welcome arrived as raw HTML. FIXED.** `sendPhoto` never set
`parse_mode`, so the one message every student sees first read
`<b>Welcome to CeferMock, S!</b>`. `sendMessage` and `editMessageText` both
set it; only the photo caption was missed. Live had this too.

**12. Nobody could finish a booking in the bot. FIXED, and this one was
blocking a sale.** The summary step asked Telegram for two keyboards at once
— the step's inline buttons (*✅ Correct, go to payment*) and the standing
menu. Telegram allows exactly one `reply_markup` per message, and
`sendMessage` preferred the menu, so the buttons were dropped and the message
arrived with nothing to press. The flow ended there, on dev and on live.

The owner hit it twice on his own phone before we understood it was not him.
`markupFor()` now decides, and the order is written down with the reason: a
contact request first (it is the whole step), then inline buttons (the only
way forward), then the menu (sticky, so it returns with the next message that
has no buttons). 5 tests.

**Raised by the owner, not changed:** at the payment step the only button is
*Cancel booking*, with the real next move — send a photo — having no button
of its own. He asked whether Cancel should appear only after the screenshot
arrives. His call; nothing invented here.

**13. Every payment screenshot sent through the bot was refused. FIXED.**
Telegram's file server answers `application/octet-stream` for photos, and
`downloadFile` believed the header; `saveScreenshot` then refused the file as
"not an image we can store" and **threw**. The owner got "CeferMock bot: failed
to handle a message" and the student got silence. The type now comes from the
file's own first bytes, which is exact for the three kinds we store, and a file
that genuinely cannot be stored answers the student with `notAPhoto` — a
message that existed in both languages and was sent by nothing. 5 tests.

**14. "Send a new screenshot here" did nothing after a rejection. FIXED.**
The refusal message says to send another one. The bot only accepted a photo
while `state.draft.code` was set, and that state is cleared the moment the
first screenshot is taken — so the second photo landed on an empty
conversation and was answered "use the buttons". Journey 5 cannot work without
this. `acceptsScreenshot()` had been in `rules.ts`, tested, since the rules
were written, and nothing ever called it; a photo with no booking in hand now
asks the bookings.

**Asked for by the owner, after watching the step on his phone:** the payment
message now says to send the screenshot *into this chat, as a photo, with the
📎 button, not as a file*, in both languages; and the Cancel button is taken
off that message once the screenshot arrives, since undoing a booking the
owner is already checking is not the student's move any more.

**Worth a decision, not changed: booking messages are fire-and-forget.**
During the rehearsal the Mac briefly lost api.telegram.org (9 failed polls,
and `telegram notify: fetch failed` in the server log), and at least one of a
✅ or ❌ never arrived. `quietly()` logs and moves on, so the student simply
never hears. Results do not work this way — they are stamped `resultSentAt`
and retried by the bot's own loop until they land. Confirmations, rejections,
reminders and the expiry notice have no such stamp.

**2. Mine, while setting up:** the first settings pass picked the seats field
by nearby text, hit the address input instead and wrote `6` over
"Tashkent, Chilonzor". Found by reading the saved row back; restored by
selecting on the field label.

## Journey 2, step by step

| Step | Result |
|---|---|
| QR login on the phone (Owner moment 2) | **PASS** |
| `/book` → Full mock → online → details → screenshot + no-refund tick | **PASS** — booking `57JXSM` |
| Admin **Confirm** → ✅ with **Open the test** | **PASS** — sent, no error from Telegram |
| **Listening**: plays twice, no seeking, counter right | **PASS** — `ikki marta · 2 ta qoldi` → 1 → 0, third press refused, no seek bar, no native controls |
| Listening answered 35/35 and handed in | **PASS** |
| **Reading**: about half, amber warning | **PASS** — 20 of 35, amber icon (`bg-amber-50`), no-refund line, handed in |
| **Writing**: photo window, two photos inside, one after | **PASS** — 3 pages, `lateUpload = true` |
| **Speaking**: mic check, 8 answers recorded and uploaded | **PASS** — 8 recordings |
| Teacher marks Writing and Speaking, blind | **PASS** — candidate `#18` only; no name, username or phone anywhere in the marking area |
| Each recording plays back in marking | **PASS** — all 8 play |
| Result released → 📊 to the phone | **PASS** — bot loop sent it, `TelegramSend.ok = true` |
| Result page correct | **PASS** — L 29 · R 16 · W 20 raw · S 57, average 34, Below B1, both caveats, all Uzbek |
| Reload mid-section | **PASS** — after bug 10. Same section, same part, answers kept, clock kept running (63s → 52s across the reload) |

Notes from the run:

- **The owner's Telegram is 5995272629, not the 8858978653 in the job file.**
  The student side is fine — that is the account that scanned the QR. But
  `ADMIN_CHAT_ID=8858978653` fails with `chat not found`, so **"🔔 New payment
  to check" never arrives**. Live has the same setting. Owner moment 3.
- **The average leaves Writing out, and does not say so.** `overall()` averages
  only the sections with a conversion, so a full mock prints the average of
  three. The page explains that Writing has no official conversion, but the big
  number still reads as the whole result. Wording is the owner's call, so
  nothing was changed.
- The admin session from Part 0 was gone; logged in again with the
  `ADMIN_PASSWORD` already in `.env`, read by the script, never printed.
- **Booking step 3 blocks on a one-word name** with nothing said — the full
  name needs two words and "Continue" just stays grey.
- On dev the bot's buttons point at the live site, because `SITE_URL` is unset.
  That is right for a rehearsal: Telegram will not accept a localhost button.
- The teacher is the owner's own account, so the only "name" on the marking
  screen is the teacher's own, in the sidebar. Checked `main` separately: the
  candidate is `#18` and nothing else.
- Sat with `DEV_TIME_SCALE=30`: Listening 70s + 20s transfer, Reading 2 min,
  Writing 2 min + 40s photo window. The Listening recording is a real file and
  cannot be shortened, so it is played at 16× in the browser — the counter, the
  missing seek bar and the two-play limit are all still exercised honestly.
- The machine was restarted mid-job (the owner's mic). The dev server, the bot
  and the rehearsal browser came back; the QR login survived in the database,
  so Owner moment 2 did not have to be repeated.

## Journeys 6 and 7, step by step

| Step | Result |
|---|---|
| Hand in Reading with 3 of 35 | **PASS** — red icon and red ring, "Savollarga qaytish" the big button, "Baribir topshirish" the small red one |
| Admin **Give one more try** → 🎁 | **PASS** — `extraTries = 1`, `booking.retry` in the audit log, "The bot told the student" |
| It can be sat again | **PASS** — after bug 9 |
| Unpaid booking older than 2 hours expires | **PASS** — `EXPIRED`, `booking.expire` logged, ⌛ sent |
| The seat comes free | **PASS** — 14:00 back to 6 seats |
| Teacher role given → 🧑‍🏫 | **PASS** |
| Review two parts (Good, Needs changes + comment) | **PASS** — both on `/admin/papers/<id>/feedback` with teacher, verdict and time |
| Remove the role → `/teach` closed | **PASS** — `/teach`, `/teach/mark/writing` and `/teach/review` all redirect to the landing page |

Notes:

- **My own slip, worth writing down:** the first back-date of the unpaid
  booking used `now() - interval '3 hours'`, but the database stores UTC and
  the session clock is Tashkent, so it landed two hours in the *future* and the
  job quite rightly ignored it. `(now() at time zone 'utc') - interval '3 hours'`
  is the one to use on this machine.
- Marking for journey 2 was done by the owner's own account, so Writing and
  Speaking were taken off the seeded teacher. Both are back with Sardor
  Qodirov now, and the setup checklist is green again apart from the
  BotFather pictures, which only the owner can do.
- The second attempt (sitting #20) is deliberately left with Writing and
  Speaking waiting to be marked, so journey 8 has something real to count.

## Owner moments

| # | What | State |
|---|---|---|
| 1 | Test bot token + log in to local admin | **done** |
| 2 | QR login on the phone (journey 2) | **done** |
| 3 | Book in the bot on the phone (journey 3), plus the ADMIN_CHAT_ID question | **next** |
| 4 | QR login at `/centre` (journey 3) | not yet |
| 5 | One screenshot of the test bot chat | not yet |
