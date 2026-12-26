# 03 — Edge cases: what must happen, and the test that proves it

Each case: **Now** (from the code, file:line), **Must**, **Test**. "(DB)" means the test needs a database: write it as a script under `scripts/` that runs against the dev database (like `npm run smoke`), or with a throwaway schema — the rest of `npm test` stays database-free.

Sections 1–6 and 8 come from the code read for 01 and 02. Section 7 (the exam) has its own reading list at its top.

---

## 1. One student, several bookings

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 1.1 | Two different sections waiting for payment | Both exist. A photo in the bot goes to the newest (`waitingForScreenshot`). | The bot asks which (02 §5). Profile and bot My tests list both, each with its own Pay. | Pure `pickBookingForPhoto(rows)` → `none / one / ask`. |
| 1.2 | A full mock and the same section separately | Separate bookings; the Reading test page ignores the full mock. | Same, documented: a full mock never shows as "booked" on a single-section page. | — |
| 1.3 | The same test booked again while an earlier one is **confirmed and not yet sat** | A second booking is made (reuse only covers open ones). The test page shows only the newest, so it says "waiting for payment" and **hides the Start button** of the paid one. | **Refuse:** "You already have this test booked. Sit it first." on both surfaces. Booking the same test again is allowed once the earlier one is used. | (DB) confirmed+unused → `createBooking` returns `already_booked`. |
| 1.4 | Same test, online then centre | An open online booking is reused and switched to centre. | Same. ✓ | exists in rules tests? add one. |
| 1.5 | Two bookings by one student **at the same centre time** | Allowed: the seat check excludes the student's own bookings (`store.ts:126`). | Refuse with "You already have a booking at this time." | (DB) |
| 1.6 | Profile "when" | Booking creation date for every row (`mine.ts:81`). | Seat time for centre bookings; booking date only for online. | unit on the row builder. |
| 1.7 | Two centre bookings today | Tickets for both, plus every other day's (`myTickets` has no date filter). | Only today's, ordered by seat time; other days "Booked for <date>" (owner decision 01 §D4). | (DB) |
| 1.8 | Several attempts of one test (extra try) | Profile and test page look at the latest sitting only. | Each sitting's result is listed; the test page shows the latest and "one more try" when allowed. | unit on `nextStep`. |

## 2. Two things at once

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 2.1 | Two students, last seat, same moment | Both can win: count and insert in one READ COMMITTED transaction (01 §C1). | One wins; the other gets `slot_full` → the site goes back to step 2 **with refreshed times** (today the list stays stale, `BookingFlow.tsx:141-144`), the bot shows `slotFull` and the day list. | (DB) 10 concurrent `createBooking` on a 1-seat time → exactly 1 ok. |
| 2.2 | Double tap ✅ in the bot | One booking (sequential processing + reuse), but the second tap answers "Please write your first name and surname". | Second tap: toast, nothing else (02 §1.2). | (DB) `handle()` the same callback twice. |
| 2.3 | Double click "Send for checking" / refresh and send again | Second call → raw `wrong_state`. | If the booking already has this student's screenshot and is CHECKING: answer ok ("we already have it"). | unit on the intake's state check. |
| 2.4 | Two admin tabs press Confirm | Moves once (status in the `where`); the second returns silently. | The second tab shows "Already confirmed (by you, 12:39)" and refreshes the row. | (DB) |
| 2.5 | Owner confirms cash while the student cancels | One wins (guarded move). The loser's screen says nothing. | The loser is told what happened (student: "This booking was confirmed at the desk"; owner: "The student cancelled it"). | (DB) |
| 2.6 | Expiry job vs a screenshot arriving | Guarded by status ✓, but the late screenshot can retake a released seat (01 §C4). | Time checked in the move; past the hold → late-payment path (02 §5.4). | unit: `canTakeScreenshot(booking, now)`. |
| 2.7 | Two taps on Start (online) | Two sittings possible: the count check in `start()` is READ COMMITTED too. | One sitting. Lock the booking row (`SELECT … FOR UPDATE`) or a unique `(bookingId, attempt)`. | (DB) concurrent `start()` → 1 sitting. |
| 2.8 | Double click "Give one more try" | `extraTries` +2 (`increment: 1` twice). | One click = one try. Set `extraTries = sittingsUsed` (exactly one unused attempt) instead of incrementing, and disable the button while it runs. | (DB) |
| 2.9 | The same section open in two tabs or two devices | See §7. | | |
| 2.10 | Two teachers open the same item to mark | See 06-teacher-pages.md. | | |

## 3. Time zones

Uzbekistan is UTC+5 with no summer time; `rules.ts` uses a fixed +5 and `dates.ts` uses `Asia/Tashkent`. Both are right. The risk is any code that uses the server's own clock instead.

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 3.1 | 00:00–05:00 Tashkent, when the UTC date is still yesterday | Slots, closed days, reminders: correct (Tashkent day keys). | Same everywhere else too: the admin Today page, "today's tickets", the result date. | unit: every day-key function at 23:30 UTC and 00:30 Tashkent. |
| 3.2 | The result message date | `toLocaleDateString("en-GB")` with no time zone (`admin/sittings.ts:209`) → the server's zone. On a UTC server, a sitting at 02:00 Tashkent shows the day before. CLAUDE.md forbids it. | `fullDate` from `dates.ts`, in the student's language. | unit. |
| 3.3 | Booking confirmed after 18:00 for tomorrow morning | No reminder (the 18:00 hour has passed). | Accepted: the ✅ already carries the time (02 §7). Stamp `reminderSentAt` at confirm time in that case so nothing fires later. | unit `reminderDue`. |
| 3.4 | A time exactly now | Not offered ✓ (`generateSlots`). | ✓ | exists. |
| 3.5 | Other date code outside `dates.ts` / `rules.ts` | Searched `src/` for `toLocale*`, `Intl.DateTimeFormat`, `getHours`, `setHours`, `toISOString().slice(0,10)`. Student-facing: only `admin/sittings.ts:209` (3.2). Admin-only: `SittingsView.tsx:37` and `MarkingView.tsx:39` format a day with `toLocaleDateString("en-GB")` (noon, so no day shift; English is allowed there). Number formatting with `toLocaleString("en-US")` in `dict.ts money()`, `SettingsView`, `ImportPaper`, `notify.ts` is fine. | Move the two admin day formats to `dates.ts` too, so there is one place. Add a test that fails on any new `toLocaleDateString` / `Intl.DateTimeFormat` outside `dates.ts`, like `no-english-in-exam.test.ts` does for strings. | grep test. |

## 4. Expiry and no-shows

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 4.1 | Unpaid 2 h | EXPIRED, ⌛, seat back ✓ (proven, journey 6). | ✓ — and the clock restarts when a booking is reused (01 §C2: `heldFrom`). | (DB) reuse a day-old REJECTED booking → not expired by the next job run. |
| 4.2 | Refused, never resent | Stays REJECTED forever; accepts a screenshot any time later. | EXPIRED after the 24 h grace, with ⌛. | unit `holdsSeat` + job. |
| 4.3 | Centre time passes while CHECKING | Owner can confirm a time that's gone; the student gets "See you at our centre, <yesterday>". | The booking row in admin shows "⚠️ The time has passed"; Confirm asks for a new time (01 §D5). | unit on the admin row builder. |
| 4.4 | Confirmed centre booking, the student never came | Stays CONFIRMED; its tickets appear on every later day. | After the day: admin shows it as "No-show"; tickets don't offer it (D4); the owner can Move it (D5). No refund wording changes. | (DB) |
| 4.5 | Online booking confirmed, never started | Valid forever. | Same (no rule given). Documented. | — |
| 4.6 | Login code | 2 minutes, single use ✓ (proven). | ✓ | exists. |

## 5. Messages lost to a network blip — the outbox

**Now:** results are retried every minute until they land (`resultSentAt`). Every other student message — ✅ ❌ ⌛ ⏰ 🎁 🧑‍🏫 and the website's 📩 — is sent once inside `quietly()` (`notify.ts:33-40`). If Telegram can't be reached at that second, the message is gone and nobody knows. The rehearsal lost one on 26 Dec at 12:42. A student who blocked the bot is retried every minute forever (results only).

**Must:**

- One table:
  ```
  Outbox  id, studentId, chatId, kind, payload Json, dedupeKey UNIQUE,
          status PENDING | SENT | FAILED | BLOCKED,
          attempts, lastError, nextTryAt, sentAt, createdAt
  ```
- The row is written **in the same transaction as the change it announces** (confirm → `confirm:<bookingId>`; reject → `reject:<bookingId>:<decidedAt>`; expiry → `expire:<bookingId>`; reminder → `remind:<bookingId>`; extra try → `retry:<bookingId>:<n>`; result → `result:<sittingId>`; website screenshot → `got:<bookingId>:<sentAt>`; teacher → `teacher:<studentId>:<roleUpdatedAt>`). The unique key means pressing twice can't send twice.
- The bot process sends PENDING rows every ~15 s. On failure: retry after 1 min, 5 min, 15 min, 1 h, 6 h, then FAILED.
- Telegram 403 "bot was blocked by the user" → BLOCKED at once, one admin alert with the phone number (02 §7), no more tries.
- Admin: Bookings, Users and Sittings show "⚠️ Not delivered" with **Resend** (which puts the row back to PENDING). The existing `TelegramSend` history can stay as the log of attempts.
- Replies inside a conversation (the step messages) aren't outbox rows — but `sendMessage` retries twice on a network error before giving up, so a blip doesn't leave a student mid-flow with nothing.

**Tests:** pure `nextTryAt(attempts, now)`; pure `classify(error)` → retry / blocked / failed; (DB) `confirm()` twice → one outbox row; (DB) a failed send stays PENDING with `nextTryAt` set.

## 6. Content and settings changing after someone paid

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 6.1 | A section booking's paper is archived or unpublished before it's sat | `stateOfTest` and `start()` look the test up in the **catalog**, which only lists published, unarchived papers → the test page says "none" (offers to book again!) and Start redirects to `/tests`. The student paid and can't sit. | The booking decides, not the catalog: the test page and Start find the booking and its `paperId` first; the catalog is only for selling. Archiving or unpublishing a paper with unsat paid bookings asks first: "3 students have paid for this and not sat it." | (DB) archive the paper of a confirmed booking → Start still works. |
| 6.2 | Full mock booked, the papers in use change before Start | They sit the new ones (decided when the sitting is made). | ✓ by design. Documented on the Papers page: "In use" changes what the next full mock sits. | — |
| 6.3 | Papers in use change in the middle of a full mock (centre) | Each ticket re-reads `paperInUse(skill)` (01 §C8), so Reading can be served from a different paper than the one stored on its section row — and the server grades against the stored one. | Every section is served from the `paperId` on its own section row. | (DB) |
| 6.4 | The four papers in use come from different mocks | The full mock is named after whichever loads first (`catalog.ts:83`). | The admin Today page warns: "The papers in use are from different mocks." (Not blocked.) | unit on the checklist. |
| 6.5 | Prices change while a booking is open | Bot shows the booking's price ✓; site shows today's price ✗ (01 A12). | `booking.price` everywhere. | unit. |
| 6.6 | A centre time is removed, or a closed day added, after bookings exist | Existing bookings keep their time (✓, stored on the booking) but are now at a time the centre doesn't offer. | Saving Settings warns: "2 bookings are at times you removed" with links. | unit on `validateSettings` + a warning list. |
| 6.7 | Seats per time lowered below what's booked | Nothing breaks (`Math.max(0, …)`). | ✓ Settings shows the overbooked times. | unit. |

## 7. The exam

Read for this section: `src/lib/auth/web-session.ts`, `src/lib/centre/{session,progress,local-progress,resume,papers}.ts`, `src/middleware.ts`, `src/app/api/admin/screenshot/[id]/route.ts`, `src/app/tests/[id]/sit/{actions,page}.ts(x)`, `src/app/centre/{actions,page}.ts(x)`, `src/components/online/OnlineRunner.tsx`, and the upload / microphone / error parts of `WritingAtHome.tsx`, `SpeakingCentre.tsx`, `AudioPart.tsx`, `CentreFlow.tsx`, `next.config.ts`. Not read line by line: the rest of `PaperRunner.tsx`, `shell.tsx`, `SpeakingCentre.tsx`, `CentreFlow.tsx`, `WritingOnPaper.tsx` (Part 4 covers them).

### 7.0 The one that breaks real exams: uploads over 1 MB

**Now:** every student upload is a **Server Action** — the website payment screenshot (`book/actions.ts sendScreenshot`), Writing photos at home (`uploadWriting`), Speaking recordings online and at the centre (`uploadRecording`). Next.js caps a Server Action body at **1 MB** unless `serverActions.bodySizeLimit` is set, and `next.config.ts` doesn't set it (checked in `node_modules/next` 16.4.6: the default is `1024 * 1024`). nginx allows 64 MB, so nginx isn't the limit — Next is.
- A phone **camera photo** of a Writing page is 2–5 MB → refused. The rehearsal passed because it used small test images.
- A **2-minute Speaking answer** (parts 7 and 8) is likely over 1 MB at the browser's default bitrate (no `audioBitsPerSecond` is set). The rehearsal passed because `DEV_TIME_SCALE=30` turned 120 s into 4 s.
- An **iPhone payment screenshot** (PNG) is often 1–3 MB → "Try again" forever on the website.

**Must:**
1. Raise the limit in `next.config.ts` (`serverActions.bodySizeLimit`, e.g. `"25mb"`; check whether 16.4 reads it at the top level or under `experimental`).
2. Shrink before sending: Writing pages and website screenshots are resized in the browser to about 2000 px on the long side, JPEG ~0.8 (≈ 300–600 KB) — better for teachers and for mobile data too. Speaking records at `audioBitsPerSecond: 32000` (plenty for speech; 2 min ≈ 500 KB).
3. Every refusal shows a translated reason (too big, wrong type), never "Try again" with no reason.

**Test:** (DB/smoke) upload a 4 MB JPEG as a Writing page and as a screenshot, and a 2-minute 128 kbps WebM as a Speaking part → all stored. Unit: the resize helper keeps the aspect ratio and returns ≤ 1 MB for a 12-megapixel input.

### 7.1–7.14

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 7.1 | **Centre: reload in the middle of a full mock jumps to another section** | A full mock's sitting is created with all four sections IN_PROGRESS (`startTicket`). `resumeFor` picks the IN_PROGRESS section ordered by `startedAt` **nulls first** (`resume.ts:39` — the comment says "nulls last"), so a reload during Listening resumes **a section that hasn't started**, with full time, while Listening's clock keeps running. | Resume only a section that has started (`startedAt` not null), newest first; with none under way, show the tickets. | unit on the choice (pure function over rows); (DB) reload mid-Listening → Listening. |
| 7.2 | Centre PC resumes an **online** attempt | `resumeFor` doesn't look at the booking's place. A student with an online full mock in progress who logs in at the centre is dropped into it. | Resume only sittings of centre bookings at the centre (and only online ones online — `onlineSections` already filters). | (DB) |
| 7.3 | **Centre grades against the wrong paper** | `finishCounted` at the centre grades with `paperInUse(section)` (`centre/actions.ts:114`), not the section's own `paperId`. Change "In use" mid-day and a student is marked against a paper they didn't sit. Online grades the stored paper ✓. | Grade and serve the section's `paperId`, always (with 01 §C8). | (DB) change In use between start and hand-in → graded on the original. |
| 7.4 | Answers after the time is up | The server never checks the clock on `saveProgress` or `finishCounted`; only the browser stops. A changed browser can keep answering. | Saves after `startedAt + limit + 60 s` are ignored; a hand-in after that is graded from the last save inside the time. | unit: a pure `withinTime(startedAt, limit, now)`; (DB). |
| 7.5 | Time runs out while offline | The browser keeps every answer (local copy ✓). At zero it calls `handInExpired`, which grades the **server's** copy — up to 30 s old, or older if the network was down for longer. Answers typed while offline are lost. | `handInExpired` also takes the browser's sheet, accepted if it arrives within N minutes of the deadline (owner decision, recommend 10), and the newer of the two is graded. Offline banner on screen: "You're offline — your answers are kept on this computer. Don't close this tab." | (DB) |
| 7.6 | Handing in with the network down | `HandingIn` shows the error and Try again after 10 s ✓ (`shell.tsx:347-395`). | ✓. Make sure the text is translated (it's in `runner`). | — |
| 7.7 | Browser closed, reopened after the time is up | `secondsLeft = 0, expired = true` → hands in on load ✓ (online `onlineSections`, centre `resumeFor`). | ✓, plus 7.5 for the answers. | exists for Reading. |
| 7.8 | Login cookie expiring mid-exam | Website: 30-day row, not a risk ✓. Centre: 4 h JWT, re-issued every 3 min while the page is open (`touchSession`) ✓; 15 min idle on the tickets screen logs out ✓. | ✓. Server-action errors when it does expire ("Nobody is signed in on this computer.") must show a translated "Call the desk" screen, not the raw text. | — |
| 7.9 | **Re-uploading after handing in** | `uploadRecording` (both) and `uploadWriting` (online) **don't check the section state**. A recording can be replaced after the teacher has marked it; `uploadWriting` on a DONE section sets it back to **MARKING**, which hides the result again. | Refuse uploads unless the section is IN_PROGRESS (Speaking) or IN_PROGRESS/AWAITING_UPLOAD (Writing). | (DB) |
| 7.10 | Writing photo types | `accept="image/*"` and `type.startsWith("image/")` only. iPhone Safari usually converts HEIC to JPEG with `image/*`, but a HEIC file from a Mac, a PDF renamed, or an image Chrome can't show reaches the teacher as-is. No size check in the browser. | Read the bytes on the server (`sniffImageType`, as screenshots do): JPEG/PNG/WebP only; HEIC converted to JPEG on the server (or refused with a clear message); resized (7.0). | unit + (DB). |
| 7.11 | Writing photos after the window | Taken, flagged Late ✓ (`uploadDeadline`). | ✓. | exists. |
| 7.12 | Microphone refused | "Microphone blocked" message (`t.runner.micBlocked`) ✓. | ✓, plus one line on how to allow it in the browser. | — |
| 7.13 | A Speaking upload fails | 3 tries with back-off, then "tell the desk" ✓ (`SpeakingCentre.tsx:212-241`). | ✓ — but `finishSpeaking`'s "Only N of 8 answers were saved. Call the desk." is English and thrown as an error (both actions). Translate. | — |
| 7.14 | Listening audio won't play | "audio won't play" message ✓ (`AudioPart.tsx:118`). | ✓, and it must not use up a play. Check in Part 4. | — |
| 7.15 | The same section in two tabs or devices | Saves with fewer answers are refused (`shouldReplace`) ✓; the first hand-in wins, a second returns silently. Two tabs with equal answer counts overwrite each other. | The second tab, on its next save or hand-in, is told "This part is open in another window" / "This part was already handed in" and stops. | (DB) |
| 7.16 | The next student on a centre PC | Logout clears the cookie; 15 min idle logs out ✓. The last student's in-progress answers can stay in the PC's `localStorage` (`cefermock:<sitting>:<skill>`) if they left mid-section. | Logout clears every `cefermock:` key. | — |
| 7.17 | The paper is archived or unpublished while someone is sitting it | Online: `/tests/[id]/sit` looks the test up in the catalog → 404 mid-exam. Centre: `resumeFor` → null. | The sitting decides (6.1): serve the stored paper even if it's no longer for sale. | (DB) |

## 8. Money and trust

| # | Case | Now | Must | Test |
|---|---|---|---|---|
| 8.1 | The same screenshot used for two bookings | Not checked. | Store a SHA-256 of each screenshot; a repeat (same student or another) is flagged on the booking in admin: "This picture was also sent for K7Q2MX." Not blocked. | (DB) |
| 8.2 | Who can open a payment screenshot | `api/admin/screenshot/[id]` answers only a SUPERADMIN session, 404 to everyone else, `no-store, private`, `nosniff` ✓. The middleware answers first, though: a visitor gets **401** and a teacher **403** (JSON), not the 404 the route promises. Nothing leaks either way. | ✓. Optional: let the route's 404 stand by not matching it in the middleware. | smoke: request it as visitor, student, teacher, owner. |
| 8.3 | Amount shown | See 6.5. | | |
| 8.4 | No refunds | Site: tick box. Bot: the line on the pay message. | Owner decision 01 §D7. Every place money or Start is involved says it (CLAUDE.md). | the existing smoke/text checks. |
| 8.5 | A student who paid after the booking ended | Refused with "code expired"; owner never told (02 §5.4). | Late-payment path: kept, student told, owner alerted, owner decides. | (DB) |
| 8.6 | Payment screenshot files | Kept forever; a replaced one is deleted on the site but not in the bot. | Deleted on replace on both. Retention for old ones: owner decision (recommend: keep 6 months, then delete, said in the FAQ). | unit on the intake. |
