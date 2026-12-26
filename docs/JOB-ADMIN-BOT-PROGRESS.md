# Job: the admin and the bot — progress

Started 26 Dec 2026, at commit `34ae859`.
If a session is cleared, the owner says "Continue the admin and bot job". Read
this file and carry on from the first **next** below.

**Job 2 stopped here**, as `docs/blueprints/08-job-admin-bot.md` says. Its last
steps — the journeys on the owner's phone — are re-run in Phase 6. What Job 2
proved and the fourteen bugs it fixed are in `docs/JOB2-PROGRESS.md`; nothing
there is repeated here.

---

## Where it stands

| Phase | State |
|---|---|
| 1 — what breaks or leaks today | **done** |
| 2 — the shared pieces | **done** |
| 3 — the admin | **next** |
| 4 — the bot | not started |
| 5 — the website, where booking needs it | not started |
| 6 — prove it | not started |
| 7 — docs | not started |

## Phase 1

| # | Item | State |
|---|---|---|
| 1 | Bot buttons in rows (07 B1) | **done** — rows, `grid()`, the shapes tested; B2 folded in (the welcome photo carries the menu) |
| 2 | Bot ground rules (02 §1) | **done** — private chats only, presses checked against their step and message, `oldButton` toast, not-modified ignored, one message per problem |
| 3 | Escape everything a person typed (07 B13, 01 §C7) | **done** — name, username, phone, reject reason, address, paper title; 7 tests |
| 4 | Server actions return `{ ok, error }` (05-admin-pages A1) | **done** — admin actions answer instead of throwing, and A2's honest toast with them. Proved on a production build: the owner reads "Seats must be between 1 and 50." |
| 5 | Uploads over 1 MB (03 §7.0) | **done** — `serverActions.bodySizeLimit: 25mb` (it lives under `experimental` in 16.4); the browser-side resize is the `ImageUpload` piece in phase 2 |
| 6 | Candidate files behind `/api/work` (06 B1) | **done** — owner, the teacher who holds that section, or the student whose work it is; `private, no-store`; every refusal a 404. Exam files stay on `/api/media` |
| 7 | The booking rules (01 §C, 07 §2) | **done** — slot lock, `heldFrom`, hold ends at the test time, refused bookings expire, seats held for the test's length, one booking per student per time, booking closes early, no double-selling a paid test. 13 new tests |
| 8 | The outbox (03 §5) | **done** — `Outbox` table with a dedupe key, written beside the change it announces; the bot sends every 15 s and backs off 1/5/15/60/360 min; a blocked student stops at once and the owner is told. Admin's Resend is phase 3 |

## Phase 2: the shared pieces

| Piece | State |
|---|---|
| `testLabel()` | **done** — five namings became one; the admin chat reads English |
| `nextStep()` | **done** — four disagreeing answers became one; 14 tests |
| `takeScreenshot()` | **done** — one intake for site and bot, named refusals, "which booking?", late payment kept |
| `say()` (the outbox) | **done** in phase 1 |
| `statusOf(code)` | **done** — every real state, with the reason; plus `cancelBooking` for the site (Z3) |
| `studentName()` | **done** — 5 tests |
| `useAction()` / `ActionResult` | **done** |
| `usePoll()` | **done** — stops while the tab is hidden |
| `ImageUpload` | **done** — shrinks to 2000px JPEG in the browser, refuses HEIC by name |
| `impactOf()` | with Settings, in phase 3 |
| `openSlots()` with full times and lengths | **done** in phase 1 |
| `overall()` through `levelFor75` | **done** |
| Dates through `dates.ts`, with a grep test | **done** |

## Found, not in this job

- **`/teach/*` server actions still throw their messages** (`teach/mark/[section]/actions.ts`,
  `teach/review/actions.ts`). The same A1 bug: on live a teacher would read Next's generic
  render error instead of "That work is no longer in the queue." The teacher round is the
  next job, and `ActionResult` is ready for it.

## Owner moments

| # | What | State |
|---|---|---|
| 1 | The phone steps for the journeys (Phase 6) | not yet |
| 2 | BotFather: pictures and `/setjoingroups`, both bots | not yet |
| 3 | Revoke the old live bot token | not yet |
| 4 | Live Settings after the deploy | not yet |

## Decisions still open (for the report)

- "Bring your ID" (01 §D8) — text stays until the owner confirms it is a real rule.
- The Writing 0–75 conversion, and Task 2 out of 5 or 6 (06b).
- How long old payment screenshots are kept (03 §8.6).
- The centre PC and the exam screens (03 §7.1–7.17, 01 §D4) — the student round.
