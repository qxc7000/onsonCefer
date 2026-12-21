# Job 1: fix, clean up, make everything consistent

This comes from your audit (docs/audit/AUDIT.md) plus a review of all 72 screenshots.

**Before you start:**
- Read `DESIGN.md` (in this zip) and your audit.
- Keep `docs/JOB1-PROGRESS.md` updated after each part: done / in progress / next.
- If your memory gets full, the owner will `/clear` and say "Continue JOB1-README.md". Read the progress file and carry on.
- **Commit after every part.** Don't deploy until part 9.

**Decided, don't ask:**
- Teachers are Telegram users only.
- Scratch papers are archived, not deleted.
- Nothing about content, prices or the booking rules changes in this job.

---

## Part 1: make every future session start right

A fresh session thought "someone else" built Parts 4–10. That must not happen again.

- Put `DESIGN.md` at `docs/DESIGN.md`, and `PLAN.md` at `docs/PLAN.md`.
  - **PLAN.md is the master plan:** every page, flow, message and job. Job 1 is its first job.
  - Whenever a page changes, update its entry in PLAN.md in the same commit.
- **Rewrite `CLAUDE.md`** (short, under about 120 lines):
  1. what CeferMock is, in 3 lines
  2. "All of this was built in earlier sessions of this same agent; follow docs/DESIGN.md before any UI change"
  3. a map of the app: routes per look, main folders, the main tables, from your audit
  4. the hard rules:
     - never copy exam content, never use `reference/`
     - never invent prices or facts
     - every student string in dict.ts; dates via dates.ts
     - secrets only in `.env`
     - no Mac voices on live
     - the server re-grades answers
  5. how to deploy
  6. where the docs are: `docs/PLAN.md` (read first), `docs/DESIGN.md`, `docs/audit/AUDIT.md`, `content/mock-1/SOURCES.md`

## Part 2: bugs

Fix each one at its cause, and add a test where it can be tested.

1. **`/admin` crashes** (shows "Something went wrong", desktop and phone; shots `admin-root-en-desktop.png`). Find and fix it, then make `/admin` the **Today** page from PLAN.md §3.5:
   - payments to check
   - today's centre bookings (time, name, test)
   - marking waiting per section
   - a **setup checklist** with a link to fix each item: card set, centre times set, a teacher per section, a published mock, a published sample, bot pictures (owner ticks this last one by hand)
2. **`/admin/papers/[id]/feedback` returns 500**: `cn()` from a client file is called in a server component. Move `cn` to a server-safe file (for example `src/lib/cn.ts`), re-export it from `admin/ui`, and use the plain import in server files.
3. **Smoke test, so this class of bug can't hide again.** Add `npm run smoke`:
   - It runs against the dev server and visits every route as a visitor, a student, a Telegram teacher and the admin, in `uz` and `en`.
   - It fails on any 500, on the error screen's text, or on a raw dictionary key.
   - Use test sessions it creates itself.
   - Run it before every deploy (add that step to the deploy notes in CLAUDE.md).
4. **Login card** (`login-uz-desktop.png`):
   - Inside the card, the two steps "Scan with your phone camera / Tap Start, then Yes, log me in" are English on the Uzbek page.
   - The same instructions also appear twice: in the card and in the LoginHelp pictures below it.
   - **Fix, on `/login`:** the card shows the title, intro, QR, "Telegram is on this device?" and the status line only. The three LoginHelp pictures are the only instructions.
   - **Fix, on the centre PC** (no LoginHelp there): keep the two text steps, from dict.ts.
   - Every string in TelegramLogin comes from dict.ts.
5. **`/book` is squeezed** (`book-uz-desktop.png`): the main column is about 380 px wide.
   - Use a `max-w-5xl` container. The main column should be about 640 px next to the 300 px summary.
   - Step labels wrap instead of truncating ("Ma'lumotlarin…").
   - Shorten the Uzbek step label to "Maʼlumotlar".
6. **Names repeat** everywhere a test is listed (`/tests`, `/book`, bot lists, profile, admin bookings):
   - "Full mock · Full mock", "Listening · Mock 1 — Listening", and a full-mock row titled "Full mock".
   - **Fix:** give each paper a `mockName` ("Mock 1"). Add a field filled in the editor and import (`MOCK Mock 1`). For existing papers, derive it from the title up to " — ".
   - Student pages and the bot show **"Mock 1"** with the section as its label. The full mock row is "Mock 1" under the "Full mock" heading.
   - BookingFlow's TestPicker shows `t.kind[kind]` as the bold title and `mockName` as the grey part.
7. **Profile on a phone** (`profile-en-phone.png`): the name is cut to "Sardo…" and the details squeeze into a thin column.
   - Stack it: avatar, then the name (wraps), then the @username and the "since" line, then Log out as a full-width outline button.
   - **The "since" date is English on the Uzbek page** (`profile-uz-desktop.png`: "12 December 2026 dan beri"). Add `fullDate(iso, lang)` to dates.ts (uz "12-dekabr 2026", en "12 December 2026") and use it. Search student pages for any other `toLocale*` or `Intl` dates and switch them too.
8. **FAQ's last box** says "Something else? Ask us on Telegram." but its button says "Book a test". Make the button "Ask in Telegram" (dict.ts), linking to `t.me/<bot>?start=help`. The bot opens Help with the "Write to us" button.
9. **The landing hero** still shows the old centre screen ("Hi, Aziz — which mock are you taking today?" with a menu). That menu no longer exists. Redraw the mini screen to show today's real flow: the TicketsScreen style, "Hi, Aziz — your tests today", Full mock · Mock 1 with its four section tickets, one marked done and one "Start". Same size and style as now.
9b. **Landing, "How it works"**: two of the four step pictures show the wrong thing.
   - Step 1 ("Book on the site or in the bot") shows a free-text chat ("Hi! Aziz Karimov. Full mock on Saturday, please."). Booking is buttons now. Redraw it as the bot's button flow: a "📝 Which test?" bubble with three button rows (Full mock · 80 000 so'm, Listening · 20 000 so'm, …), one picked.
   - Step 2 ("Pay and send the screenshot") shows the QR login ("Logged in as Aziz"). Redraw it as the payment step: a dark card-number block, a screenshot thumbnail, and "⏳ Checking payment".
   - Steps 3 and 4 are right.
9c. **Landing, "Book a test" section**: a lone "Questions" link floats centred under the card. Remove it, or make it a normal secondary button inside the card ("Questions?" → /faq).
9d. **Speaking is counted two different ways**: the landing card says "Parts 1.1, 1.2, 2, 3 · Questions 8", while /tests, /book and the test page say "8 parts".
   - Use one way everywhere a student sees it: **"3 parts · 8 questions"** in the exam's own terms (1.1, 1.2, 2, 3), read from spec.ts.
   - The internal "8 parts" stays internal (editor and review only).
   - Check Writing the same way ("3 tasks", which is right) and Listening/Reading ("6 parts · 35 questions", "5 parts · 35 questions").
10. **Teacher review list** (`teach-review-en-desktop.png`):
    - group it by mock ("Mock 1", "Free sample"), with the four sections under each
    - label: "Listening · 0 of 6 parts reviewed · Draft" (plural rule, capital section)
    - button: "Review", not "Start"
11. **Admin on a phone:** the top tabs are cut off ("Settings" hidden). Make them scroll sideways, with the active tab scrolled into view.
12. **Bot menu and description aren't showing** (audit §9), although `setMyCommands` / `setMyDescription` are supposed to run at startup.
    - On live, check with `getMyCommands` / `getMyDescription` for `uz`, `en` and the default.
    - Find out why they aren't set, fix it, and log the result at startup (no token in logs).

## Part 3: one kind of teacher

The audit found two systems: staff teachers (password, `/admin/mark`) and Telegram teachers (`TeacherRole`, `/teach`). `Mark` is empty on both machines, so nothing is lost by merging.

- **Teachers are Telegram users with a `TeacherRole`.** That's the only kind.
- **Remove the staff teacher roles** (`WRITING_TEACHER`, `SPEAKING_TEACHER`) and the `/admin/teachers/staff` page.
  - Staff `User` rows that only had those roles: disable them (keep the rows; they're in the audit log).
  - The only password login left is the owner's admin login.
- Marking moves to `/teach/mark/[section]`. The owner can open it too, from admin.
- **"Staff sign in" in the footer** goes to a small `/staff` page in the student look with two choices:
  - **"Teacher"**: "Log in with Telegram" → `/login?next=/teach`
  - **"Admin"**: "Password" → `/admin/login`

## Part 4: teachers work in the work look

Now: `/teach` is in the student look, and one click later the marking page is in the work look (shots `teach-en-desktop.png`, `admin-mark-writing-en-desktop.png`).

- **All of `/teach/*` renders inside the same panel shell as `/admin`.**
  - A teacher's sidebar shows only what they have: **Review tests**, **Mark Listening / Reading / Writing / Speaking** (their sections), with a count badge for waiting work. At the bottom: their name and Log out.
  - The owner's admin sidebar gets a **Teaching** group with the same items.
- **`/teach`** (home) becomes a short "Your work" page in the work look: one card per item with its count, and an empty state when there's nothing to do.
- **Review pages** (list and runner) move into the work look as well. The reviewed paper keeps the exam-screen look inside the page, as the admin "as candidate" preview does.
- **AccountMenu:** a teacher's "Teacher area" link goes to `/teach`.

## Part 5: the paper editor uses the work look

Six files still use the old CSS classes: `Library`, `NewPaper`, `AttachFile`, `editor/Editor`, `editor/Sections`, `editor/Question`.

- Rebuild their markup with `@/components/admin/ui`, the same way the other admin pages are built.
- **Same behaviour.** The keyboard shortcuts, autosave and validation messages must all still work.
- Then **delete the old classes from `globals.css`**, and check that nothing else used them (grep plus the smoke test).
- Screenshot the editor before and after, at 1280 and 390. It must look like the Bookings and Settings pages.

## Part 6: cleanup

1. **Uncommitted work** (`src/lib/online/`, `OnlineRunner.tsx`, `admin/actions.ts`). Read it.
   - If it's a finished, sound change and the tests pass: commit it, saying what it is.
   - Otherwise: move it to a branch `leftover-2026-12-18`, so nothing is lost, and say what it was in one line.
2. **Delete `src/content/site.ts`** (dead, still holds `[PLACEHOLDER]` strings).
3. **Drop the dead `Submission` and `Response` tables** with a migration. First check that nothing reads or writes them.
4. **Archive:**
   - Add `archived` to `Paper`. The admin Papers list hides archived papers by default, with an "Archived" filter.
   - Bulk select → **Archive** / **Unarchive**.
   - An archived paper can't be published, in use, a sample, or out for review.
   - **Archive every paper except** the four Mock 1 papers and the four Free sample papers. Do it **through the admin**, on dev now and on live in Job 3.
5. **Lint:** clear the 17 lint warnings.

## Part 7: check every student page against DESIGN.md

Go through every student-look page, in Uzbek and English, at 1280 and 390 wide, and fix anything that breaks the rules:
- containers, heading sizes and spacing
- one primary button per screen
- empty states
- names
- dates
- hard-coded English
- anything cut off on a phone

Do the same for the work look. List what you changed.

## Part 8: checks

- Tests, typecheck, lint (0 warnings), build, and `npm run smoke` all pass, on dev.
- **New tests for:**
  - the `mockName` fallback
  - `fullDate` in both languages
  - archived papers being refused everywhere
  - teacher role checks on every `/teach` route
  - no `/admin/teachers/staff`

## Part 9: deploy and report

1. Deploy. Run `npm run smoke` against live as a visitor only (no test sessions on live).
2. Take screenshots of every changed page (1280 and 390, uz and en) into `docs/audit/after/`. Zip `docs/audit/after` plus `docs/JOB1-PROGRESS.md` to `~/Downloads/job1-after.zip`.
3. **Report in short plain words:**
   - what changed
   - what was in the uncommitted work
   - why the bot menu wasn't showing
   - anything you couldn't do
