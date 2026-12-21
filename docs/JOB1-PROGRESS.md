# Job 1 progress

Instruction file: `JOB1-README.md` (repo root). Master plan: `docs/PLAN.md`.
Design rules: `docs/DESIGN.md`. If the session is cleared, read this file and
carry on from "Next".

Started 21 December 2026, from commit `a0753e0`.

| Part | State |
|---|---|
| 1. Docs: DESIGN.md, PLAN.md, CLAUDE.md | **done** |
| 2. The twelve bugs | not started |
| 3. One kind of teacher | not started |
| 4. Teachers in the work look | not started |
| 5. The paper editor in the work look | not started |
| 6. Cleanup | not started |
| 7. Every page against DESIGN.md | not started |
| 8. Checks and new tests | not started |
| 9. Deploy and report | not started |

**Next:** Part 2, bug 1 — `/admin` crashes, then build the Today page.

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
