# Job 1 progress

Instruction file: `JOB1-README.md` (repo root). Master plan: `docs/PLAN.md`.
Design rules: `docs/DESIGN.md`. If the session is cleared, read this file and
carry on from "Next".

Started 21 December 2026, from commit `a0753e0`.

| Part | State |
|---|---|
| 1. Docs: DESIGN.md, PLAN.md, CLAUDE.md | **done** |
| 2. The twelve bugs | **done**, except the review list's grouping (item 10), which lands with Part 4 |
| 3. One kind of teacher | not started |
| 4. Teachers in the work look | not started |
| 5. The paper editor in the work look | not started |
| 6. Cleanup | item 1 (the uncommitted work) **done**; the rest not started |
| 7. Every page against DESIGN.md | not started |
| 8. Checks and new tests | not started |
| 9. Deploy and report | not started |

**Next:** Part 3, one kind of teacher.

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
