# 05 — Admin pages

Every `/admin` page: what it does now, what it must do, and the test that proves it.
Same method as `04-student-pages.md`. The admin look is English only (DESIGN §6),
so this part is about behaviour, honesty and the owner's real day, not translation —
except where admin text reaches a student.

## What I read for this part

**Read in full.** Each file below was read line by line:
- **Pages and actions:**
  - `src/app/admin/(panel)/`: `page.tsx`, `actions.ts`, `layout.tsx`, `bookings/{page,actions}`, `users/{page,[id]/page,actions}`, `settings/{page,actions}`, `teachers/{page,actions}`, `sittings/page`, `papers/{page,[id]/page,[id]/feedback/page,import/page,import/actions}`
  - `src/app/admin/`: `_actions.ts`, `layout.tsx`, `AdminTheme.tsx`, `login/page.tsx`, `papers/[id]/as-candidate/{page,PreviewClient}`
- **Components** (`src/components/admin/`): `BookingsView`, `SittingsView`, `UsersView`, `SettingsView`, `TelegramTeachersView`, `Library`, `NewPaper`, `ImportPaper`, `AttachFile`, `Editable`, `AdminShell`, `ui`, `types`, `editor/Editor`, `editor/Sections`, `editor/Question`
- **Lib:**
  - `src/lib/admin/`: `today.ts`, `sittings.ts`, `library.ts`, `users.ts`, `actions.ts` (all 844 lines)
  - `src/lib/booking/settings.ts`
  - `src/lib/teach/work.ts`
  - `src/lib/telegram/bot.ts` (lines 1–121)
- **Docs:** `docs/DESIGN.md`, and `docs/PLAN.md` §3.4–§8

**Read in part (grep or a section):**
- `settings-rules.ts`: DEFAULTS, validateSettings, missingSetup
- `catalog.ts`
- `centre/papers.ts`: setPaperInUse
- `prisma/schema.prisma`: BookingStatus, Sitting
- `scripts/bot.ts`: the results loop

**Screenshots viewed:**
- `rehearsal/2-online-student`: 06, 07, 28 (both), 29, 36
- `rehearsal/6-mistakes`: 01, 02, 03
- `rehearsal/7-teacher`: 04, 05, 06
- `rehearsal/8-owner-day/01`
- `audit/after`: admin-today, admin-papers and admin-editor, each at desktop and narrow width

**Not checked:**
- No phone-width screenshot of Bookings, Sittings, Users, Teachers or Settings exists, and I did not take one.
- I did not read `MarkingView.tsx`. It belongs to the teacher screens and is covered in part 6.
- I did not read `lib/exam/validate.ts`.
- I did not read the middleware again. Part 3, §8.2 covers it.

---

## A. Rules for every admin page

| # | Rule | Why (what's wrong now) |
|---|---|---|
| A1 | **Server actions return `{ ok, error }`. They never throw a message meant for the owner.** | In a production build, Next.js removes the message from any error a server action throws. The browser gets a generic "An error occurred in the Server Components render…" text instead. Every helpful message in the panel only appears in dev, which is why the rehearsal never showed this. Examples: "Someone is sitting this paper right now", "Seats must be between 1 and 50", "These pages have gone to the teacher already", "Upload at least one page first". On live, the owner would see gibberish. The same applies anywhere else a server action throws text meant for the user. |
| A2 | **A toast says what actually happened.** If nothing changed, the toast says why, and the row updates. | Today `confirm`, `reject`, `paidInCash` and `paidAtDesk` all `return` silently when the move or create fails. The screen then says "Confirmed. The student was told." anyway. With the walk-in bug (part 1 C6) this means "Booked and paid" every time, while nothing was made. |
| A3 | **Pages where someone is waiting refresh themselves.** Today, Bookings and Sittings poll every 20 s while the tab is visible, as do the sidebar counts. | A new screenshot appears only after a manual reload. The student is waiting on the other end (the layout's own comment says so). |
| A4 | **One name for a student everywhere:** the name they gave when booking, with the Telegram name as the second line. Use one `studentName()` helper. | Bookings shows "Kamolxo'ja Rehearsal" (booking `fullName`). Sittings shows "Kamolxo'ja" (Telegram first and last name, see shot 36). Sittings then asks the owner to "check the name on the paper matches", using the wrong one of the two. |
| A5 | **One test label:** `testLabel(kind, mockName)` (part 1 §E). For example "Full mock · Mock 1" or "Reading · Mock 1". | Bookings shows "Mock 1" for a full mock (shot 06), Users shows "Full mock", and Sittings says "Full mock" or "Reading only". A full-mock booking stores no paper, so its label is built from *today's* catalog. Once Mock 2 is in use, old Mock 1 bookings will read "Mock 2" (the same root as part 1 C8). |
| A6 | **One result arithmetic:** `overall()` from `lib/admin/sittings.ts`. | `users/page.tsx` has its own copy of the average, which the comment in `sittings.ts` warns against. |
| A7 | **Dates only through `dates.ts`, in Tashkent time, in admin too** (DESIGN §7). | `SittingsView` uses the browser's local date and `toLocaleDateString`. `sittings.ts isoDate()` uses the server's local date: on a UTC server, a sitting at 01:00 Tashkent lands on the day before. `resultMessage()` uses `toLocaleDateString`. |
| A8 | **Every change an owner makes to money, results or exam content writes an audit line.** | No audit line is written by `setPublished`, `setFreeSample`, `setForReview`, `updatePart`, `patchQuestion`, `deleteQuestion` and the other editor actions. An answer key can be changed with no trace of who changed it or when. |
| A9 | **Touch works.** Nothing important hides behind hover or drag. | Removing a Writing page and removing a paragraph show their buttons only on hover. Page order is drag-only, and HTML5 drag doesn't work on a phone. |
| A10 | **Text the owner picks that goes to a student is in the student's language.** | The reject reasons ("The amount doesn't match"…) are English chips, sent inside the Uzbek bot message. |

---

## B. Page by page

### B1. `/admin` Today

Shots: `8-owner-day/01`, `audit/after/admin-today-*`.

| # | Now | Must | Test |
|---|---|---|---|
| T1 | "Payments to check" shows `createdAt` as a bare time (`today.ts:164`). A 3-day-old payment reads "14:46", as if it came today. | Show when the screenshot came (`sentAt`) and how long ago: "12 min ago", or "Thu 24 Dec, 14:46" when it wasn't today. Oldest first, with the oldest highlighted amber after 30 min. | A CHECKING booking with `sentAt` two days ago shows its date, not just a time. |
| T2 | The owner's own job, Writing photos to upload, is missing. The sidebar has it ("Sittings 3"), but Today doesn't. | Add a "Writing photos to upload" card: centre sittings with Writing in `AWAITING_UPLOAD`, each with candidate number, name, time and an "Upload" link to that sitting. | A centre sitting with Writing awaiting upload appears on Today and links to it. |
| T3 | "At the centre today" lists only CONFIRMED bookings, with no state. | List CONFIRMED and CHECKING bookings for today, each with a state: *Paid, not arrived* · *Payment not checked* (amber) · *Sitting now* · *Finished*. Past times with no sitting show *Didn't come* (see D7). | A CHECKING booking for today shows "Payment not checked". A booking with a sitting shows "Sitting now". |
| T4 | The setup checklist demands "A teacher for every section", which means all four. Listening and Reading are marked by the answer key and have no queue (`teach/work.ts`). So the item can only be ticked by giving someone a role that does nothing. | Change it to "A teacher for Writing and Speaking" (see D4). | With W and S assigned and nobody on L/R, the item is ticked. |
| T5 | No warnings for states that break the day. | Add a warning strip (red only for what can't be undone, amber otherwise). From parts 1–3, it covers: <ul><li>the papers in use come from different mocks</li><li>a section has no paper in use</li><li>a centre time with confirmed bookings was removed in Settings</li><li>a closed day has confirmed bookings</li><li>messages not delivered (outbox ⚠️, part 3 §5)</li><li>a result that wouldn't send</li></ul> | Each warning has a fixture test that makes it appear, and its link goes to the place to fix it. |
| T6 | The page never refreshes (A3). | Poll (A3). | — |
| T7 | Once everything is done, the setup checklist stays as a full card. | When everything is ticked, it folds to one line: "Setup complete". | — |

### B2. `/admin/bookings`

Shots: `2-online-student/06`, `07`. Code: `BookingsView.tsx`, `bookings/actions.ts`, `bookings/page.tsx`.

| # | Now | Must | Test |
|---|---|---|---|
| K1 | **Confirm, Reject and Paid in cash report success even when nothing moved.** `if (!moved) return;` For example: the student cancels while the owner looks (part 1 C5 still allows CHECKING→CANCELLED), the owner presses Confirm, and the toast says "Confirmed. The student was told." | Return `{ ok:false, reason }`. The toast names the real state, e.g. "Not confirmed: the student cancelled this booking at 14:52", and the row refreshes. | Confirm a booking that has since become CANCELLED: you get an error toast and no message to the student. |
| K2 | **Walk-in, paid cash says "Booked and paid. The student was told." and makes nothing.** `createBooking` refuses a centre booking without a time (part 1 C6), and `paidAtDesk` returns silently. It also stores `+998000000000` as the phone. It also writes the `booking.cash` audit line twice (once in `paidInCash`, once in `paidAtDesk`). | Walk-in flow: <ol><li>Student: search by name, @username or phone.</li><li>Test.</li><li>Time: "Now", or one of today's centre times with a free seat.</li><li>Phone: the student's own phone, or typed in.</li></ol> It makes the booking as CONFIRMED in one transaction (no AWAITING step), writes one audit line, and tells the student. Not possible when the student hasn't logged in; the screen then says how to log in (the QR at the PC). | Walk-in for a student with no phone stores no fake number. The booking appears in Confirmed and on Today. One audit line. |
| K3 | Reject reasons are English and reach the student (A10). | A fixed list with uz/en text in `messages.ts`: <ul><li>amount doesn't match</li><li>payment not found</li><li>screenshot unclear</li><li>wrong card</li></ul> Plus **Other**: typed, sent exactly as typed, with a note "sent as you type it". The admin sees the English text. | A student with lang=UZ who is rejected with "amount" gets the Uzbek reason. HTML in "Other" is escaped (part 2). |
| K4 | No search. `take: 200` across every status, so old Confirmed bookings fall off silently. | A search box (code, name, @username, phone) and per-tab paging. The code search matches the code a student reads out on the phone. | Searching "KCT7K2" finds that booking whatever its age. |
| K5 | Confirmed bookings have no actions at all. | "Move to another time" (part 1 decision 5): pick a free time, and the bot tells the student the new time. "Cancel booking" only with a typed reason, and the student is told (no refund line, see D6). Both are audited. | Moving frees the old seat and takes the new one. A move to a full time is refused. |
| K6 | "Waiting for payment" shows bookings whose 2 h hold has ended. "Paid in cash" on one of them confirms it even though its seat may have been retaken (the same hole as part 1 C4). | The hold-ended ones are shown as *Expired* (greyed). "Paid in cash" on an expired booking checks the seat again first and says so if it's gone. | Cash on an expired booking whose slot is now full is refused, with a clear toast. |
| K7 | Late screenshot (a photo after the hold ended) and duplicate screenshot (the same image as another booking): neither is marked (part 1 C4, part 2). | Both show an amber flag on the row: "Sent after the hold ended: seat re-checked: free / taken", and "Same picture as booking X". | Fixture: the same file hash on two bookings, so both carry the flag. |
| K8 | Confirming a centre booking whose time has already passed gives no warning. | Warn and offer "Confirm and move". | — |
| K9 | The screenshot lightbox can't zoom, and a click anywhere closes it. | Tap to zoom 2×, with a close button. The amount the booking should be ("Should be 80 000 so'm") stays visible on top of the picture while zoomed. | — |
| K10 | Not seen at 390 px. | Check at 390 px (DESIGN §8). The four tabs scroll sideways, and Confirm is full width. | Screenshot at 390 px. |

### B3. `/admin/users`

| # | Now | Must | Test |
|---|---|---|---|
| U1 | "Last result" uses its own average (A6). It also counts sittings with zero sections as "every section done", and shows no level, although the type's comment promises "· B2". | Use `overall()` and show "34 / 75 · Below B1". | Unit test: same input, same text as the user page. |
| U2 | `take: 500`, searched in the browser only. | Search on the server, with paging. | — |
| U3 | The narrow layout hides phone, bookings and result. | On a phone, a stacked row: name, @username, phone, last result (DESIGN §4: "tables turn into stacked rows"). | Screenshot at 390 px. |

### B4. `/admin/users/[id]`

Shots: `6-mistakes/01–03`.

| # | Now | Must | Test |
|---|---|---|---|
| UD1 | **"Give one more try" can be given again and again.** Shot 03 shows "1 extra try given" with the link still there, and each press adds one more (`extraTries: { increment: 1 }`), so an unused try stacks (part 1). | While an extra try is unused, show "1 extra try waiting to be used" and no button. Make the action idempotent on the server too: refuse if an unused try exists. | Pressing twice ends with `extraTries` 1, not 2. |
| UD2 | Expired and cancelled bookings are hidden. When a student calls with "I paid but it says expired", the owner can't see it. | Show them greyed, at the bottom, with their status and time. | — |
| UD3 | Results have no link and no per-section scores. | Each result row shows L · R · W · S chips and links to the sitting in Sittings. | — |
| UD4 | The level column is `w-10`: "Below B1" wraps onto two lines (shot 02/03). | Let the column fit its content. | — |
| UD5 | "Make teacher →" is fine. | Keep. | — |

### B5. `/admin/teachers`

Shots: `2-online-student/28*, 29`, `7-teacher/05, 06`.

| # | Now | Must | Test |
|---|---|---|---|
| TE1 | The dialog offers Listening and Reading to mark ("One teacher per section"). They are auto-marked, so the role does nothing. Shot 29 shows "Marks Listening, Marks Reading" for Javohir. | Offer only Writing and Speaking (D4). Existing L/R roles are dropped by a migration, with an audit line. | The dialog shows two sections. Saving an old L/R role is refused. |
| TE2 | Every save sends "You're a teacher now" (`teacherMade`), including an edit that only moves a section. The toast says "is a teacher now" on edits too. | A new teacher gets `teacherMade`. An edit sends "Your sections changed: you now mark Writing" (new uz/en string), or nothing if only the review flag changed. The toast reads "Saved". | An edit doesn't send `teacherMade`. |
| TE3 | "Now: Sardor" compares teachers by *name* (`markers[s.id] !== user?.name`). Two people with the same name break it. | Compare by id. | — |
| TE4 | Candidates are the newest 300 only, so an older user can't be found. | Search on the server. | — |
| TE5 | The remove confirm squeezes the name onto 3 lines (shot 06). | The confirm goes on its own line under the row. | — |

### B6. `/admin/settings`

| # | Now | Must | Test |
|---|---|---|---|
| S1 | **Save is greyed out until a 16-digit card is typed**, with no reason shown. On first setup the owner can't save times first. | Save works without a card. An empty card is already allowed by `validateSettings`, and `missingSetup` and the red banner already say it's missing. | Save times with an empty card: it works, and the banner still lists the card. |
| S2 | **Removing a time, closing a day or lowering seats ignores existing bookings.** There is no warning, and the students affected aren't told. | Before saving, the server lists what the change hits: "3 confirmed bookings are at Sat 14:00, which you removed". The owner then picks either *Keep those bookings* (the time stays for them only) or *Move them* (opens the move flow, K5). It is never silent. | Removing a time with a confirmed booking needs the choice. The test checks that the booking isn't lost. |
| S3 | **Clearing the address puts back "Tashkent, Chilonzor"** (`validateSettings` falls back to `DEFAULTS.address`). That's an address in the code, which CLAUDE.md forbids unless it came from the owner. `missingSetup` doesn't ask for the address at all. | See D5. Recommended: start empty, add "address" to `missingSetup` and the Today checklist, and never fall back. | Empty address leads to a "Not ready" banner listing the address. |
| S4 | Server errors are lost in production (A1). | `{ ok, error }`. | — |
| S5 | Closed days show raw `2026-12-31`, and past ones pile up. | Use `dates.ts` long format, and hide past days. | — |
| S6 | Times don't consider test length (part 1 C11). | Covered by part 1 decision 6. Here: show under each day "a full mock takes about N h" (from `spec.ts`), so the owner doesn't set 14:00 and 15:00 for full mocks. | — |

### B7. `/admin/sittings`

Shot: `2-online-student/36`.

| # | Now | Must | Test |
|---|---|---|---|
| SI1 | **Writing photos over 1 MB fail.** `uploadPages` is a server action with the default 1 MB body limit (part 3, 7.0). A phone photo of an A4 page is several MB, and Writing is always on paper, so this is the owner's upload for *every* centre sitting. | Same fix as part 3 7.0: resize in the browser (long edge about 2000 px, JPEG about 0.8), raise `serverActions.bodySizeLimit`, and upload one page per call. | A 4 MB photo is uploaded and stored as a smaller JPEG. |
| SI2 | **HEIC is offered, then refused.** The picker's `accept` lists `image/heic`. On an iPhone, listing HEIC most likely makes Safari send the HEIC as it is, rather than converting to JPEG; the server then refuses it. I didn't test this on a device. | Take HEIC out of `accept`. Do the in-browser resize through `createImageBitmap`, which decodes HEIC on Safari, and always send JPEG. | Test on a real iPhone (owner moment). |
| SI3 | The page thumbnails are tiny (a 4-column grid in a 380 px panel), with no zoom, so the owner can't read the name on the paper, which the screen asks them to check. | Tap a page to open it full size, with a left/right flick through pages. | — |
| SI4 | Page order is drag-only, and Remove is hover-only (A9). | Every page gets ← → and ✕ buttons. Drag stays as an extra. | Reorder and remove at 390 px with taps. |
| SI5 | **"Resend" never works.** `resendResult` is a stub: it writes a failed `TelegramSend` ("Telegram is not configured") and throws, every time. Meanwhile the bot loop already retries failed results every tick, forever (`scripts/bot.ts` → `pendingResults`). | Remove the stub. A result goes through the outbox (part 3 §5) with backoff. The panel shows *Sent · 14:02*, *Retrying (3rd try, next at 14:10)* or *Not delivered: the student blocked the bot*. "Try now" just moves the outbox row to now. | A failed send shows its reason. "Try now" sends once. |
| SI6 | The default filter is "today" (in browser time, A7). Yesterday's sitting that still needs photos is hidden, while the sidebar says "Sittings 3". | Default filter: **Needs you**, covering Writing photos to upload, a result not delivered and a section reopened, any date. Then Today, then All. | Yesterday's AWAITING_UPLOAD sitting shows on first open. |
| SI7 | The sidebar's amber "Sittings N" counts all Writing `AWAITING_UPLOAD`, including online students who simply haven't uploaded yet: the student's job, not the owner's. | Count only centre sittings, plus online ones past their upload deadline (part 3). | — |
| SI8 | No Speaking recordings or marks are shown here, although PLAN §3.5 promises "recordings, marks". When a student disputes a score, the owner can't listen to the recording or see who gave what. | Speaking: a player per part (1.1 … 3). For each marked section, show the per-criterion marks, who marked it and when. This screen is not blind, as it's the owner's own. | — |
| SI9 | **A section can't be sent back once the result is out.** Reopen is hidden when `sent`, so a wrong mark can never be corrected. | See D2. Recommended: allow it with a red warning; a re-mark sends a *corrected result* message in the student's language, and the old score stays in the audit log. | Reopen after sent leads to a re-mark, then one corrected message, and the old marks stay in the AuditLog. |
| SI10 | Shot 36 shows all four sections marked but the result "Waiting". The result goes out on the bot's next tick, so this may just be timing. I can't tell from one shot. The text "goes … automatically once every section is marked" also stays after it's due. | After all sections are marked, show "Sending…" (with the outbox state) instead of the "once every section is marked" line. | — |
| SI11 | The result preview in the panel is the English `resultMessage()`, the same English text the bot sends (part 2). | Show what the student actually got, in their language, from the outbox row. | — |
| SI12 | A name doesn't link anywhere. | Name links to `/admin/users/[id]`; the booking code links to Bookings. | — |

### B8. `/admin/papers` (library)

Shots: `audit/after/admin-papers-*`.

| # | Now | Must | Test |
|---|---|---|---|
| P1 | No idea of a "mock". Mock 1 is four separate rows, and putting a mock in use means four separate "Mark as In use" presses in four editors. In between, the centre serves a mix of two mocks (part 1). | Group by mock name: one block per mock with its four sections, each showing Live / In use / review state. **"Put Mock N in use"** switches all four in one transaction, and is refused unless all four are published (D8). | Switching from Mock 1 to Mock 2 changes all four `inUse` flags in one transaction. |
| P2 | **Archive has no guard.** You can archive a paper that is In use, that someone is sitting, or that paid bookings point at. Archiving clears `inUse`, so the centre has no paper for that section (part 3 7.17). | Use the same running-sitting check as unpublish. If the paper is In use or has confirmed bookings not yet sat, refuse with the count: "4 paid bookings will sit this paper. Put another mock in use first." | Archive an in-use paper: refused, with the count. |
| P3 | The "Continue where you left off" card picks the first draft in list order, not the last one edited. The audit shot shows it pointing at a complete sample ("1 of 1"). | Pick the most recently edited draft that isn't finished, or hide the card. | — |
| P4 | IELTS leftovers: an exam filter, the exam choice in New paper, and 18 archived IELTS papers. | See D9. Recommended: hide IELTS everywhere in admin while there are no current IELTS papers. Keep the code. | — |

### B9. `/admin/papers/[id]` (editor)

Shot: `audit/after/admin-editor-*`. Code: `Editor.tsx`, `Sections.tsx`, `Question.tsx`, `lib/admin/actions.ts`.

| # | Now | Must | Test |
|---|---|---|---|
| E1 | **Fixing a typo in a live paper takes the mock off sale and out of the centre.** Live papers are locked (Edit greyed), and the only way out is Unpublish, which also clears In use (`unpublishPaper`). Re-publishing doesn't restore In use. Until the owner notices, students booked for that section can't sit it. | See D1. Recommended: on a live paper, wording can be fixed in place (passage text, prompts, option text, instructions), each with an audit line. Answer keys, question count, question kinds and files lock once any sitting has used the paper. The editor says why: "Locked: 12 sittings used this paper". | Fix a typo on a live, in-use paper: it stays live and in use, with one audit line. Changing a key after a sitting: refused. |
| E2 | **The lock is only in the browser.** Every edit action (`updatePart`, `patchQuestion`, `deleteQuestion`, `saveOptions`, `deleteParagraph`…) accepts a POST for a live paper. A stale tab still saves. | The same lock rules run on the server, in one guard (`assertEditable(paperId, field)`). | A direct `patchQuestion` on a sat paper's `answerIndex`: refused. |
| E3 | **Editing never re-checks a live paper.** Deleting a question from a published paper (via a stale tab) leaves it live with 34 questions. | After any change to a live paper, run the validator. If there are errors, refuse the change, so a live paper can never become invalid. | — |
| E4 | `setPublished(publish=false)` is a second way to unpublish. It skips the "someone is sitting" check and leaves `inUse` set. The UI only uses it with `true`. | `setPublished` refuses `false`; `unpublishPaper` is the only way. | — |
| E5 | **A new Writing paper can't keep its task text.** `blankPaper` creates Writing parts with no paragraph. The Task box saves through `paragraphs[0]` (`body && onSaveParagraph(...)`), so what's typed is silently dropped. Mock 1 works only because it was imported. | Create one empty paragraph per Writing part in `blankPaper`, or make the Task box create it on first save. | Create a new Writing paper, type a task, reload: the text is there. |
| E6 | The Writing pane shows a typing box ("Candidates type their answer here") and the hint "IELTS Task 1 describes a chart". Multilevel Writing is always on paper (CLAUDE.md). | The right pane shows the paper sheet the candidate gets (the `WritingOnPaper` preview). Hints come from `spec.ts` ("about 50 words"); no IELTS text. | — |
| E7 | Saves have no error handling. `run()` calls the action inside `startSaving` with no try, so a failed save goes to the error boundary and the page is replaced. The status text says "Saved" *while* saving. | Each save shows *Saving… → Saved* or *Not saved: reason* next to the field. The field keeps what was typed. | Make a save fail (fixture): the page stays, and the field shows the error and keeps the text. |
| E8 | `deleteMediaFile` checks `audioId` and `imageId` only, not `speakingImageIds`. A picture still used by a live Speaking part can be deleted, and the candidate then sees a broken image. | Check all three. | — |
| E9 | Delete question is instant, with no undo. | An undo toast for 5 s, or a confirm on a live or sat paper (where it's locked anyway after E1). | — |
| E10 | Accepted answers are joined with " / " and split on "/", so an answer containing "/" (for example "and/or") becomes two answers. | Store the array as it is. Don't round-trip through a string. | — |
| E11 | The Settings popover leaves Mock name editable on a live paper, while Save is greyed out. | Mock name follows the same rule as wording (E1): editable live, with an audit line. | — |
| E12 | Errors from the For review toggle on a draft are swallowed (the error text only shows in the live block). | Show it. | — |
| E13 | The dev overlay "1 Issue" shows in the audit shot. | Find it and fix it (the same item as part 4 A8). | `npm run dev` console has no errors on the editor. |

### B10. `/admin/papers/[id]/feedback`

Shot: `7-teacher/04`. Works. Small things only:

| # | Must |
|---|---|
| F1 | Each row's part number links to that part in the editor. |
| F2 | "When" wraps onto 3 lines (shot 04). Keep it on one line. |
| F3 | Add "Mark as fixed" per Needs-changes row, so the filter means "still to fix". This is new: a `resolvedAt` column on Review. |

### B11. `/admin/papers/import`

Works. One thing: the uploaded file ids are lost if the page is left before importing. Keep them in `sessionStorage`, wrapped in try/catch.

### B12. `/admin/papers/[id]/as-candidate`

Fine. It uses the same student components, and nothing is saved.

### B13. `/admin/login`

| # | Now | Must |
|---|---|---|
| L1 | **No limit on password tries.** The only throttle is the ~100 ms scrypt check, and I found no `limit_req` in `ops/`. | 5 tries per 10 min per IP, then 15 min locked, with an audit line and an alert to the admin chat. A `limit_req` zone in nginx for `/admin/login` as a second layer. |
| L2 | Fine otherwise. One message for both kinds of failure. | Keep. |

### B14. Shell (sidebar and phone tabs)

| # | Now | Must |
|---|---|---|
| SH1 | Counts are server-rendered once. | Poll with A3. |
| SH2 | "Sittings N" counts the wrong things (SI7). | Fix with SI7. |
| SH3 | Phone tabs scroll (DESIGN §4). | Keep. |

---

## C. Shared pieces to build (in addition to part 1 §E)

1. **`actionResult<T>`.** The `{ ok:true, data } | { ok:false, error }` shape, plus one `useAction()` hook. The hook runs the action, toasts the error or the success, and refreshes the page. Every admin view uses it (A1, A2).
2. **`studentName(booking?, student)`.** The one display name (A4).
3. **`usePoll(ms)`.** Used by Today, Bookings, Sittings and the sidebar counts (A3).
4. **`assertEditable(paperId, change)`.** The server-side lock for live and sat papers (E1–E3).
5. **`ImageUpload`.** Resizes in the browser, converts to JPEG, uploads one file per call, and works by tap. Used by admin Writing photos and the student's Writing upload (part 3 7.0).
6. **`impactOf(settingsChange)`.** The list of bookings a settings change hits (S2).

---

## D. Owner decisions (with my recommendation)

| # | Question | Recommend |
|---|---|---|
| D1 | Can a live paper be corrected without taking it off sale? | **Yes, for wording.** Typos are fixed in place with an audit line. Answer keys, question count and files lock once anyone has sat it. |
| D2 | Can a Writing or Speaking mark be corrected after the result was sent? | **Yes.** It needs a red warning, and the student gets a "corrected result" message. The old score stays in the audit log. |
| D3 | Reject reasons. | **Four fixed reasons in uz/en, plus "Other" (sent as typed).** |
| D4 | Teachers for Listening and Reading. | **Remove them.** They're auto-marked. Setup asks only for Writing and Speaking. |
| D5 | The address "Tashkent, Chilonzor" is in the code as the default. Is it your real address? | **If not: start empty and make it a setup item.** If it is, I'll still move it into Settings only. |
| D6 | Can the owner cancel a confirmed booking? | **Yes, with a typed reason, and the student is told.** No refund is mentioned, because none is given. Moving to another time is the normal path. |
| D7 | A centre student doesn't come. | **After their time + 2 h, the booking shows "Didn't come".** The owner can move it once, by hand. Nothing is automatic beyond the label. |
| D8 | Switch a whole mock at once ("Put Mock 2 in use"). | **Yes.** It's refused unless all four sections are published. |
| D9 | Hide IELTS in admin. | **Yes, hide it.** The code stays. |

Already open from earlier parts and touching admin: part 1 D2 (cash only at the
centre), D4 (today's tickets only), D5 (move), D6 (seats for the test's whole
length); part 4 O1 (Writing criteria, which decides whether Sittings shows
"20 raw" or "/75").

---

## E. Tests to add (vitest unless marked)

- **Bookings:**
  - confirm, reject and cash on a booking that has changed state return `ok:false`
  - the walk-in creates a CONFIRMED booking, stores no fake phone, and writes one audit line
  - a rejected UZ student gets the reason in Uzbek
- **Users:** `giveRetry` twice gives 1.
- **Teachers:** an edit doesn't send `teacherMade`; L/R roles are refused.
- **Settings:**
  - saving works with an empty card
  - `impactOf` lists the bookings on a removed time or a closed day
  - an empty address is reported as missing
- **Sittings:**
  - `isoDate` gives the Tashkent day for 00:30 Tashkent (UTC server)
  - the sidebar count leaves out online sittings that aren't overdue
  - reopening after sent leads to one corrected message
- **Papers:**
  - `assertEditable` refuses key changes on a sat paper and allows wording
  - archive is refused for an in-use paper
  - `setPublished(false)` is refused
  - a new Writing paper keeps its task text
  - `deleteMediaFile` refuses a file that is still a Speaking picture
- **Login:** the 6th try in 10 min is refused.
- **Production check (once, before the deploy):** `npm run build && npm start`, then trigger one known admin error. The toast shows the real message, not Next's generic one (A1).
- **Smoke at 390 px (playwright):** Today, Bookings, Sittings, Users, Teachers and Settings render, with no horizontal scroll except the tabs.

---

## F. Doc fixes

- **PLAN §3.6, "Result":** it says the bot sends "📊 Your result is ready + See my result". The code sends the English `resultMessage()` text (`lib/telegram/bot.ts:78`, sent by `scripts/bot.ts:145`). `resultReady` and `seeResult` in `messages.ts` are never used. Fix the code (part 2), then the line.
- **PLAN §3.5, Sittings:** it says the detail shows "recordings, marks". It doesn't (SI8).
- **PLAN §3.5, Bookings:** it says "Walk-in" works. It reports success and makes nothing (K2).
