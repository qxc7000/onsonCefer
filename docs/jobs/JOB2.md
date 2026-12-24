# Job 2: full rehearsal on this Mac

**Goal:** prove that every journey in `docs/PLAN.md` §5 works for real, end to end, before anything is sold. Build what's missing and fix what breaks.

**Before you start:**
- Read `CLAUDE.md`, `docs/PLAN.md` (especially §3 and §5) and `docs/DESIGN.md`.
- Keep `docs/JOB2-PROGRESS.md` updated after every part (done / in progress / next). If the session is cleared, the owner will say "Continue docs/jobs/JOB2.md". Read the progress file and carry on.
- **Commit after every part.** Deploy only in Part 6.
- The owner is needed only at the **Owner moments** below. Collect what you need and ask for it in one go at each moment, with exact steps in short plain words. Don't ask anything else.
- **Don't stop to report between steps.** Keep working until an Owner moment, a real blocker, or the end of the job. Notes go in the progress file; the owner reads only the final report.

**Decided, don't ask:**
- Rehearse on the dev server with the **test bot**, never @cefermock_bot.
- The owner's own Telegram account is the student. A teacher can be the owner's account with a TeacherRole, or a test session you create.
- Rehearsal screenshots contain real names and phone numbers, so they're **gitignored**.

---

## Part 0: setup (Owner moment 1)

1. **Test bot only.** The local `.env` must point at the test bot (@cefermock_test_bot). Never @cefermock_bot: two processes polling one token steal each other's messages, and the live bot would break.
   - Ask the owner to get the test bot's token in @BotFather: `/mybots` → the test bot → **API Token** → copy.
   - Open `.env` for him with `open -e .env`, and tell him exactly which line to paste it on (`TELEGRAM_BOT_TOKEN=`). Set `TELEGRAM_BOT_USERNAME` yourself.
   - **Never print, log or echo the token**, and don't read it back.
   - `ADMIN_CHAT_ID` is the owner's chat id: 8858978653.
2. **Admin login:** ask the owner to log in to the local admin (`localhost:3000/admin/login`) in Chrome once.
3. **Dev settings, through the admin like the owner would:**
   - card `1111 2222 3333 4444`, name "TEST CARD"
   - centre times for every day of the next week (for example 10:00, 14:00, 17:00), 6 seats
   - leave the prices as they are
4. **Dev content:**
   - Mock 1, all four sections, published and in use, with draft audio for Listening (local only, as before)
   - the four free-sample papers published on dev
5. **A dev-only speed-up,** so a 3-hour full mock can be rehearsed in minutes:
   - a `DEV_TIME_SCALE` setting (for example 30 makes one exam minute last 2 seconds)
   - read in **one** place, by the server clock that computes time left
   - **ignored whenever `NODE_ENV === "production"`**, with a test that proves it
   - recording lengths in Speaking scale the same way
6. Start the dev server and the bot. Check that the bot answers `/start` on the owner's phone.

## Part 1: docs that confuse fresh sessions

- **README.md** still describes an old direction ("no payments, no deployment", the paper-exam idea, 206 tests). Rewrite it in under about 40 lines: what CeferMock is, how to run it, and "read `CLAUDE.md`, then `docs/PLAN.md`". Move the old text to `docs/history/README-old.md`.
- **CLAUDE.md** lists `/results/[id]`, which doesn't exist yet. Part 2 builds it. Keep CLAUDE.md true at every commit.
- **`ui-for-designer/` and `ui-for-designer.zip`:** move the folder to `docs/history/ui-for-designer/`, delete the zip (it's a copy), and remove the `tsconfig` excludes for them.
- **Move old notes:** `JOB1-README.md` and `docs/JOB1-PROGRESS.md` go to `docs/jobs/` beside this file.

## Part 2: build the result page (`/results/[id]`)

PLAN §3.1 "Result page":
- **Access:** only the student whose result it is; anyone else gets a 404. The owner sees results through Sittings.
- **Shows:**
  - mock name, section label, date (`fullDate`)
  - **each section taken**, out of 75, with a bar
  - the **average** and the **level**, large
  - the level bands for reference
  - **Book another test**
  - Listening and Reading are labelled approximate, the way `docs/marking.md` says
  - Writing follows `docs/marking.md` exactly: if there's no conversion, show what it says to show. **Don't invent a band.**
- **States:**
  - **"Being marked"** until every section is marked; nothing partial is shown
  - a full mock, and a single section
- **Linked from:** the profile, the test page's "See my result", MyTests, and the bot's `resultReady` button.
- Student look, `max-w-3xl`, every string in `dict.ts`. Design it like the landing page's example result card.

## Part 3: the eight journeys (PLAN §5)

For each journey:
1. Run it for real.
2. Save screenshots to `docs/rehearsal/<n>-<name>/` (gitignored), desktop and phone where a student would use a phone.
3. Write PASS or FAIL, with what happened, in the progress file.

When something breaks: fix it at its cause, add a test where you can, and run the journey again.

1. **Visitor → sample** (phone width, Uzbek):
   - logged out, the landing page → **Try a free sample** → sit the Reading sample → see the score
   - then **Book a test** → the login page → after login, straight back to `/book`
2. **Online student, website** (Uzbek):
   - the owner logs in by QR (**Owner moment 2**)
   - `/book` → Full mock → online → details → upload any image as the screenshot, with the no-refund tick
   - in admin, **Confirm** → the ✅ message reaches the owner's phone with **Open the test**
   - **Start**, then sit all four sections with `DEV_TIME_SCALE`:
     - **Listening:** the draft audio plays twice, no seeking, the counter is right
     - **Reading:** answer about half, and check that the amber warning shows
     - **Writing:** at the end, the photo-upload window; upload two photos inside it, then one after it (it must be flagged Late)
     - **Speaking:** the mic check, then answers recorded and uploaded (room noise is fine), and each recording plays back in marking
   - **reload mid-section:** you continue where you were, and the time kept running
   - a teacher marks Writing and Speaking at `/teach/mark/*`, **blind** (no names anywhere on that screen)
   - the result is released → **"📊 Your result is ready"** reaches the phone → the result page is correct
3. **Centre student, bot only** (English in the bot) (**Owner moment 3**):
   - on the phone, in the test bot: 📝 Book a test → Full mock → centre → a day → a time → name → **share phone** → summary → pay → send a photo
   - in admin, **Confirm** → `confirmedCentre`, with the right time and address
   - run the reminder job by hand for that booking → ⏰ arrives, and only once (run it twice to check)
   - `/centre`: QR login on the phone (**Owner moment 4**) → tickets show the four sections → sit one fully and the others quickly → All done → the result in Telegram
4. **Cash walk-in:**
   - admin **Walk-in, paid cash** for the owner's student account → `/centre` **Refresh** shows the new ticket without logging out
5. **Rejected payment:**
   - reject a screenshot with a reason → the ❌ message with that reason
   - send a new screenshot in the bot → back to To check → **Confirm**
6. **Mistakes:**
   - hand in Reading with 3 of 35 answered → the **red** warning, with Go back as the big button → hand in anyway
   - admin **Give one more try** → 🎁 message → it can be sat again (attempts allowed: 2), and the audit log has a line for it
   - an `AWAITING_PAYMENT` booking older than 2 hours (back-date it **on dev only**) → the job expires it, the seat comes free, and ⌛ arrives
7. **Teacher:**
   - give the owner's account a TeacherRole (review + one section) in `/admin/teachers` → the 🧑‍🏫 message
   - `/teach` "Your work" → review two parts of Mock 1 (Good, and Needs changes with a comment) → both appear on the paper's Feedback page
   - remove the role → `/teach` is closed to that account
8. **Owner's day:**
   - `/admin` Today shows the right numbers after all of the above: to check, today's centre list, marking waiting
   - the setup checklist ticks what's done

**Owner moment 5 (end):** ask the owner for **one screenshot of the test bot chat** on the phone. Check every message the journeys should have sent: arrived once, in the right language, with working buttons.

## Part 4: prove the backups can be restored

- **On the server, read only:**
  - list `/var/backups/cefermock`
  - check the newest `db-*.sql.gz` with `gunzip -t`, and the newest `media-*.tar.gz` with `tar -tzf … | head`
- **On this Mac:**
  - copy the newest db dump down
  - restore it into a scratch local database `cefermock_restore_test`
  - compare row counts of the main tables with live (`npm run inventory` against live, read only)
  - then drop the scratch database and delete the copy
- **Report:** the backup is restorable, yes or no.

## Part 5: checks

- Tests, typecheck, lint (0), build, and `npm run smoke` on dev all pass.
- **New tests:**
  - `DEV_TIME_SCALE` ignored in production
  - result page access (owner only) and the "Being marked" rule
  - the reminder sent once
  - expiry freeing the seat
  - every bug fixed in Part 3, where it can be tested
- **PLAN.md:** update the "Now" / "To do" of every page and journey that's now proven.

## Part 6: deploy and report

- **The owner approves this deploy.** Run `sudo /opt/cefermock/deploy_from_github.sh` on the server (see CLAUDE.md), then the visitor smoke test against live.
- **Live stays the same otherwise:** no content changes, no settings changes, and no test data on live.
- **Report in short plain words** (the owner reads only this):
  1. Each of the 8 journeys: PASS / FAIL, in one line each.
  2. Bugs found and fixed, one line each.
  3. Backups: restorable or not.
  4. What the owner still has to do before Job 3, for example the BotFather pictures.
  5. The commit hash and that it's deployed.
