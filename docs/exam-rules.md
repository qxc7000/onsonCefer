# Exam rules, and where they live in code

How the two exams actually behave, and which file enforces each rule. Read
this before changing anything in `src/lib/exam/` or the runners — most of
these rules look like arbitrary numbers until you know what they model.

The authority for every shape and duration is **`src/lib/exam/spec.ts`**.
Nothing else hardcodes a part count, a question count, or a time limit. If a
number appears anywhere else, that is a bug.

---

## The two exams

| | Multilevel (UZBMB) | IELTS Academic |
|---|---|---|
| Listening | 6 parts · 35 Q · 35 min | 4 parts · 40 Q · 30 min |
| Reading | 5 parts · 35 Q · 60 min | 3 passages · 40 Q · 60 min |
| Writing | 3 tasks · 60 min | 2 tasks · 60 min |
| Speaking | 8 questions · 4 stages · 15 min | 3 parts · 14 min |

Question counts are checked **per paper, not per part** — `validate.ts:311`.
A 3-passage IELTS Reading paper may split its 40 questions 13/13/14 or any
other way. Only the total matters.

---

## Section by section

### Listening

**Plays.** IELTS plays each recording **once only**. Multilevel plays each
**twice**. Set by `audioPlays` in `spec.ts`; enforced in
`src/components/exam/AudioPart.tsx`, which counts plays and refuses once they
are spent.

**No pause, no rewind, no seek.** `AudioPart.play()` sets
`element.currentTime = 0` every time — a recording is played whole or not at
all. There is deliberately no scrub bar.

**Transfer time.** Both exams give **10 minutes** after the audio to copy
answers across (`transferSeconds`). During transfer the clock still runs and
answers can still be written, but audio is locked. `PaperRunner` models this
as a separate `"transfer"` phase; `live = running || transfer` is why answers
stay editable while audio does not.

**Answers must not be printed in the passage.** A Listening gap's answer
appears only in the audio. `verify-papers.ts` checks no Listening gap answer
is printed in its own notes. The Reading rule "the answer must appear
elsewhere in the passage" is scoped to `section.id === "reading"` for exactly
this reason.

> **Known gap.** Each part currently gets its own player and its own play
> count, so a candidate can pace the sections themselves. The real exam is
> **one continuous recording** for the whole paper, played straight through
> with fixed pauses. Ours is easier than the real thing. Fixing it properly
> means one recording per paper, not one per part.

### Reading

**Free movement for the whole hour.** Any passage, any order, any time,
change anything. `PaperRunner`'s part nav sets `partIndex` with no
restriction — correct, and it matches the real exam.

Candidates usually go 1→2→3 because IELTS passages get harder as they go.
That is habit, not a rule. Do not enforce it.

**No transfer time.** `transferSeconds: 0`. Reading answers go straight onto
the sheet as you work; there is no extra period at the end.

**Gaps inside the passage.** A gap question may be written as `{14}` inside a
paragraph's text — `validate.ts:34` finds them with `/\{(\d+)\}/g` and checks
every marker has a matching question and vice versa.

**Word limits.** `maxWords` on a gap models "NO MORE THAN TWO WORDS".
`validate.ts:216` refuses to accept an answer longer than the limit, because
such an answer could never be marked right.

**Question kinds the engine supports** (`src/lib/exam/types.ts`):
`choice`, `trueFalse`, `match`, `gap`. Between them these cover multiple
choice, True/False/Not Given, Yes/No/Not Given, matching headings, matching
features, sentence completion, summary completion and short answer.

> **Known gaps.** A Reading part **cannot hold an image** — `imageId` exists
> on `Part` but `validate.ts` only permits it for Writing. So *diagram label
> completion* is impossible. There is also no table or flow-chart structure,
> only flat paragraphs, so *table completion* and *flow-chart completion* are
> impossible. Real IELTS papers do use both. Pick passages that avoid them,
> or build the support first.

### Writing

**Both tasks available for the whole hour.** One 60-minute block; the
candidate decides how to spend it, and may do Task 2 first. `WritingRunner`
gives tabs between tasks rather than forcing an order — correct.

Task 2 is worth roughly twice Task 1, which is why doing it first is common
advice. The platform does not need to know this, but do not "helpfully" add a
forced order.

**Word targets.** `wordTarget` per part — 150 for Task 1, 250 for Task 2.
Counted by `src/lib/exam/words.ts`, shared by browser and server so the count
the candidate sees is the count that gets stored.

**Images.** IELTS Academic Task 1 shows a chart. Writing is the only section
allowed an `imageId`.

**Not auto-marked.** `marking: CRITERIA`. Submissions are stored, not scored.
No band is invented.

### Speaking

**Strictly one-way.** Part 1 → Part 2 → Part 3. No going back, no second
take, as with a live examiner. `SpeakingRunner`'s `Stage` machine
(`cover → prep → speaking → between → sending → done`) has no path backwards.

**Per-part timing.** `prepSeconds` (thinking time) and `speakSeconds` per
part. IELTS Part 2 is the cue card: 1 minute prep, 1–2 minutes talking.

**Not auto-marked.** Recordings are stored so candidates can hear themselves
back. No score is invented.

---

## Scores and bands

> **The multilevel Writing and Speaking schemes are in
> [marking.md](marking.md).** They are level-anchored — each group of
> questions is capped at a CEFR level — which is unlike anything else here,
> and `spec.ts` currently holds IELTS's shape for both sections, which is
> wrong. Read that before changing either.

`bandFor(section, correct)` returns **`null`** where no published conversion
exists, and callers must render that honestly rather than guessing.

- Multilevel sections carry `CEFR_BANDS` with `UZBMB_CAVEAT` printed under
  any result.
- IELTS **Reading** has `IELTS_READING_BANDS`.
- IELTS **Listening deliberately has no bands.** Cambridge prints a separate
  conversion per test; inventing one would be worse than showing none.

Never add a band table that the exam board does not publish.

---

## Content rules

Passages, recordings, prompts and audio must not be copied from Cambridge
IELTS books, official UZBMB sample papers, or commercial prep books. The
UZBMB papers are stamped *"Tijoriy maqsadlarda foydalanish (sotish,
ko'paytirish, tarqatish) taqiqlanadi"*.

`reference/` holds such material for **format reference only** and is
gitignored. Do not import from it, do not run extraction over it, and do not
paste from it into the database.

---

## How content gets in

Two routes, both ending in the same `paperCreateData` in `src/lib/db/write.ts`:

1. **The library at `/admin` → New paper**, one section at a time. Creates an
   empty paper with the right number of parts, straight from `spec.ts`. You
   then fill it in in the editor at `/admin/papers/{id}` — the exam laid out
   as the candidate sees it, edited in place. **All four sections** use this;
   the old per-part forms, the Build page and the Tests screen were deleted
   when the panel was rebuilt as two screens, and those URLs now redirect to
   the library.
2. **`POST /api/import`.** The whole paper as plain text, parsed by
   `src/lib/exam/parse.ts`. This is how a script or an agent puts one in, and
   it is the only route that does not need a browser. See
   `docs/import-api.md`; the format itself is in `docs/text-to-paper-prompt.md`.

Everything saves as a **draft**. `setPublished` refuses to publish a paper
with validation errors, so a broken paper cannot reach students.

**Preview** (`/admin/papers/[id]/as-candidate`) renders the draft through the real
`PaperRunner` with `preview={{ backTo }}` — same component the site uses, with
the cover sheet, fullscreen, clock and submission switched off. There is no
second layout to keep in step.

`npm run verify` reads everything back from the database and checks
each paper against its section's rules, that media exists on disk, that
published papers grade a perfect sheet correctly, and that drafts are
invisible publicly. Companions: `npm run verify:parse`, `npm run verify:media`,
`npm run inventory` (what is in the database), `npm run db:wipe` (clear it).
