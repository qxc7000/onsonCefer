# onsonCefer — how the platform works

A factual description of a working exam platform, written so you can design
its admin interface. It states what exists and how it behaves. It does not
tell you what the interface should be — that is the question being put to you,
and a previous attempt failed partly because the answer was decided before it
was asked.

**The one thing being asked for: the admin interface needs to be excellent.**
Everything described below works. The interface is the only thing in scope.

---

## 1. What the platform does

Candidates sit a timed mock exam in the browser and are scored. Two exams:

- **The Uzbek national multilevel exam (UZBMB)** — graded against CEFR.
- **IELTS Academic** — graded in half bands.

Each exam has four sections. **Each section is a separate paper with its own
clock**, because that is how the real exams are sat — a candidate does not sit
"a test", they sit a Reading paper, then later a Listening paper.

### Exact shapes

| | Parts | Questions | Time |
|---|---|---|---|
| **IELTS** Listening | 4 | 40 | 30 min + 10 to transfer |
| **IELTS** Reading | 3 | 40 | 60 min |
| **IELTS** Writing | 2 | 0 | 60 min |
| **IELTS** Speaking | 3 | 0 | 14 min |
| **Multilevel** Listening | 6 | 35 | 35 min + 10 to transfer |
| **Multilevel** Reading | 5 | 35 | 60 min |
| **Multilevel** Writing | 2 | 0 | 60 min |
| **Multilevel** Speaking | 3 | 0 | 15 min |

These live in `src/lib/exam/spec.ts` and nowhere else. Question totals are
checked **per paper, not per part** — IELTS Reading's 40 may split 13/13/14
across its three passages, or any other way.

### How each section behaves

- **Reading** — free movement between passages for the whole hour. No
  transfer time. Marked by counting right answers.
- **Listening** — IELTS plays each recording **once only**; multilevel plays
  it **twice**. No pause, no rewind, no seek. Then 10 minutes to transfer
  answers, during which answers can still be written but audio is locked.
  Marked by counting.
- **Writing** — both tasks available for the whole hour, candidate chooses the
  order. Word targets per task (150, 250). **Not marked** — the text is stored
  for a human.
- **Speaking** — strictly one-way, Part 1 → 2 → 3, no going back, as with a
  live examiner. Per-part preparation and speaking times. **Not marked** —
  recordings are stored.

---

## 2. What a paper is made of

```
Paper            title, slug, summary, minutes, exam, section, published
 └ Part          number, instruction, passage title, intro, layout
    ├ Paragraph  text, optional label (A, B, C — for matching headings)
    ├ Option     letter + text (the lettered list matching questions pick from)
    └ Group      an instruction block
       └ Question  number, kind, and the answer key
```

Per-section extras on a Part: a Listening part carries an **audio file id**
and a length; a Writing part carries a **word target** and an optional
**image file id**; a Speaking part carries **preparation and speaking
seconds**.

### The four question kinds

- **Choice** — a prompt and up to four options; the answer is an index.
- **True/False** — a statement; answer True, False or Not Given. A variant
  prints *Yes / No / Not Given* instead, used when the question is about the
  writer's views rather than facts.
- **Match** — a label ("Paragraph A") answered with a letter from the part's
  lettered list. A letter may be used only once per part, and the list must
  hold more options than questions.
- **Gap** — either a sentence containing `{14}`, or no sentence at all, in
  which case the gap `{14}` sits inside the passage text itself. Carries every
  accepted answer and an optional word limit ("NO MORE THAN TWO WORDS").

### What the engine cannot represent

- An **image inside a Reading passage**. Only Writing may hold an image, so
  diagram-label completion is impossible.
- **Tables and flow charts.** Paragraphs are flat text.
- **A glossary box** under a passage.

---

## 3. The validator

`src/lib/exam/validate.ts` is **plain deterministic code, not a model**. Same
input, same verdict, every time.

It checks the part count and question total against the section's shape,
numbering running straight through from 1, that every question has a valid
answer, that matching lists hold spare options and no letter answers twice,
that every `{n}` in a passage has a matching question and vice versa, that an
accepted answer is not longer than its own word limit, that a Listening
part has a recording, and that a Listening answer is not printed in its own
notes.

Problems come back as **errors** or **warnings**. Errors block publishing;
warnings do not.

**Publishing is refused while a paper has errors.** This is enforced in the
save path, not in the interface.

---

## 4. Draft and publish

Every paper, however it arrives, is created as a **draft**. A draft is
invisible on the public site — its URL returns 404.

**Only a person, signed into the panel, can publish.** There is no API route
that publishes and no flag that enables it. This is deliberate: nothing a
machine produced is ever seen by a candidate without a human looking first.

---

## 5. The API

Every route takes `Authorization: Bearer <IMPORT_TOKEN>`. If the token is
unset the routes deny everything rather than falling open.

| | |
|---|---|
| `GET /api/papers` | everything stored — id, slug, exam, section, published, part and question counts, error and warning counts. `?exam=` `?skill=` narrow it |
| `POST /api/import` | create a paper from text |
| `GET /api/papers/{id}` | one paper, with its problems. `?format=text` returns the bare paper |
| `PUT /api/papers/{id}` | replace a **draft's** content with new text |
| `DELETE /api/papers/{id}` | remove a **draft** |
| `GET /api/media` | files on disk, with the names they were uploaded under |
| `POST /api/media` | upload audio or an image; returns its file id |

A paper is sent as plain text in a documented format — a header
(`TITLE / SLUG / MINUTES / EXAM / SKILL`), then `=== PART 1` blocks holding
the passage, then `QUESTIONS` with one block per question and its answer.
Full specification in `docs/import-api.md`.

Replies: **201** created, **422** when the paper was rejected, with a
`problems` list naming the part and question at fault. A caller reads the
problems, fixes exactly those, and resends.

Three behaviours worth knowing because they shape what an interface can
assume:

- **The id never changes on replace**, so a URL handed out stays valid.
- **A failed `PUT` leaves the paper exactly as it was** — the replacement is
  parsed and validated in full before anything is touched.
- **A live paper returns 409** to `PUT` and `DELETE`. A machine may not alter
  a paper a candidate might be sitting.

Audio and images are not part of the paper text. They are uploaded separately
and referenced by the id that upload returns.

---

## 6. How a paper gets in — manually

Today, by hand in the panel.

A paper is created empty: choose exam and section, and the right number of
parts is created from the spec, so it is never the wrong shape to begin with.

**Reading** is then filled in on a page laid out like the exam itself —
passage on one side, questions on the other, parts across the top. Clicking
any text edits it in place; it saves when focus leaves. Questions are added by
kind and carry their answer key alongside, which the candidate's page never
shows. A header counts toward the section's real target.

**Listening, Writing and Speaking** are filled in through per-part forms
instead. Audio and images upload from inside the part that uses them and keep
the filename they were uploaded under.

A **preview** renders the draft through the exact component candidates use,
with the cover sheet, fullscreen, clock and submission switched off.

---

## 7. How a paper gets in — by machine

Designed, partly built. The parts marked *unbuilt* do not exist yet.

**What exists:** the API above. Anything holding the token can create, read
back, correct and delete papers, and upload media. The platform itself
contains no AI and no model — everything intelligent happens outside it and
arrives through those routes.

**What is planned.** Step 1 is built; steps 2, 4 and 6 are not. Step 5 — the
API and the validator — is built, and so is the panel the drafts land in.

1. **Index a PDF.** *(BUILT — `npm run scan book.pdf`.)* Walk the pages for
   markers — `TEST 2`, `READING PASSAGE 1`, `Questions 1-13` — and build a map
   of which pages hold which section of which test. Pattern matching, no model
   involved. Addressed by **PDF page index, never printed page number**,
   because the offset between them differs in every book. It is IELTS-only,
   and refuses a PDF that is pictures of pages rather than guessing at it.
2. **The operator chooses** which of the found tests and sections to take.
3. **Read the text.** If the PDF has a text layer it is extracted directly and
   exactly, with no model. Only scanned images need a vision model.
4. **Structure it.** A local language model turns raw text into the import
   format. This is the only step where a model makes a judgement.
5. **Submit** to `POST /api/import`. The validator decides. On rejection the
   model may retry twice, and each attempt must have fewer errors than the
   last or it stops.
6. **Drafts appear** in the panel for a person to check.

A speech model checking that each Listening answer is actually spoken in its
recording is also planned. It would produce warnings only and never write.

Models run locally on the operator's own machine, open weights only. The work
runs perhaps once a day while the catalogue is built, so there is no queue,
worker or background service — the site is run locally during importing.

**Two rules govern all of it:**

1. **Everything a machine produces lands as a draft.**
2. **No model ever judges another model's output.** Only the validator
   decides, and it is deterministic code. Without a fixed point, models revise
   each other indefinitely and converge on nothing.

---

## 8. Current contents

One Reading paper holding 1 of its 40 questions. Several empty drafts.
**Nothing is published.** The catalogue is empty; a competitor selling the
same product has 22 complete tests.

The operator will spend hundreds of hours in this interface typing passages
and question keys to change that.

---

## 9. What is being asked

The panel exists and works. It has been built twice and rejected twice. His
words:

> *"why it si soo bad… add audio it doesn't even ask where which test"*

> *"bro this is beside on website u made it too ugly nothing from there"*

> *"spare page is a bad thing, it should be in the process of uploading test"*

> *"you fuck up everything, all I am saying is for frontend things are bad"*

**Design the admin interface for the platform described above.** All four
sections, both exams, manual editing and machine import.

Decide and state: what screens exist, what is on each, where every operation
lives, and what the whole thing should look and feel like. Name a real
product worth taking from rather than describing a mood.

Be concrete. Previous attempts failed on vagueness and on adding rather than
choosing.
