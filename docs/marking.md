# How the multilevel exam is actually marked

The real UZBMB marking schemes for Speaking and Writing, recorded here
because they are not obvious from the papers and are not in the code.

**Source.** Transcribed from official rating-scale documents and a marking
sheet supplied by someone running these exams, December 2026. The Speaking
scale came from a PDF with a text layer and is exact. The Writing task count
and the raw-to-percentage table came from a marking spreadsheet and an
assessment table image, and should be checked against an original before any
result is shown to a candidate.

---

## The thing that makes it unlike IELTS

IELTS places a candidate on **one scale**. A band 7 is a band 7 whichever
question produced it.

The multilevel exam **anchors each group of questions to a CEFR level and
caps it there.** Full marks on questions 1–3 mean "above A2" and nothing
more — the scale stops. To show C1 you have to perform on question 8, because
that is the only question whose scale reaches it.

So a candidate who answers the easy questions perfectly and the hard ones not
at all cannot come out as C1, however many marks that would be on a single
scale. That is deliberate, and it is why the scheme looks fragmented.

This is a national scheme. CEFR itself is international; this particular
implementation is UZBMB's.

---

## Speaking

**8 questions, recorded separately. 4 stages. 4 marks.**

| Stage | Questions | Max | Marked as |
|---|---|---|---|
| 1.1 | 1–3 | 5 | one mark for the three |
| 1.2 | 4–6 | 5 | one mark for the three |
| 2 | 7 | 5 | |
| 3 | 8 | 6 | |
| | | **21** | |

Eight recordings, four marks. Half points are allowed.

### What each point means

Every point is anchored to a level, and the anchors differ per stage. This
is the whole scheme in one table:

| Point | Q1–3 | Q4–6 | Q7 | Q8 |
|---|---|---|---|---|
| 6 | — | — | — | Above C1 |
| 5 | Above A2 | Above B1 | Above B2 | C1 |
| 4 | Higher A2 | Higher B1 | Higher B2 | Higher B2 |
| 3 | Lower A2 | Lower B1 | Lower B2 | Lower B2 |
| 2 | Higher A1 | Higher A2 | B1 | B1 |
| 1 | Lower A1 | Lower A2 | A2 | A2 |
| 0 | no meaningful language | | | |

Read a column downward and you have the ladder for that stage. Read a row
across and you can see the same mark meaning a different level depending on
which question earned it — 4 on question 3 is Higher A2, 4 on question 8 is
Higher B2.

Zero is defined the same way throughout: *speech is insufficient to
demonstrate the ability to communicate*, which includes memorised answers and
guessing.

### What the descriptors cover

Each point carries six or seven bullets, consistently about the same seven
things:

```
what the candidate can DO at this level
development — reasons, examples, explanation
grammatical range and control
vocabulary range and precision
fluency — hesitation, repetition, reformulation
organisation — how ideas are connected
pronunciation and intelligibility
```

An examiner judging all seven for 30 candidates will not keep a PDF open.
**Whatever screen this marking happens on must carry the descriptors beside
the recording**, or marking drifts to memory by the fifth candidate.

---

## Writing

**3 tasks, 3 marks.** Officially 2 parts, holding three tasks between them.

A marking sheet shows three columns per candidate and a total — for example
5, 4, 4 → 13 — which matches three tasks marked out of 5.

> **Unconfirmed.** The maximum appears to be 5 + 5 + 5 = 15, but this comes
> from a spreadsheet rather than a published scale, and the rating-scale PDF
> for Writing is image-only so it could not be read. Confirm the per-task
> maximum and the conversion before using it.

`spec.ts` used to define Writing as **2 parts** carrying no tasks, which is
IELTS's shape. It now holds the three tasks and the length each asks for —
see *Where the code was wrong* below.

---

## Raw mark to percentage

The exam reports on a 0–75 scale. **21 raw is 75%.**

Half marks throughout.

| Raw | % | Raw | % | Raw | % |
|---|---|---|---|---|---|
| 21 | 75 | 13.5 | 50 | 6 | 29 |
| 20.5 | 73 | 13 | 49 | 5.5 | 27 |
| 20 | 71 | 12.5 | 47 | 5 | 26 |
| 19.5 | 69 | 12 | 46 | 4.5 | 24 |
| 19 | 67 | 11.5 | 45 | 4 | 23 |
| 18.5 | 65 | 11 | 43 | 3.5 | 21 |
| 18 | 64 | 10.5 | 42 | 3 | 19 |
| 17.5 | 63 | 10 | 40 | 2.5 | 17 |
| 17 | 61 | 9.5 | 39 | 2 | 15 |
| 16.5 | 59 | 9 | 38 | 1.5 | 13 |
| 16 | 57 | 8.5 | 37 | 1 | 11 |
| 15.5 | 56 | 8 | 35 | 0.5 | 10 |
| 15 | 54 | 7.5 | 33 | 0 | 0 |
| 14.5 | 52 | 7 | 32 | | |
| 14 | 51 | 6.5 | 30 | | |

The curve is not linear and it does not pass through the origin in a straight
line — half a mark is 10%, and the steps shorten as the mark rises. **It is a
lookup table, not a formula.** Do not interpolate it.

---

## Where the code was wrong, and what it says now

`spec.ts` carried IELTS's shape for both of these sections. Both are fixed.

**Speaking** was `parts: 3` — IELTS's interview, long turn and discussion. It
is now **8 parts**, one recording each, with the four official stages held
beside them in `speakingStages` so the marking screen can group parts 1–3,
4–6, 7 and 8 back into the four marks. That was the decision: the runner
stays simple and records one take per part, and nothing has to know about
questions nested inside a part.

Each part now also carries its own official time, and the parts that show
pictures say how many:

| Part | Stage | Prep | Speaking | Pictures |
|---|---|---|---|---|
| 1–3 | 1.1 | — | 30 s | — |
| 4 | 1.2 | — | 45 s | 2 |
| 5–6 | 1.2 | — | 30 s | the same 2 |
| 7 | 2 | 60 s | 120 s | 1 |
| 8 | 3 | 60 s | 120 s | — |

Part 8 argues a motion rather than answering a question, so it carries the
**for** and **against** lists instead of pictures. All of this is checked by
`validate.ts` against `spec.ts`, which is the only thing that decides a paper
may be published.

**Writing** was `parts: 2` with no tasks. It is now **3 tasks**, and each one
declares the length it asks for — 50 words, 120–150, 180–200 — which the
validator checks `WORDS` against. The old warning ("the real tasks ask for
150 or 250") was IELTS's answer to a different exam and would have passed a
50-word task as suspicious and a 150-word one as fine.

### The conversions

**Speaking** now has the table above as a lookup in `spec.ts`
(`speakingScore75`). It is keyed on exact half marks and returns null for
anything else — a quarter mark is not a mark this exam gives, and rounding it
would report a figure UZBMB never published.

**Listening and Reading** convert through `listeningReadingScore75`, which
interpolates inside UZBMB's four bands. Everything built on it carries
`LR_SCORE_CAVEAT`, because the real exam scores with a Rasch model against
everyone who sat the session.

**Writing still has no conversion.** `writingScore75` returns null for every
mark, and the three task maximums are `null`. This is the one thing in the
marking path still waiting on the operator: the official criteria file is on
the UZBMB site (`gov.uz/oz/uzbmb/sections/view/49531`, *yozish bo'limi uchun
baholash mezonlari yangi format*). Until it is in, the marking screen takes
raw marks and the result says the conversion is not set. Nothing estimates it.

---

## What this means for marking by machine

Nothing here is automatable, and that is the point.

The descriptors judge development, control, precision and intelligibility —
all of them human judgements against a level. This is why Writing and
Speaking are marked by people in the current plan, and why neither section
has ever carried an invented band.

Reading and Listening are different: they are counted, and `grade.ts` already
does it.
