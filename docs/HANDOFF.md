# onsonCefer — complete handoff

Written for an AI picking this up with no prior context. Everything you need
is here or linked from here. Read the first two sections before touching
anything.

State at time of writing: **23 commits, clean tree, no git remote, 206 tests
passing.**

---

## 1. What this is

An exam platform for the **Uzbek national multilevel English exam** (UZBMB,
graded against CEFR). It also models IELTS Academic, which was the original
second target.

The codebase contains a complete, tested exam engine: it knows the exact shape
of every section of both exams, validates whether a paper is well-formed,
marks the countable sections, and provides both a human editor and a machine
API for getting papers in.

**It has no content.** Zero published papers. That is deliberate and
explained in section 10.

---

## 2. The direction change — read this before anything else

It was built to **deliver** mock exams in a browser. That assumption was
wrong:

> **The multilevel exam is sat on paper, not on a computer.**

Practising a paper exam on a screen rehearses the wrong thing. IELTS *is*
computer-delivered but is a smaller local market, already served by
examy.me with 22 tests.

So the product changed. The platform is becoming **the thing that
administers and marks a paper exam**, not the thing that delivers one.

```
candidates sit it ON PAPER, one 2h45m session
Speaking is sat SEPARATELY, at a computer
answer sheets are photographed and uploaded
Reading + Listening   marked automatically
Writing + Speaking    marked by human examiners
```

**This change is designed, not built.** Everything described in sections 4–9
is the old product, and most of it survives unchanged. The new marking side
does not exist at all.

Full design: **[the-paper-exam.md](the-paper-exam.md)**.

**Why this matters commercially:** the old plan needed dozens of original
papers and refused to copy any, which is why the catalogue is empty. In the
new shape **the papers come from whoever runs the exam**, so no content has
to be written here.

---

## 3. Running it

```bash
npm install
npm run db:migrate     # PostgreSQL 16, see .env.example
npm run dev            # localhost:3000, panel at /admin
```

```bash
npm test               # 206 tests, no database needed, <1s
npm run test:watch
npm run verify         # stored papers against their section's rules
npm run verify:parse   # round-trip authored papers
npm run verify:media   # byte ranges, path-traversal ids
npm run inventory      # what is actually in the database
npm run scan book.pdf  # what is in an IELTS PDF, and where
npm run db:wipe
```

Environment: `ADMIN_PASSWORD`, `IMPORT_TOKEN` (≥24 chars), `DATABASE_URL`.

Stack: Next.js 16.4.6 (App Router, Turbopack), React 19.3, TypeScript,
Tailwind 4, PostgreSQL 16, **Prisma pinned at 7.10.1** (8 is an RC that
rejects the migrate workflow). `cacheComponents` is off in `next.config.ts`
deliberately — it broke `dynamicParams`, `force-dynamic`, and uncached reads,
and a Suspense boundary turns a real 404 into a soft one.

---

## 4. The spine — three rules the architecture rests on

**`src/lib/exam/spec.ts` is the only place a part count, question count or
duration may live.** Those were once constants inside the validator, which
was the multilevel Reading paper hardcoded. Two exams × four sections is
eight shapes, so shape became data. **The same number anywhere else is a
bug.**

**`src/lib/exam/validate.ts` alone decides whether a paper may be published.**
Plain deterministic code, not a model. Same input, same verdict, always.
Publishing is refused in the save path, not merely in the interface.

**Nothing a machine produced reaches a candidate unseen.** Every route in,
including the API, creates a draft. Publishing is a person pressing Publish.
There is no API route that publishes and no flag that enables it.

### The exam shapes, as `spec.ts` currently holds them

| | Parts | Questions | Time |
|---|---|---|---|
| **Multilevel** Listening | 6 | 35 | 35 min + 10 transfer, audio plays **twice** |
| **Multilevel** Reading | 5 | 35 | 60 min |
| **Multilevel** Writing | 2 | 0 | 60 min |
| **Multilevel** Speaking | 3 | 0 | 15 min |
| **IELTS** Listening | 4 | 40 | 30 min + 10 transfer, audio plays **once** |
| **IELTS** Reading | 3 | 40 | 60 min |
| **IELTS** Writing | 2 | 0 | 60 min |
| **IELTS** Speaking | 3 | 0 | 14 min |

**Two of those are wrong.** See section 9.

Question totals are checked **per paper, not per part** — IELTS Reading's 40
may split 13/13/14 across three passages or any other way.

---

## 5. File map

```
src/lib/exam/            4,377 lines of lib total
  spec.ts        the authority on every shape, duration,
                 band table, and True/False wording
  validate.ts    the only thing that decides publishability
  types.ts       Question kinds, Paper/Part/Paragraph shapes
  parse.ts       reads a whole paper from one block of text
  serialise.ts   writes it back out — round-trips with parse.ts
  grade.ts       marks Reading and Listening from an answer sheet
  words.ts       word counting, shared by browser and server
  paths.ts       builds /test/<exam>/<skill>/<slug> URLs

src/lib/db/      Prisma access. papers, submissions, write, map, admin
src/lib/admin/   actions, library, session (Edge-safe), password (node:crypto)
src/lib/import/  auth (bearer token), paper (importPaperText/replacePaperText)
src/lib/scan/    pdf.ts (poppler), ielts.ts (IELTS book structure patterns)
src/lib/media-id.ts   pure id validation — no filesystem, browser-safe
src/lib/media.ts      disk storage, byte ranges

src/components/  6,297 lines
  PaperRunner.tsx     Reading + Listening, marked in browser
  WritingRunner.tsx   two tasks, one hour, tabs not forced order
  SpeakingRunner.tsx  one-way stage machine, one take per part
  exam/AudioPart.tsx  counts plays, refuses once spent, no seek bar
  exam/SpeakerTest.tsx, exam/shell.tsx
  admin/Library.tsx, NewPaper.tsx, AttachFile.tsx, Editable.tsx
  admin/editor/Editor.tsx, Question.tsx, Sections.tsx, Field.tsx

src/app/         1,520 lines
  /test/[exam]/[skill]/[slug]        candidate site
  /account, /account/submissions/[id], /faq
  /admin                             the library (screen 1)
  /admin/papers/[id]                 the editor (screen 2)
  /admin/papers/[id]/as-candidate    preview through the real runner
  /admin/login
  /admin/tests, /admin/papers, /admin/media, /admin/submissions
      ← redirect stubs from the old 12-screen panel

src/app/api/
  POST /api/import          create a paper from text
  GET/PUT/DELETE /api/papers/[id]
  GET /api/papers           everything stored
  GET/POST /api/media       upload, list
  GET /api/media/[id]       serves bytes, answers Range requests
  POST /api/admin/upload    browser upload
  POST /api/submissions

src/content/{reading,listening,writing,speaking}/index.ts
  EMPTY arrays. a seed path for authored papers —
  `npm run db:seed` replaces by slug. unused.
src/content/faq.ts          FAQ answers computed from the database

scripts/   inventory, scan, verify-papers, verify-parse, verify-media, wipe
```

---

## 6. Data model

```
enum Skill, Exam, Layout, QuestionKind, TfAnswer, TfVariant

Paper       title, slug, summary, minutes, exam, skill, published
 └ Part     number, instruction, passage title, intro, layout
            + audio (Listening), wordTarget/imageId (Writing),
              prep/speakSeconds (Speaking) — null elsewhere
    ├ Paragraph    text, optional label. `{n}` marks an inline gap
    ├ MatchOption  letter + text
    └ Group        one instruction block
       └ Question  number, kind, answer key

Submission + Response   what a candidate produced. anonymous —
                        there is no student auth. the id is the
                        only way back to it.
MediaName               the filename a media id was uploaded under,
                        because the id must stay a fixed safe shape
```

One `Paper` model covers all four sections. Section-specific columns sit on
`Part` and are null elsewhere, rather than four near-identical tables.

**Audio lives on disk, not in Postgres** — one Listening section is 5–15 MB.
The media route answers byte ranges; without a 206 response an `<audio>`
element cannot show duration or resume reliably.

### The four question kinds

```
choice     prompt + options, answer is a zero-based index
trueFalse  statement, answer true/false/noInfo
           variant "views" prints Yes/No/Not Given (IELTS only)
match      label + letter. a letter may be used once per part,
           and the list must hold MORE options than questions
gap        either a sentence containing {14}, or no sentence —
           in which case {14} sits inside the passage text.
           carries every accepted answer and an optional maxWords
```

### What the engine cannot represent

```
an image inside a READING passage   → diagram-label completion impossible
tables and flow charts              → flat paragraphs only
a glossary box under a passage
```

Real IELTS papers use the first two. Pick passages that avoid them, or build
support first.

---

## 7. How content gets in

Both routes end at the same `paperCreateData` in `src/lib/db/write.ts`, and
both create a **draft**.

**1. By hand.** `/admin` → New paper → pick exam and section → the right
number of parts is created from `spec.ts`, so it is never the wrong shape.
Then the editor at `/admin/papers/[id]` — the exam laid out as the candidate
sees it, edited in place, saving on blur. Forms were tried first and meant
roughly 180 fields.

**2. By machine.** `POST /api/import`, bearer token, paper as plain text.
See **[import-api.md](import-api.md)** for the contract and
**[text-to-paper-prompt.md](text-to-paper-prompt.md)** for a 177-line reusable
prompt that converts prose into the format.

Three API behaviours that shape what an interface can assume:

```
the id never changes on replace       a handed-out URL stays valid
a failed PUT changes NOTHING          the replacement is parsed and
                                      validated in full first
a LIVE paper returns 409 to PUT/DELETE  a machine may not alter a
                                        paper someone might be sitting
```

### The planned machine pipeline

From [BRIEF.md](BRIEF.md) §7, with current status:

```
1  index a PDF              ✅ BUILT — npm run scan
                               16/16 sections from a real
                               Cambridge book in 3 seconds
2  operator chooses         ❌ nothing consumes the map
3  read the text            🟡 extracts text; REFUSES image-only
                               PDFs rather than OCR-guessing
4  a local model structures ❌ prompt written, nothing wired
   it into the format          ← the ONLY step where a model judges
5  submit to the validator  ✅ BUILT
6  drafts appear for review ✅ BUILT
7  speech model checks that ❌
   listening answers are
   actually spoken
```

**Two rules govern all of it:**

1. Everything a machine produces lands as a draft.
2. **No model ever judges another model's output.** Only the validator
   decides, and it is deterministic. Without a fixed point, models revise
   each other indefinitely and converge on nothing.

On rejection the model may retry twice, and **each attempt must have fewer
errors than the last or it stops.** Models run locally, open weights only.

---

## 8. Tests

```
206 tests, 9 files, under a second, no database

validate.test.ts   62   a correct paper for all EIGHT exam/section
                        combinations comes back clean, then every
                        rule broken one at a time
parse.test.ts      30   round-tripped against serialise.ts
grade.test.ts      29   four question kinds, blanks, gap marking
spec.test.ts       27   every shape; band tables checked for
                        gaps AND overlaps
media-id.test.ts   17   including path traversal
auth.test.ts       16   unset secret denies everything
words.test.ts      11
password.test.ts    8   unset password THROWS (contrast with auth)
paths.test.ts       6
```

The validator gets the most attention because it alone decides
publishability — **a validator that rejects everything would have looked fine
before.**

`parse` and `serialise` are tested against each other because between them
they have one job: a paper must survive being written out, edited as text and
read back unchanged. **That round trip found a real bug** — see section 9.

**Not covered**, honestly: everything under `db/`, `admin/actions.ts`,
`admin/library.ts`, `admin/session.ts` (need a database), `media.ts` and
`scan/pdf.ts` (filesystem and poppler), `scan/ielts.ts` (needs a parsed PDF),
and every React component.

---

## 9. What is wrong — read before changing anything

### The two wrong exam shapes have been fixed

`spec.ts` carried IELTS's shape for two multilevel sections. Both were found
by checking it against real UZBMB marking material, and both are now
corrected. **The decision was option A: Speaking is 8 parts, one recording
each**, and the marking screen groups them back into the official four stages.

| | Was | Is |
|---|---|---|
| Speaking | 3 parts | **8 parts** · 4 stages · 5 + 5 + 5 + 6 = 21 |
| Writing | 2 parts, no tasks | **3 tasks** · 1.1, 1.2, 2 |

`spec.ts` now also holds, per Speaking part, the prep and speaking time, how
many pictures it shows, and whether it argues a motion. Parts 4–6 show the
same two pictures, part 7 shows one, and part 8 carries the for/against
lists. `validate.ts` checks every multilevel Speaking part against that
shape, and checks each Writing task's `WORDS` against the length that task
asks for.

**The model grew two fields** to make this possible: `SpeakingTask.imageIds`
and `SpeakingTask.argument`. The paper format grew three directives to match —
`IMAGES`, `FOR` and `AGAINST` — which round-trip through parse/serialise and
are refused on any non-Speaking part. See **[import-api.md](import-api.md)**.

**Scoring now exists, out of 75 for every section:**

```
speakingScore75(raw)            UZBMB's published lookup, exact half
                                marks only, null for anything else —
                                never interpolated
listeningReadingScore75(n)      interpolated inside UZBMB's four bands,
                                always shown with LR_SCORE_CAVEAT
writingScore75(raw)             null, always. See below.
levelFor75(score)               C1 65+, B2 51+, B1 38+, else "Below B1"
```

**Writing has no conversion, and that is the one gap left in marking.** The
official criteria for the three-task format are not in the repo, so the three
task maximums are `null` and `writingScore75` returns null for every mark.
The marking screen must then take raw marks and the result must say
"Official conversion not set". The file is on the UZBMB site:
`gov.uz/oz/uzbmb/sections/view/49531`, *yozish bo'limi uchun baholash
mezonlari yangi format*. **Do not estimate it.** The full scales and the
raw-to-percentage lookup are in **[marking.md](marking.md)**.

### Known behaviours, documented not fixed

**`bandFor` falls back to the lowest band** for a mark above the top of the
table. No real paper can produce such a mark — the grader can only count
questions that exist — but it is pinned in `spec.test.ts` so it cannot
surprise anyone.

**Listening is easier here than in the real exam.** Each part gets its own
player and its own play count, so a candidate can pace the sections. The real
exam is **one continuous recording** for the whole paper with fixed pauses.
Fixing it properly means one recording per paper, not one per part.

### Two deliberate asymmetries that look like bugs

```
unset IMPORT_TOKEN    DENIES every request
unset ADMIN_PASSWORD  THROWS
```

One failure is silent and machine-facing; the other has a person standing in
front of a login form who should be told the server is misconfigured.

### A correction to the record

An earlier README claimed an **essay grader** existed "in scripts". It does
not, and nothing like it appears anywhere in the git history — every path the
repository has ever held was checked. Writing and Speaking are stored
unmarked, exactly as the runners say.

---

## 10. Rules that must not be broken

**No exam content is copied** from Cambridge IELTS books, official UZBMB
sample papers, or commercial prep books. `reference/` holds such material for
**format reference only** and is gitignored — every file in it is stamped
*"Tijoriy maqsadlarda foydalanish taqiqlanadi"* (commercial use prohibited).
Do not import from it, do not run extraction over it, do not paste from it
into the database.

This was asked for repeatedly and declined every time. **It is the reason the
catalogue is empty, and it was still the right call.**

**No band is invented** where the exam board publishes no conversion.
`bandFor` returns `null` and the caller must show the raw mark and say so.
IELTS Listening deliberately has no band table — Cambridge prints a separate
conversion per test.

**The machine proposes; the operator confirms.** From commit `8bb39fe`. It is
why the PDF scanner refuses image-only PDFs rather than OCR-ing them: on two
real books OCR was the difference between 16/16 sections in three seconds and
13/16 in three minutes, and **a paper quietly one page wrong is worse than
one that was refused.**

---

## 11. What does not exist

```
CONTENT                 zero papers. the whole blocker.
student accounts        none. submissions are anonymous.
payments                none
deployment              nowhere. localhost only.
GIT REMOTE              none. 23 commits exist on one laptop.
PDF extraction          the reader FINDS sections, nothing
                        pulls a paper out
import steps 2 and 4    operator picks, model structures
multilevel book reader  IELTS only. a multilevel booklet prints
                        "Sub-Test 1: Listening" and restarts
                        numbering each section — different shape,
                        gets its own file.
essay grader            never existed
```

### And everything the new direction needs

None of this exists:

```
roles / permissions   one shared admin password today
candidate records     a person in a session carrying four
                      section results from three sources
answer-sheet images    stored and linked to candidate+section+page
human mark entry      Writing/Speaking marks as INPUTS
marking screens       descriptors beside the work being judged
audit trail           who marked what, when, what it was before
                      ← must exist from the FIRST result,
                        not be retrofitted
results view          one candidate, four sections, one place
OMR                   reading ticked boxes (image processing,
                      not AI)
printing with codes   so a photographed sheet files itself
```

---

## 12. Open decisions

Four of the five that used to be here have been answered by
**[centre-build.md](centre-build.md)**, which is now the live plan. What it
decided:

```
Speaking: 8 parts or 4        → 8 parts, one recording each. DONE,
                                in spec.ts, with tests
blind marking                 → yes. teachers see a candidate
                                number, never the name
double marking                → no. single marking. a teacher's
                                marks are final when submitted,
                                and only the super admin reopens
                                them, logged
who photographs, and when     → the operator, per student, from
                                the admin panel
gap answers off paper         → does not arise. Listening and
                                Reading are sat on the computer
                                now, so there is no answer sheet
                                to read. OMR and handwriting OCR
                                are out of scope
```

**What is still genuinely open, and must not be guessed:**

```
1  Writing task maximums and the Writing
   conversion to 75                        from the official UZBMB
                                           criteria file. until then
                                           null, raw marks only
2  where the site runs                      one machine in the centre
                                           with the PCs on the LAN, or
                                           hosted. build for both:
                                           everything from env, and
                                           the Telegram bot on long
                                           polling
3  how papers are written and added         a separate instruction,
                                           not yet given. the existing
                                           editor stays as it is
```

---

## 13. Where to start

**Read [centre-build.md](centre-build.md) first.** It is the current
instruction and it carries its own build order. The short version of where
things stand:

```
DONE  spec.ts: Speaking 8 parts, Writing 3 tasks, images and
      the for/against lists on Speaking parts, the Speaking and
      L/R conversions to 75, levels. 272 tests pass.

NEXT  users, roles, login, server-side permission checks and
      the AuditLog
      then Telegram bot + QR login
      then sittings and the student flow
      then admin sittings + Writing photo upload
      then the teachers screen
      then the two marking queues
      then result calculation and the Telegram send

TODO  git remote. 25 commits exist in exactly one place, and
      `gh` is not installed on this machine.
      gh repo create onsonCefer --private --source=. --push
```

---

## Document index

| | |
|---|---|
| [centre-build.md](centre-build.md) | **the live plan** — what is being built now, and in what order |
| [the-paper-exam.md](the-paper-exam.md) | the direction change that led here. narrowed by centre-build.md: only Writing is on paper now |
| [marking.md](marking.md) | how the exam is really marked, and what `spec.ts` now holds |
| [exam-rules.md](exam-rules.md) | how each section behaves and which file enforces it |
| [import-api.md](import-api.md) | the contract for machines |
| [text-to-paper-prompt.md](text-to-paper-prompt.md) | the paper format, as a prompt |
| [BRIEF.md](BRIEF.md) | the design brief the panel was built against. historical. |
| `../README.md` | the short version |
| `../AGENTS.md` | the rules, abbreviated |

**And read the commit messages.** They are unusually detailed and carry the
reasoning for most decisions — `git log --format='%n%h %s%n%b'`. The ones
worth reading first are `c4a8f44` (why the API and the editor exist),
`c827c73` (why two screens), and `b0072e2` (what two real Cambridge books
exposed about the scanner).
