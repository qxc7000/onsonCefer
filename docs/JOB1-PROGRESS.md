# Job 1 progress

Instruction file: `JOB1-README.md` (repo root). Master plan: `docs/PLAN.md`.
Design rules: `docs/DESIGN.md`. If the session is cleared, read this file and
carry on from "Next".

Started 21 December 2026, from commit `a0753e0`.

| Part | State |
|---|---|
| 1. Docs: DESIGN.md, PLAN.md, CLAUDE.md | **done** |
| 2. The twelve bugs | **done** |
| 3. One kind of teacher | **done** |
| 4. Teachers in the work look | **done** (with item 10 of Part 2) |
| 5. The paper editor in the work look | **done** |
| 6. Cleanup | **done** |
| 7. Every page against DESIGN.md | **done** |
| 8. Checks and new tests | **done** — 442 tests, lint 0, build and smoke green |
| 9. Deploy and report | screenshots, zip and push **done**; the deploy itself is the owner's to run |

**Next:** nothing in Job 1 but the deploy. Job 2 is the rehearsal.

---

## Part 1 — done

- `docs/DESIGN.md` and `docs/PLAN.md` added from the owner's zip.
- `JOB1-README.md` at the repo root.
- `CLAUDE.md` written: what CeferMock is, that this agent built it, the route
  map per look, the folders, the main tables, the hard rules, how to deploy,
  and where the docs are. History docs (`HANDOFF.md`, `the-paper-exam.md`,
  `centre-build.md`, `status-report.md`) are marked as history, not
  instructions — they describe earlier shapes of the product and contradict
  the plan.
- `AGENTS.md` trimmed to the Next.js block plus a pointer to `CLAUDE.md`, so a
  fresh session is not told to read `centre-build.md` first.
- `docs/audit/` (the audit and its 72 screenshots) committed; it was untracked.

**Not done in this part:** `npm run smoke` is named in CLAUDE.md's deploy steps
but is written in Part 2, bug 3.

---

## Part 2 — done, bar one layout

1. **`/admin` did not crash.** It redirected to Sittings and rendered, on
   this machine and in both audit screenshots (`admin-root-en-desktop.png`,
   `admin-root-en-phone.png`). The rest of the item stands: `/admin` is now
   the **Today** page — payments to check, today's centre seats, marking
   waiting per section, and a setup checklist with a Fix link on each line.
   `homeFor("SUPERADMIN")` points at `/admin` and the old redirect page is
   gone.
2. **The feedback 500 is fixed.** `cn` lives in `src/lib/cn.ts`;
   `components/admin/ui` re-exports it for client components.
3. **`npm run smoke`** walks every route as a visitor, a student, a
   Telegram teacher and the admin, in both languages, and fails on a 500,
   on the error screen, or on a raw dictionary key. It makes its own
   sessions and deletes them. `npm run smoke -- --base=… --visitor` is the
   live-safe mode.
4. **The login card** says nothing in English any more and says its
   instructions once: the pictures on `/login`, two lines of text on the
   centre PC.
5. **`/book`** is `max-w-5xl`; the step labels wrap.
6. **`Paper.mockName`**, with a migration that backfills from the title up
   to the dash, a `MOCK` directive in the paper format, a field in the
   editor, and `mockNameOf` for papers that have neither.
7. **The profile** stacks on a phone, and `fullDate(iso, lang)` ends the
   English dates on Uzbek pages.
8. **The FAQ box** offers Ask in Telegram, which opens the bot on Help.
9. **The landing**: the hero draws the tickets screen, step 1 draws the
   bot's buttons with real prices, step 2 draws the payment step, the
   loose Questions link is a secondary button inside the Book card, and
   every count on the page comes from `spec.ts` — Speaking reads "3 parts
   · 8 questions" everywhere a student can see it.
10. **The review list** has its data (mock name, capital section name);
    the grouping and the Review button land with Part 4, which rebuilds
    that page in the work look. Doing the markup twice would be waste.
11. **Admin tabs on a phone** scroll, and the tab you are on scrolls
    itself into view.
12. **The bot menu.** Not diagnosable from this machine: the local `.env`
    has a placeholder token, so no call can reach @cefermock_bot. What
    was found by reading: the three languages were set in one unbroken
    sequence, so the first call Telegram refused took the other two with
    it, and nothing ever read the result back. The bot now sets each
    language separately, reads its own profile back at startup and logs
    what Telegram actually holds, and tells the admin chat when a command
    menu is empty. `npm run bot:profile` prints the same thing on demand,
    which is how to answer this on live in Job 3. Also: `/mytests` was
    advertised in the menu and had no handler — it answered "use the
    buttons". It works now.


---

## Parts 3 to 9 — done

**3. One kind of teacher.** A teacher is a Telegram user with a
`TeacherRole`. The two password roles are deactivated by migration and
refused by `isRole`; their rows stay, because the marks they gave are
attributed to them. `/admin/teachers/staff` and `/admin/mark/[section]`
are gone; marking is `/teach/mark/[section]`, open to the teacher whose
section it is and to the owner. The footer's Staff sign in goes to
`/staff`, which asks Teacher or Owner.

**4. Teachers in the work look.** `AdminShell` takes its sidebar as a
prop, so the owner gets Workspace plus a Teaching group and a teacher
gets only what they have. `/teach` is a "Your work" page; the review
list is grouped by mock with Draft/Live badges and a Review button
(item 10 of Part 2); the marking screen lost its own shell and keeps
its queue as a column inside the page.

**5. The editor in the work look.** Six files rebuilt from
`components/admin/ui`; `globals.css` lost 589 lines; the editor moved
into the `(panel)` group. The exam's own typography — `.ptitle .para
.plab .ce` — stays: that is the paper, not chrome.

**6. Cleanup.** `src/content/site.ts` deleted; `Submission` and
`Response` dropped with the route and loader that used them;
`Paper.archived` with Current/Archived, bulk archive and the rules
around it; 18 scratch papers archived through the admin on dev; lint
from 17 warnings to 0; `verify-papers` fixed where it compared a
Listening script the public loader deliberately drops.

**7. DESIGN.md pass.** Containers, padding, H1 sizes, a duplicated
eyebrow, three English strings in Uzbek pages, and two empty states
without an icon. The exam frame and the centre PC stay English, which
is what PLAN §3.3 asks for — raised in the report rather than decided
here.

**8. Checks.** 442 tests (was 413), typecheck clean, lint 0, build
green, `npm run smoke` all fine. New tests for `mockNameOf`,
`fullDate`, the archive rules and the student queries, every `/teach`
file checking who is there, and the retired routes being gone.

**9. Screenshots** of every changed page in `docs/audit/after/`, with a
README saying why "narrow" is 500px and why `/login` has no shot.


---

## The deploy

Pushed to `origin/main` at `6c12cec`. **The deploy script itself has not
been run** — this session may reach the server and read from it, but
running the deploy is refused, and that is not something to work around
by performing its steps by hand. It is the one step of Job 1 that
touches a machine serving real traffic, beside chinozlik.

Checked on live on 23 December before stopping, so whoever runs it
knows what they are running it against:

| | Live now |
|---|---|
| `Submission` / `Response` rows | 0 / 0 — the two tables the migration drops are empty |
| `User` | one row, `admin`, SUPERADMIN, active — so the teacher-role migration is a no-op there |
| `Paper` | 2, both drafts |
| `Sitting` | 0 |
| `cefermock.service` | active |
| Backup | `db-2026-12-23_0652.sql.gz` taken by hand before stopping, beside the nightly one |

To deploy, on the server:

```bash
ssh chinozadmin@212.47.64.88
sudo /opt/cefermock/deploy_from_github.sh
```

It pulls `main`, runs `prisma migrate deploy`, checks `nginx -t` before
reloading, and health-checks `127.0.0.1:3003`. Four migrations go with
this job:

| Migration | What it does to live |
|---|---|
| `paper_mock_name` | adds `Paper.mockName`, backfilled from each title up to the dash |
| `setting_bot_pictures` | adds `Setting.botPicturesDone`, default false |
| `one_kind_of_teacher` | deactivates any `User` whose role is not SUPERADMIN. Live has one user, the owner, so this changes nothing there |
| `archive_papers_and_drop_submissions` | adds `Paper.archived`; drops `Submission` and `Response`, both empty on live |

Afterwards, two things worth doing in the same sitting:

```bash
npm run smoke -- --base=https://cefermock.chinozlik.uz --visitor
npm run bot:profile      # on the server, where the real token is
```

The second is the answer to "why is the bot menu empty" — it prints
what Telegram actually holds for the default, `uz` and `en`. The bot
also logs the same thing at startup now, so `journalctl -u cefermock-bot`
after the restart will say it.
