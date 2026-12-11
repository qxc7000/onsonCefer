# onsonCefer

An exam platform for the Uzbek national multilevel English exam.

**Changing direction, December 2026.** It was built to deliver mock exams in
a browser. It is becoming the thing that **administers and marks a paper
exam**. Read *Why it changed* before touching anything, then
[the-paper-exam.md](docs/the-paper-exam.md) for the new shape.

The new direction is **designed, not built.** Everything described under
*What works* is the old product, and almost all of it survives.

---

## Why it changed

The multilevel exam is **sat on paper, not on a computer**. That was not
known when this was started, and it undercut the product: practising a paper
exam on a screen rehearses the wrong thing. IELTS *is* computer-delivered,
but it is a smaller market locally and already served — examy.me sells it
with 22 tests.

So rather than deliver an exam, the platform moves to where the exam actually
is:

```
candidates sit it ON PAPER, in one 2h45m session
Speaking is sat separately, at a computer
answer sheets are photographed and uploaded
Reading + Listening   marked automatically
Writing + Speaking    marked by human examiners
```

**That deletes the problem that stopped it.** The old plan needed dozens of
original papers and refused to copy any — which is why the catalogue is
empty. In the new shape the papers come from whoever runs the exam, so no
content has to be written here at all.

The code was never the thing that was wrong. The market assumption was.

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

## The two wrong shapes, now fixed

`spec.ts` carried IELTS's shape for two multilevel sections. Checking it
against real UZBMB marking material found both, and both are now corrected —
the decision was to model Speaking as **8 parts, one recording each**, with
the marking screen grouping them back into the official four stages.

| | Was | Is |
|---|---|---|
| Speaking | 3 parts | **8 parts** · 4 stages · 5 + 5 + 5 + 6 = 21 marks |
| Writing | 2 parts, no tasks | **3 tasks** · 1.1, 1.2 and 2 |

Speaking parts now carry **pictures** — two on each of parts 4–6, one on
part 7 — and part 8 carries the **for/against lists** its motion is argued
from. The validator checks every multilevel Speaking part against the
published times, picture count and lists, and checks each Writing task's
`WORDS` against the length that task asks for.

**Scoring.** Every section reports out of 75. Speaking uses UZBMB's published
lookup — not a formula, and never interpolated. Listening and Reading are
interpolated inside UZBMB's four bands and are labelled approximate wherever
they appear, because the real exam uses a Rasch model. **Writing has no
conversion**: the official criteria for the three-task format have not been
supplied, so `writingScore75` returns null and a result shows the raw mark
and says so. No band is invented anywhere.

Full scales and the raw-to-percentage table:
**[docs/marking.md](docs/marking.md)**.

## Running it

```bash
npm install
npm run db:migrate     # Postgres 16; see .env.example
npm run dev            # http://localhost:3000, panel at /admin
```

Useful scripts:

```bash
npm test               # 206 tests, no database needed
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

Start with the first two if you are picking this up cold.

| | |
|---|---|
| `docs/centre-build.md` | **the live plan** — what is being built now, and in what order |
| `docs/import-build.md` | building a paper out of a PDF or photographs, and the review it must pass |
| `docs/HANDOFF.md` | **everything, for someone picking this up cold** |
| `docs/the-paper-exam.md` | the direction change that led here. Narrowed by `centre-build.md`: only Writing is on paper now |
| `docs/marking.md` | **how the exam is really marked** — the level-anchored scales, and where `spec.ts` has the wrong shape |
| `docs/exam-rules.md` | how each section behaves, and which file enforces it |
| `docs/import-api.md` | the contract for putting a paper in from outside |
| `docs/text-to-paper-prompt.md` | the paper format, as a prompt for any model |
| `docs/BRIEF.md` | the brief the admin panel was designed against. Largely historical — the question it asks has been answered |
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
