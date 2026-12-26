> **Replaced, 26 Dec:** this was an early draft. Build from `08-job-admin-bot.md` instead.

# Job 2b: the sweep — find every bug before a student does, and fix it

**Why this job exists.** Job 2 keeps finding one bug, fixing it, then tripping over the next: 14 so far, most of them live. That is finding bugs by accident. This job finds them on purpose: go through every page, message and action, hunt each kind of bug everywhere at once, **write the whole list first**, then fix all of it.

**How to work**
- Keep `docs/SWEEP-PROGRESS.md` updated after every step. If the session is cleared or a usage limit stops you, the owner will say "Continue docs/jobs/SWEEP.md": read the progress file and carry on from there.
- **Don't stop to report between steps.** Keep going until an Owner moment, a real blocker, or the end. Commit after each group of fixes; push after each round. **Deploy only at the end, after the owner says yes.**
- CLAUDE.md's rules hold, especially: no invented facts or prices; every student string in `dict.ts` (bot texts in `bot/messages.ts`); dates through `dates.ts`, in Tashkent time; secrets never printed; the server re-grades; dev and the test bot only; no test data on live.
- Don't change prices, exam rules, content or what the product is. If a fix needs a product decision, put it under **Owner decisions** in the progress file with your recommendation, and carry on with everything else.
- Add this job to `docs/PLAN.md` §7 as **Job 2b**, between Job 2 and Job 3.

---

## Step 1: finish Job 2 with the owner (he is here now)

- Journeys 5, 3 and 4 with his phone, then journey 8.
- **Part 4, backup restore: read-only SSH is allowed, these commands only:** `ls -la /var/backups/cefermock`, `gunzip -t` on the newest `db-*.sql.gz`, `tar -tzf … | head` on the newest `media-*.tar.gz`, `cd /opt/cefermock && npm run inventory` (read only), and `scp` of the newest db dump down to this Mac. Nothing else on the server. Restore into a scratch local database `cefermock_restore_test`, compare row counts with the live inventory, then drop it and delete the copy.
- **Don't deploy yet.** Job 2's deploy happens once, at the end of this job.

## Step 2: hunt each kind of bug across the whole codebase

Job 2's bugs fall into kinds. Search for each kind **everywhere**, not only where it was found.

1. **Built but never connected.** `acceptsScreenshot` was tested and never called; `notAPhoto` existed and was never sent; `runner.nextPart` existed and nothing used it. List every exported function, dict key, bot message and server action that nothing uses. For each: wire it where it was meant to go, or delete it.
2. **English left on a student screen.** Extend `no-english-in-exam.test.ts` to every student-look component, the centre PC and `bot/messages.ts`, then fix what it finds. This includes the "approximate" caveat under scores: translate it, keeping UZBMB's meaning.
3. **A field dropped between layers.** `freeSample` never reached `paper.sample`. Trace every Paper flag (`published`, `inUse`, `archived`, `forReview`, `freeSample`, `mockName`) and every Booking field through every loader and query.
4. **Browser and server disagree.** The clock, transfer time and Late flag did. Find everything the browser computes that the server also decides (time left, attempts, seats, prices, status) and make the server's answer the one shown.
5. **Fire-and-forget messages.** Results are retried until sent; confirmations, rejections, reminders, extra tries and expiry are not, so one network blip and the student never hears. Every student-facing Telegram message goes through one outbox: stored, retried, sent exactly once, and shown in admin when it fails. A student who blocked the bot (403) is marked, not retried forever.
6. **Telegram rules.** One `reply_markup` per message; `parse_mode` on every send, captions included; user text escaped; length limits (4096 text, 1024 caption); every callback answered; "message is not modified" ignored; a photo sent as a file, a HEIC, PDF, GIF or sticker gets a clear reply that says what to do.
7. **Time zones.** Stored in UTC, shown and reasoned in Tashkent time. Check every "today", "tomorrow", "the day before", slot list, closed day, 2-hour hold and 24-hour resend window — especially between 00:00 and 05:00 Tashkent, when the UTC date is still yesterday.
8. **Two things at once.** See Step 3.

## Step 3: edge cases — prove each one, fix it if it fails, add a test where you can

**Several bookings**
- One student with several bookings at once: two sections; a full mock and a section; one online and one at the centre; the same test twice.
- **A photo in the bot while two bookings wait for payment:** it must go to the right one, or the bot asks which one (by code). Never guess silently.
- Profile, My tests, the test page, the bot's My tests and the centre tickets show each booking correctly, each with one clear next step.
- Centre tickets: only today's paid, unused sections; two centre bookings on one day; tomorrow's booking does not show today.

**Racing**
- Two students take the last seat at the same moment: one gets it, the other is told it's full. Seats are counted inside a transaction.
- Double tap or double click on Pay, Confirm, Reject, Paid in cash, Walk-in, Hand in, Submit marks, Give one more try: it happens once.
- Admin confirms while the student cancels. Admin confirms in two tabs. A booking expires while its screenshot is arriving.
- The same section open in two tabs, or online and at the centre at once.
- Two teachers open the same item to mark.

**Website and bot are one system**
- Make a table in the progress file: every booking step and rule — tests and their names, prices, places, days, times, closed and full slots, name and phone checks, the no-refund agreement, card and code, statuses, cancel, a new screenshot after a rejection — **website vs bot**. Every difference is a bug unless PLAN.md says otherwise.
- A booking started on one side can be finished on the other (`?code=` on the site, `/start pay_<code>` in the bot), and its status is the same in both.
- Every status change reaches the student once, in their language.

**Waiting pages update by themselves.** The owner asked why nothing updated after he confirmed a payment in admin. Every page that waits on someone else refreshes on its own: the test page while a payment is checked, "Being marked", the result page, the centre tickets after a cash payment, and the admin Today and Bookings pages when a new screenshot arrives. In the bot, the student gets a new message, and old buttons on old messages answer "this booking is closed" instead of acting.

**Money and trust**
- The amount shown is the price saved on the booking, even if Settings change later.
- The same screenshot (same file hash) used for two bookings is flagged to the admin, not blocked.
- A visitor, a student and a teacher all get 404 on a payment screenshot's URL.
- "No refunds" is shown before paying on both sides; if the site asks the student to agree and the bot doesn't, make them match.

**The exam**
- Time runs out while offline; hand in with the network down; the browser closed and reopened after time is up; the login cookie expiring during a full mock; the centre PC's 4-hour cookie.
- Listening audio fails to load; the microphone is refused; a Speaking upload fails 3 times; Writing photos from an iPhone (HEIC) on the website; a very big photo; a photo after the window (Late).
- The next student on a centre PC sees nothing of the one before.

**Content**
- The paper in use changes, or is archived, after someone booked: what they sit is decided once and shown honestly.

## Step 4: every page, one role at a time

Screenshots at 1280 and 390 wide, in Uzbek and English (into `docs/rehearsal/`, gitignored). For each round:
1. list every page, state, message and button for that role;
2. open each state for real;
3. **write every problem in the progress file before fixing anything**, sorted Broken / Wrong / Looks bad / Small;
4. fix them all, against `docs/DESIGN.md`;
5. re-run that role's journeys;
6. commit and push.

**Round A: visitor and student** — the website, the exam screens, the centre PC, the bot. Already known:
- the sample shows two Start screens in a row;
- "for all 1 parts";
- the "sample is over" card is on screen while the sample is still being sat;
- an unexpected message in the bot only says "use the buttons" — it should say what to do next at that step;
- the result page's average (see Owner decisions).

**Round B: owner** — every `/admin` page with the real data Job 2 left: Today, Bookings, Users, Sittings, Settings, Papers, the editor, Teachers.

**Round C: teacher** — the owner says the teacher pages are not good and not consistent. Rebuild them to match the admin pages exactly (same shell, `PageHeader`, `Card`, `Segmented`, table rows): Your work, the review list, the review screen, the marking queue and the marking screens.
- Marking shows the descriptors from `docs/marking.md` beside the work; Speaking is grouped 1.1 / 1.2 / 2 / 3.
- Blind in the screens **and** in the API responses.
- Check a teacher with review only, with one section, with every section; empty queues; the owner opening the same pages.

## Step 5: docs

- Move the old instruction docs into `docs/history/`: `BRIEF.md`, `brief.html`, `HANDOFF.md`, `the-paper-exam.md`, `centre-build.md`, `import-build.md`, `admin-ui.md`, `student-ui.md`, `status-report.md`. Fix links to them. Update CLAUDE.md's list.
- Bring `docs/exam-rules.md`, `docs/import-api.md` and `docs/text-to-paper-prompt.md` up to date: deleted runners, IELTS word counts, the `MOCK` directive, images on Speaking parts.
- PLAN.md: every page's "Now" is true. CLAUDE.md is true.

## Owner decisions already made

- **Result page:** the average is taken over the sections that have a score out of 75. Under it, in both languages, say that Writing is shown as a raw mark and isn't in the average until its official scoring is added. Never invent a Writing score.
- **Bot payment step:** Cancel only before the screenshot (done).
- **Part 4:** read-only SSH, the commands above only.

## Owner moments

Ask for everything at once, with exact short steps. Expected: the phone steps for journeys 3–5; the centre QR; one screenshot of the bot chat at the end; one Speaking part on this Mac with the **real** microphone (the rehearsal used a fake one).

## The end

- Tests, typecheck, lint 0, build and `npm run smoke` all pass. Every journey in PLAN §5 re-run after the fixes, and passing.
- Ask the owner to approve the deploy. Deploy (CLAUDE.md), then the visitor smoke test on live. No content, settings or test data on live.
- **Report in short plain words** — the owner reads only this:
  1. Each journey: PASS or FAIL, one line each.
  2. Bugs fixed, one line each, grouped Student / Bot / Owner / Teacher, saying which were live.
  3. What changed on the teacher pages.
  4. Owner decisions still open, each with your recommendation.
  5. Backups restorable: yes or no.
  6. The commit that is live.
