# Import API — putting a paper in from outside

This is the contract for machines. An agent, a worker on a laptop, or a
person with `curl` reads a paper from somewhere and posts it here. **The
website knows nothing about AI**: no model runs on it, no key lives on it.
Everything clever happens on your side; this endpoint only checks the result
and stores it.

If you are an AI reading this to import a paper: **read all of it before
sending anything.** The format is strict and the validator is unforgiving by
design.

---

## The endpoints

| | |
|---|---|
| `GET /api/papers` | everything on the platform. `?exam=` `?skill=` to narrow |
| `POST /api/import` | add a new paper from text |
| `GET /api/papers/{id}` | read one back. `?format=text` gives the bare paper |
| `PUT /api/papers/{id}` | replace a **draft's** content with new text |
| `DELETE /api/papers/{id}` | remove a **draft** |
| `GET /api/media` | audio and images already on disk |
| `POST /api/media` | upload audio or an image, get its file id |

All of them take `Authorization: Bearer <IMPORT_TOKEN>`.

**Start with `GET /api/papers`.** It tells you which slugs are taken and
which sections are still empty, which saves a wasted `clash`.

### Adding a paper

```
POST /api/import
Authorization: Bearer <IMPORT_TOKEN>
Content-Type: text/plain

<the paper, in the format below>
```

`application/json` with `{"text": "..."}` works too. Body limit 512 KB.

Check the token and URL before sending a whole paper:

```
GET /api/import   →  {"ok":true,"ready":true,"accepts":"text/plain"}
```

`IMPORT_TOKEN` is in `.env`, at least 24 characters. **If it is unset the
endpoint denies everything** — it never falls open.

### Replies

**201** — stored.

```json
{ "ok": true, "id": "cmx8…", "slug": "ielts-speaking-1",
  "exam": "ielts-academic", "skill": "speaking",
  "parts": 3, "questions": 0, "warnings": [],
  "url": "/admin/papers/cmx8…" }
```

**422** — the request was fine, the paper was not. `stage` is `parse`,
`validate` or `clash`, and `problems` says exactly what is wrong:

```json
{ "ok": false, "stage": "validate",
  "problems": [{ "level": "error", "where": "Part 2 · question 17",
                 "message": "No accepted answer." }] }
```

**Read `problems`, fix the text, send again.** The messages name the part and
the question. Do not retry an identical body — it will fail identically.

**401** bad or missing token · **400** empty or unreadable body · **413** too
long.

### Revising what you sent

Read it back, change the text, send it again:

```bash
curl -H "$A" "$SITE/api/papers/$ID?format=text" > paper.txt
# edit paper.txt
curl -X PUT "$SITE/api/papers/$ID" -H "$A" --data-binary @paper.txt
```

The **id does not change**, so any URL you already handed over stays good.
What comes out of `?format=text` goes straight back into `PUT` — that is the
loop to use when the validator rejects something: read, fix, resend.

**A failed `PUT` leaves the paper exactly as it was.** The replacement is
parsed and validated in full before anything is touched, so a bad body costs
you nothing.

`409` means the paper is **live**. A machine may not change or delete a paper
candidates might be sitting; a person unpublishes it in the panel first.

### Audio and images

A Listening paper cannot be finished without this — the questions reference a
file id that has to exist.

```bash
# raw bytes, which is what a worker usually has
curl -X POST "$SITE/api/media?name=section-1.mp3" -H "$A" \
     -H "Content-Type: audio/mpeg" --data-binary @section-1.mp3

# or a normal form upload
curl -X POST "$SITE/api/media" -H "$A" -F "file=@chart.png"
```

```json
{ "ok": true,
  "saved": [{ "id": "10650210eeb84a9e9b26a652c6488e8f.png",
              "name": "chart.png", "bytes": 67, "kind": "image" }],
  "failed": [] }
```

Use the returned `id` in `AUDIO` or `IMAGE`. Upload **before** importing the
paper that refers to it. Audio: mp3, m4a, ogg, wav, webm. Images: png, jpg,
webp. 64 MB each. `GET /api/media` lists what is already there, so you can
reuse a file instead of sending it twice.

### Two guarantees

1. **Everything arrives as a draft.** There is no way to publish through this
   endpoint. A person opens it in the admin panel before any candidate sees
   it. Do not ask for a publish flag; there isn't one.
2. **An imported paper is held to exactly the standard a typed one is.** Same
   parser, same validator. Nothing gets in through the back door that could
   not come through the front.

---

## The paper format

Plain text. One paper per request — **one section**, not a whole exam. A
complete IELTS test is four separate imports (Reading, Listening, Writing,
Speaking), because each is its own paper with its own clock.

### Header

```
TITLE    IELTS Academic Reading Paper 3
SLUG     ielts-reading-paper-3
SUMMARY  Salt plants · the bicycle · mapping the seabed
MINUTES  60
EXAM     ielts-academic          multilevel | ielts-academic   (default: multilevel)
SKILL    reading                 reading | listening | writing | speaking  (default: reading)
```

`SLUG` is the web address: lowercase letters, digits and hyphens. It must be
unique — a clash returns `stage: "clash"`, so pick another and resend.

### Parts

```
=== PART 1
INSTRUCTION   Read the passage and answer Questions 1–13.
TITLE         THE SALT GARDENS OF THE ARAL
INTRO         Optional lead-in printed above the text, in italics.
LAYOUT        texts            each paragraph in its own box (default: one flowing passage)
OPTIONS-TITLE List of Headings
OPTIONS
A  A discovery nobody expected
B  How salt moves through a root
C  The sea before it fell

When the Aral Sea withdrew, it left behind a plain of salt…

I | A paragraph with a printed label
```

A blank line after the directives starts the passage. `LABEL | text` prints a
paragraph label — that is how **matching headings** works, because the
questions refer to "Paragraph A".

### Questions

Everything after a `QUESTIONS` line is questions. `GROUP <instruction>`
starts a new instruction block inside the part.

```
QUESTIONS
GROUP  Do the following statements agree with the information in the passage?

1 TF    Halophytes can survive without any salt in the soil.
= FALSE

2 YN    The writer believes the recovery will continue.
= NO

3 CHOICE  The Laufmaschine differed from a modern bicycle in that it …
- had no brakes
* had no pedals
- was made of iron
- could not be steered

15 MATCH  Paragraph I
= B

MAXWORDS 2
20 GAP  The plain measured about {20} kilometres across.
= 70900 / 70,900

30 GAP
= pigment
```

Rules, exactly:

- **Numbers run straight through the whole paper**, 1 upward, not restarting
  per part.
- **`TF`** prints *True / False / Not Given*. **`YN`** prints *Yes / No / Not
  Given* — use it when the question is about the **writer's views**, not
  facts. Both accept `TRUE/FALSE/NI`, `YES/NO/NG`, `T/F`, `NOT GIVEN`, etc.
- **`CHOICE`** marks its answer with `*` on the option. Never with `=`.
  Three options is legal; four is usual.
- **`MATCH`** answers with a single letter from `OPTIONS`. A letter may be
  used **only once** in a part, and the list must have **more options than
  questions** — real papers always supply spares.
- **`GAP`** with a sentence puts `{n}` where the input goes. **`GAP` with no
  sentence** means the gap is `{n}` inside the passage itself — write `{30}`
  in the paragraph text.
- **`= a / b`** lists every answer that earns the mark.
- **`MAXWORDS n`** applies to the gaps that follow it, modelling "NO MORE
  THAN n WORDS". An accepted answer longer than the limit is rejected at
  import, because it could never be marked right. Write it again whenever the
  limit changes; **`MAXWORDS 0`** lifts it, so a limited gap may be followed
  by an unlimited one inside the same group. A `GROUP` line also clears it.

### Listening, Writing, Speaking

Same grammar, one extra directive each inside a part.

```
SKILL listening
=== PART 1
AUDIO    a1b2c3d4.mp3     a file id from Audio and images — upload it first
SECONDS  412              length, optional
```

```
SKILL writing
=== PART 1
WORDS    150              what the task asks for
IMAGE    e5f6a7b8.png     a chart the task refers to, optional
```

```
SKILL speaking
=== PART 2
PREP     60               thinking time, seconds
SPEAK    120              how long they talk
IMAGES   e5f6a7b8.png f1a2b3c4.png    pictures shown beside the question
FOR      Saves travel time            a point in favour, repeatable
AGAINST  Less contact with teachers   a point against, repeatable
```

`IMAGES`, `FOR` and `AGAINST` belong to Speaking and are refused on any other
part. Which parts may carry them is not up to you — see **the multilevel
Speaking shape** below.

Writing and Speaking parts have a `TITLE` and body text like any other part —
**the body is the task** — and no `QUESTIONS` section at all. A question in a
Writing or Speaking paper is an error.

**Audio and images are not part of the paper text.** Upload them first with
`POST /api/media` and reference the id it returns.

---

## The shapes you must hit

The validator checks these against `src/lib/exam/spec.ts`. Get them wrong and
you get a 422.

| | Multilevel | IELTS Academic |
|---|---|---|
| Listening | 6 parts · **35** questions · 35 min | 4 parts · **40** questions · 30 min |
| Reading | 5 parts · **35** questions · 60 min | 3 passages · **40** questions · 60 min |
| Writing | **3** tasks · 0 questions · 60 min | 2 tasks · 0 questions · 60 min |
| Speaking | **8** parts · 0 questions · 15 min | 3 parts · 0 questions · 14 min |

**Question totals are per paper, not per part.** IELTS Reading's 40 may split
13/13/14 across the three passages, or any other way. Only the total is
checked, and the part count is exact.

### The multilevel Speaking shape

Multilevel Speaking is the one section where **each part has its own fixed
shape**, and the validator checks every part against it. Eight parts are sat;
four marks are given. IELTS publishes no such table, so its Speaking parts are
only checked for ids that are actually ids.

| Part | Stage | PREP | SPEAK | IMAGES | FOR / AGAINST |
|---|---|---|---|---|---|
| 1 | 1.1 | 0 | 30 | — | — |
| 2 | 1.1 | 0 | 30 | — | — |
| 3 | 1.1 | 0 | 30 | — | — |
| 4 | 1.2 | 0 | **45** | 2 | — |
| 5 | 1.2 | 0 | 30 | 2 | — |
| 6 | 1.2 | 0 | 30 | 2 | — |
| 7 | 2 | 60 | 120 | 1 | — |
| 8 | 3 | 60 | 120 | — | **required** |

Parts 4, 5 and 6 show **the same two pictures**, so repeat the same two ids on
all three parts. A part does not refer to another part's media.

### The multilevel Writing lengths

`WORDS` is checked against the task, not against a general rule:

| Part | Task | WORDS must be |
|---|---|---|
| 1 | 1.1 informal letter | 50 |
| 2 | 1.2 formal letter | 120–150 |
| 3 | 2 forum post | 180–200 |

---

## What this platform cannot represent

Do not attempt these — there is nowhere to put them and the import will fail
or silently lose them:

- **Images inside a Reading passage.** Only Writing may carry an image, so
  **diagram-label completion is impossible.** Skip passages that need one.
- **Tables and flow charts.** Paragraphs are flat text; there is no grid.
- **A glossary box** under a passage.
- **Audio** inside the paper text — upload it separately and reference its id.

If a source paper uses one of these, import the rest and say plainly which
questions you left out. Never invent a substitute question to make the count
reach 40 — a wrong question is worse than a short paper, and the 422 telling
you the count is short is the correct outcome.

---

## Content rules — not optional

Do not import passages, recordings, prompts or questions copied from
**Cambridge IELTS books, official UZBMB sample papers, or commercial prep
books**. The UZBMB papers carry a notice forbidding commercial use. `reference/`
in this repo is format reference only and is gitignored.

Write original material, or import material the operator owns.

---

## Worked example

A complete, valid Speaking paper. This exact text returns 201.

```
TITLE    IELTS Academic Speaking Paper 1
SLUG     ielts-speaking-1
SUMMARY  Your neighbourhood · a journey you remember · how places change
MINUTES  14
EXAM     ielts-academic
SKILL    speaking

=== PART 1
INSTRUCTION  The examiner asks about yourself. Answer naturally.
TITLE        Your neighbourhood
PREP     0
SPEAK    270

Where do you live at the moment?
Do you like the area? Why, or why not?
What is there for young people to do nearby?

=== PART 2
INSTRUCTION  You have one minute to prepare, then speak for up to two minutes.
TITLE        A journey you remember
PREP     60
SPEAK    120

Describe a journey you remember well.
You should say:
  where you were going
  who you travelled with
  what happened on the way
and explain why you still remember it.

=== PART 3
INSTRUCTION  The examiner asks broader questions about the Part 2 topic.
TITLE        How places change
PREP     0
SPEAK    270

How has cheap air travel changed the towns people visit?
Some say tourism harms the places it reaches. Do you agree?
What might travel look like fifty years from now?
```

```bash
curl -X POST "$SITE/api/import" \
  -H "Authorization: Bearer $IMPORT_TOKEN" \
  -H "Content-Type: text/plain" \
  --data-binary @paper.txt
```

---

## Suggested order of work

1. `GET /api/papers` — confirm the token, and see what is already there so
   you pick a free `SLUG` and know which sections are still empty.
2. If the paper needs audio or an image, `POST /api/media` first and keep the
   ids.
3. Read the source and produce the text above. Count the questions **before**
   sending; a wrong total is the most common 422.
4. `POST /api/import`. On 422, read `problems`, fix precisely those, resend.
5. On 201, optionally `GET /api/papers/{id}?format=text` to see how the
   platform understood you, and `PUT` a correction if it read something
   differently than you meant.
6. Tell the operator the `url`. The paper is a draft until they publish it.

Related: `docs/exam-rules.md` for how each section behaves and why.
