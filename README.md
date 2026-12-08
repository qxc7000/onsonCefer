# onsonCefer

Mock tests for the Uzbek national multilevel English exam and IELTS Academic.
A candidate sits a timed paper in the browser and is scored.

**Paused, December 2026.** See *Why this stopped* below before picking it up.

---

## Why this stopped

The multilevel exam is **sat on paper, not on a computer**. That was not
known when this was started, and it undercuts the product: practising a
paper exam on a screen is worth less than practising a computer exam on a
screen, because the thing being rehearsed is no longer the thing being sat.

IELTS *is* computer-delivered, but it is a smaller market locally and an
established one — examy.me already sells it, with 22 tests.

So the platform is not wrong, and neither is the code. The market
assumption was. If multilevel moves to computer delivery, or if a paper-first
market turns out to want screen practice anyway, this is worth restarting —
the engine is finished and correct.

---

## What works

- **The exam engine.** Both exams, four sections each, with the real rules:
  part counts, question counts, durations, how many times a recording plays,
  the ten-minute transfer phase, free movement in Reading, one-way Speaking.
  All of it from `src/lib/exam/spec.ts`, which is the only place such a
  number may live.
- **A deterministic validator** that alone decides whether a paper may be
  published.
- **The candidate site** and all four runners.
- **An admin panel of two screens** — a library of papers, and an editor
  where a paper is written on the page it will be sat on.
- **A machine API** — create, read back, replace and delete papers, upload
  audio and images. Token-guarded, and cannot publish by design.
- **A book reader** that finds which pages of an IELTS PDF hold which
  section of which test.

## What does not

- **There is no content.** No published paper of any section. That was
  always the hard part and it stayed the hard part.
- No student accounts, no payments, no deployment.
- The import pipeline stops after finding where things are: nothing extracts
  a paper from a PDF yet.
- The book reader is IELTS-only. A multilevel booklet is written differently
  — `Sub-Test 1: Listening`, questions restarting at 1 each section — and
  would get its own reader.
- **There is no essay grader.** An earlier version of this file claimed one
  existed "in scripts". It does not, and nothing like it appears anywhere in
  the history. Writing and Speaking are stored unmarked, as the runners say.

## Two shapes that are wrong for the multilevel exam

Found by checking `spec.ts` against real UZBMB marking material, and **not
yet fixed** — fixing them changes what a paper is, so it is a decision rather
than a correction.

- **Speaking is defined as 3 parts.** That is IELTS's shape. The multilevel
  exam has **4 stages (1.1, 1.2, 2, 3) covering 8 questions**, each question
  recorded separately, and is marked as four scores — 5 + 5 + 5 + 6 = 21.
  `SpeakingRunner` records one take per part, so it currently produces three
  files where the marking scheme expects eight.
- **Writing is defined as 2 parts.** The multilevel exam has 2 parts holding
  **3 tasks**, marked as three scores.

Neither exam's Writing or Speaking carries a band table, which was right
while no conversion was known. The multilevel conversion is now known
(raw → percentage → CEFR, in half points) and would need adding.

---

## Running it

```bash
npm install
npm run db:migrate     # Postgres 16; see .env.example
npm run dev            # http://localhost:3000, panel at /admin
```

Useful scripts:

```bash
npm test               # 203 tests, no database needed
npm run test:watch     # the same, on change
npm run verify         # every stored paper against its section's rules
npm run inventory      # what is in the database
npm run scan book.pdf  # what is in an IELTS PDF, and where
npm run db:wipe        # clear it
```

## What the tests cover

Pure logic only — no database, no DOM, no filesystem — so `npm test` runs
anywhere in under a second.

| | |
|---|---|
| `exam/spec` | every section's shape; band tables checked for gaps and overlaps |
| `exam/validate` | a correct paper for all eight exam/section combinations comes back clean, then every rule broken one at a time |
| `exam/grade` | all four question kinds, blank answers, the marking rules for gaps |
| `exam/parse` + `exam/serialise` | round-tripped against each other: a paper written out, read back, and compared field by field |
| `exam/words` | the count the browser and the server must agree on |
| `media-id` | including path traversal, which the pattern exists to stop |
| `import/auth` | an unset secret denying everything, and near-miss tokens |
| `admin/password` | an unset password throwing rather than failing open |

**Not covered**, and honestly so: everything under `db/`, `admin/actions.ts`,
`admin/library.ts` and `admin/session.ts` (all need a database),
`media.ts` and `scan/pdf.ts` (filesystem and poppler), `scan/ielts.ts`
(needs a parsed PDF document), and every React component.

## Reading the code

| | |
|---|---|
| `docs/exam-rules.md` | how each section behaves, and which file enforces it |
| `docs/import-api.md` | the contract for putting a paper in from outside |
| `src/lib/exam/spec.ts` | the single source of truth for every exam shape |
| `src/lib/exam/validate.ts` | the only thing that decides if a paper can go live |

---

## Two rules that outlived everything else

**Nothing a machine produced reaches a candidate unseen.** Every route in,
including the API, creates a draft. Publishing is a person pressing Publish.

**No exam content is copied from Cambridge IELTS books, official UZBMB
sample papers, or commercial prep books.** `reference/` holds such material
for layout reference only and is gitignored. This was asked for repeatedly
and declined every time; it is the reason the catalogue is empty, and it was
still the right call.
