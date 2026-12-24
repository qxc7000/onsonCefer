# Job 2 progress

Full rehearsal on the Mac. Update after every part.
If a session is cleared, read this and carry on from the first **next** below.

---

## Part 0: setup — **in progress** (waiting on Owner moment 1)

| Step | State |
|---|---|
| Local `.env` points at the test bot, never @cefermock_bot | **done** — `TELEGRAM_BOT_USERNAME=onsoncefer_test_bot` |
| `ADMIN_CHAT_ID` added (8858978653) | **done** |
| Test bot token pasted by the owner | **waiting — Owner moment 1** |
| Owner logs in to local admin once | **waiting — Owner moment 1** |
| Dev settings through the admin (card, times, seats) | next |
| Dev content (Mock 1 published + in use, 4 samples published) | next |
| `DEV_TIME_SCALE` | next |
| Dev server + bot running, `/start` answers | next |

Notes:
- The local token was already a placeholder (`000000…`), so the live bot was
  never at risk from this machine.
- `ADMIN_CHAT_ID` was missing from local `.env` entirely; added.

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

## Part 2: result page `/results/[id]` — not started

Confirmed missing: there is no `src/app/results` route.

## Part 3: the eight journeys — not started

| # | Journey | Result |
|---|---|---|
| 1 | Visitor → sample | — |
| 2 | Online student, website | — |
| 3 | Centre student, bot only | — |
| 4 | Cash walk-in | — |
| 5 | Rejected payment | — |
| 6 | Mistakes | — |
| 7 | Teacher | — |
| 8 | Owner's day | — |

## Part 4: backup restore — not started

## Part 5: checks — not started

## Part 6: deploy and report — not started

---

## Bugs found

(none yet)

## Owner moments

| # | What | State |
|---|---|---|
| 1 | Test bot token + log in to local admin | **asked** |
| 2 | QR login on the phone (journey 2) | not yet |
| 3 | Book in the bot on the phone (journey 3) | not yet |
| 4 | QR login at `/centre` (journey 3) | not yet |
| 5 | One screenshot of the test bot chat | not yet |
