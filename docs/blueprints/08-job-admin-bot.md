# Job: build the admin and the bot

**For Claude Code.** The owner starts this with: "Read docs/blueprints/08-job-admin-bot.md and do the job."

**What this job is.**
- Build the finished designs for the **admin panel** and the **Telegram bot**, plus the shared booking code
  they both stand on.
- Fix every bug the blueprints list for them.
- Test all of it, then **one deploy at the end, after the owner says yes.**

**What it is not.**
- **No teacher pages:** no redesign of `/teach/*`. The teacher round comes after this job.
- **No student pages:** no redesign of the student pages. That round comes after the teacher one.
- The only student-page changes allowed are the few the booking system needs so the site and the bot
  behave the same (Phase 5). Nothing else on the student side changes.
- If you find a problem outside this job, write it in the progress file under **Found, not in this job**
  and carry on.

**Before you start:** if a Job 2 session is still running, it stops here. Its last steps (the journeys on
the owner's phone) are re-run at the end of this job instead. `docs/blueprints/00-sweep-draft.md` is an
older draft of this job: don't follow it. Its useful parts are folded in below.

---

## How to work

- Keep `docs/JOB-ADMIN-BOT-PROGRESS.md` up to date after every step. If the session is cleared or a limit
  stops you, the owner will say "Continue the admin and bot job". Read the progress file and carry on.
- **Don't stop to report between phases.** Stop only for an Owner moment (below), a real blocker, or the end.
- Commit after each group of fixes, and push after each phase. **No deploy until the end.**
- **Every rule in CLAUDE.md holds:**
  - no copied exam content
  - no invented facts, prices, hours or addresses
  - numbers only in `spec.ts`
  - student strings in `dict.ts`, bot strings in `src/bot/messages.ts`, both languages
  - dates only through `dates.ts`, in Tashkent time
  - secrets never printed
  - the server re-grades
  - dev and the test bot only
  - no test data on live
- **When a page changes,** update its entry in `docs/PLAN.md` in the same commit.
- Read `docs/DESIGN.md` before any UI change.
- **A new Uzbek string** goes into `docs/uz-to-check.md` as well: the key, the Uzbek and the English. The
  owner checks these with a native speaker. Use the wording from the blueprints as given.

## Read first, in full

1. `CLAUDE.md`, `docs/PLAN.md`, `docs/DESIGN.md`
2. In `docs/blueprints/`:
   - `05-admin-design.md`: **the target for every admin page.** Section 0 lists the owner's decisions.
   - `05-admin-pages.md`: what's wrong in admin today. Every bug id must end up fixed or explained.
   - `07-bot-and-consistency.md`: **the target for the bot**, and where the bot, the site and the admin disagree.
   - `01-site-vs-bot.md`: the shared booking rules (§C) and the five shared pieces (§E).
   - `02-bot.md`: wrong input in every state (§4), photo routing (§5), wording keys (§8).
   - `03-edge-cases.md`: §1–§6 and §8, plus §7.0 only (the 1 MB upload limit).
   - `06-teacher-pages.md`: **§A1 only** (B1 and B2: candidate files open to anyone with the link). Nothing else in it is in this job.
   - The mockups `mockups/admin/*.dc.html`. They are pictures of the target, not code. Build from
     `@/components/admin/ui` inside `AdminShell`.

**Where the blueprints disagree, the newer file wins:** 07 and 05-admin-design over 01, 02 and 03. In particular:
- **Time buttons:** two per row, with the end time ("10:00–13:00 · 3 ta joy"), and full times kept as "joy yoʻq" (07 §2b and §3.2). This replaces 02 §3's three per row.
- **Replying to students:** the admin **Messages** page (05-admin-design §6.4). This replaces 02 §7's "Reply in the admin chat".
- **The result:** a picture card with the text as its caption (07 §3.5 and §3.5b), built on 02 §8's `resultReady` wording.
- **Cancel:** the student cancels before the screenshot only, on the site and in the bot (Z3).

---

## The owner's decisions (don't ask again)

**Taken.** These are in `05-admin-design.md` §0 and `07` §4:
- D1–D9, P1-2, P1-5 and P1-6.
- **Z1:** one deploy at the end.
- **Z2:** a Messages page in admin.
- **Z3:** students cancel before the screenshot only.
- **Z4:** booking closes 60 min before a time, as a Setting.

**Taken by default.** The recommendation stands, and the owner can change it later:
- 01 §D1: drop "Usually under an hour during working hours" everywhere. It's a promise nobody has made.
  It becomes "We'll write to you here as soon as it's checked."
- 01 §D7: the bot's pay message ends "❗ By sending the screenshot you agree: payments are not refunded."
- 01 §B: uz "being marked" becomes "Baholanmoqda", so it isn't the same word as "payment being checked".

**Still open.** Don't build these. Leave them as they are and list them in the report:
- "Bring your ID" (01 §D8). The text stays.
- The Writing 0–75 conversion, and Task 2 out of 5 or 6 (06b). Writing stays a raw mark, from `spec.ts`.
- How long old payment screenshots are kept (03 §8.6).
- Everything about the centre PC and the exam screens (03 §7.1–7.17, 01 §D4). That's for the student round.

---

## Phase 1: what breaks or leaks today

Do these first. Each is in the blueprints with its file and line.

1. **Bot buttons in rows** (07 B1): `Buttons` becomes `Button[][]`, with a `grid()` helper and the per-step
   layouts from 07 §3.
2. **Bot ground rules** (02 §1):
   - private chats only
   - every press checked against its step, with the `oldButton` toast
   - the step message id saved
   - "message is not modified" ignored
   - a separate message for each failure, never `loginExpired` for everything
3. **Escape everything a person typed** before it goes into HTML: names, reject reasons, help messages
   (07 B13, 01 §C7).
4. **Server actions return `{ ok, error }`**, never a thrown message (05-admin-pages A1, 04 §A2 for `/book`).
   Check it once on a production build: `npm run build && npm start`, then trigger a known error.
5. **Uploads over 1 MB** (03 §7.0):
   - Set `serverActions.bodySizeLimit`. Check whether Next 16.4 reads it at the top level or under `experimental`.
   - Admin Writing photos are resized in the browser (the `ImageUpload` piece below).
6. **Candidate files** (06 B1):
   - Writing pages and Speaking recordings move to `/api/work/[id]`, served `private, no-store`. Only the
     owner, the teacher who holds that section, and the student whose work it is can open them.
   - Exam files stay on `/api/media`.
   - Add the B2 test (no student name in the marking HTML).
   - Teacher screens change only to use the new URL.
7. **The booking rules** (C-numbers are 01 §C; the rest are 07 §2 and §2b):
   - Lock the seat per time inside the transaction (C1).
   - Add `heldFrom` (C2).
   - REJECTED expires at 24 h or at its time (C3, R2).
   - A late screenshot can't take back a seat that was given away (C4).
   - Remove the student's CHECKING → CANCELLED move (C5).
   - One booking per student per time (C10).
   - Seats are held for the test's whole length (C11, SC3, P1-6).
   - Booking closes `closeBeforeMinutes` before a time (SC4, Z4).
   - The hold ends at the earlier of 2 h or the test time (R3).
   - A confirmed, unused booking of the same test is refused (03 §1.3).
8. **The outbox** (03 §5):
   - Every message to a student goes through it: the bot's own, the ones the admin causes, and Messages replies.
   - It's written in the same transaction as the change it announces, with a dedupe key.
   - It retries, and marks a student who blocked the bot as BLOCKED.
   - Admin shows "Not delivered" with Try again.

## Phase 2: the shared pieces (build once, use everywhere)

| Piece | Where it is described |
|---|---|
| `testLabel(kind, mockName, lang)` | 01 §E1, 07 B5 |
| `nextStep(booking, sittings)`: the status words for the site and the bot | 01 §E2, 07 B7 |
| `takeScreenshot(booking, bytes)`: one intake for the site and the bot | 01 §E3, 02 §5, 07 B11/B12 |
| `say(...)`: the outbox | 01 §E4, 03 §5 |
| `statusOf(code)` for pages that wait | 01 §E5 |
| `studentName()`, `actionResult` / `useAction()`, `usePoll()`, `impactOf()`, `ImageUpload` | 05-admin-pages §C |
| `openSlots()` that returns full times too, with the test's length | 07 SC2, SC3, SC5 |
| `overall()` that uses `levelFor75`; the level label from the dictionary | 07 R7 |
| Dates through `dates.ts` only, plus a grep test that fails on `toLocaleDateString`, `getFullYear` or `getDate()` outside it | 07 R8, 03 §3.5 |

## Phase 3: the admin

Build `05-admin-design.md` in full:
- **The menu.** The new URLs, with permanent redirects from the old ones.
- **The four page kinds.**
- **Today, Bookings** (list, work screen, Walk-in), **Results** (list, work screen with the Writing upload and the players).
- **Students, Teachers, Messages** (new, with the `Message` table).
- **Mocks** and the editor fixes. **Settings**, with the schedule fixes and "What students see".
- **Login** rate limiting, and the admin chat messages.

Every bug id in `05-admin-pages.md` ends up fixed, or explained in the progress file. Match the mockups at
1280 and 390 px.

## Phase 4: the bot

Build 07 §3 in full, every message and every button:
- 02 §2: the ways in
- 02 §4: wrong input, in every state
- 02 §5: photos, including "which booking?" and late payment
- 02 §8: the wording keys, with the changes in 07
- the result card (07 §3.5b)
- My tests (07 §3.6)
- cancelling (07 §2c)
- the new time rules
- the new strings from 05-admin-design §10

07 B3 (the bot's pictures) is an Owner moment, not code.

## Phase 5: the website, only where the booking system needs it

Only these, so that the site and the bot are one system:
- **`/book`:**
  - the error codes become words, and HEIC is stopped in the browser (07 R4)
  - the amount comes from `booking.price` (01 §A #12)
  - `code` is kept through login (01 §A #1)
  - Cancel before the screenshot (07 C4, Z3)
  - the no-times message (01 §A #5)
  - full times and end times (SC2, SC5)
  - `botLink()` (R5)
  - the Sent screen keeps polling and shows Confirmed or Rejected with the reason (01 §A #18, #20, #21)
- **The test page:** shows the reason when payment was refused, and refreshes itself while it waits (01 §A #20; 04 §A1, for the booking states only).
- **Profile My tests:** status words from `nextStep()`, and a centre booking's test time instead of the booking date (07 R9, R11).
- **The result page:** "Save picture" for the result card (07 §3.5b).

Anything else on the student pages goes under **Found, not in this job**.

## Phase 6: prove it

- **Every test the blueprints list:**
  - 01, 02 §9 and 03, for the parts in this job
  - 05-admin-pages §E
  - 05-admin-design §11
  - 06 §E, the `/api/work` and blind tests only
  - 07 §5
- `npm test`, the typecheck, `npm run lint` (0 problems), `npm run build`, and `npm run smoke`: every route, every
  role, both languages, at 1280 and 390, with no 500s and no sideways scroll except the menu tabs.
- **Every journey in PLAN §5, re-run.** Add a journey for the bot: book → pay → reject → resend → confirm →
  result card, on the test bot. Add one for Messages: student writes → owner replies → student answers.
- **Screenshots of every new admin screen and every bot message** go into `docs/rehearsal/admin-bot/`
  (gitignored). Compare each one with its mockup, then fix what's off.

## Phase 7: docs

- `docs/PLAN.md`: every admin page and §3.6 (the bot) say what is true now. Make the fixes in 05-admin-pages §F and 07 §6.
- `CLAUDE.md`: the map gets the new admin URLs and Messages; the tables list gets `Message`, `Outbox`, and `heldFrom` / `cancelledAt`.
- `docs/uz-to-check.md`: complete.

---

## Owner moments

Ask for these **together, once, with exact short steps**:
1. The phone steps for the journeys: the bot on his phone, and the admin on his phone.
2. **In @BotFather, for both bots:**
   - the userpic (`bot/userpic.png`)
   - the description picture (`bot/description-picture.png`)
   - `/setjoingroups` → Disable
   - Then tick "Bot pictures done" in Settings. The steps are in 07 B3.
3. **Revoke the old live bot token** (`/revoke`) and put the new one in the server's `.env` himself. Never
   paste it in a chat or a file.
4. **After the deploy, in live Settings:** the real card number, the name on the card, the centre address
   and the weekly times. The owner types these. Nothing is invented.

## The end

1. Everything in Phase 6 passes.
2. Ask the owner to approve the deploy.
3. Deploy exactly as CLAUDE.md says, then the visitor smoke test on live. No content, settings or test data
   on live.
4. **Report in short plain words.** The owner reads only this:
   1. Each journey: PASS or FAIL, one line each.
   2. What was built: admin, bot, website. One line per screen or message group.
   3. Bugs fixed, one line each, saying which ones were live.
   4. **Found, not in this job:** one line each.
   5. Owner decisions still open, each with your recommendation.
   6. The commit that is live.
