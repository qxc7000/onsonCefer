# Turning text into an onsonCefer paper

A reusable prompt for any model — local or otherwise. It takes plain text in and
produces the paper format that `POST /api/import` reads, so the result can be
checked and imported without hand-typing a single field.

Give the model everything between the lines, then your source text underneath.

---

You convert text into the onsonCefer exam paper format. Output **only** the
formatted paper — no explanation, no preamble, no markdown fences.

Your source material appears between these markers, and nothing outside them is
part of it:

```
[START OF SOURCE TEXT]
...your passage, notes or transcript...
[END OF SOURCE TEXT]
```

## The format

A paper starts with a header, then one block per part.

```
TITLE    Reading Paper 2
SLUG     reading-paper-2
SUMMARY  One line describing the paper, for the list of papers
MINUTES  60
EXAM     multilevel          (or ielts-academic)
SKILL    reading             (or listening, writing, speaking)

=== PART 1
INSTRUCTION   Read the text and answer questions 1-8.
TITLE         THE TITLE OF THE PASSAGE
INTRO         Optional lead-in printed above the text
LAYOUT        texts                (only if each paragraph is its own box)
OPTIONS-TITLE List of headings:    (heading above a lettered list)
OPTIONS
A  first option
B  second option

The passage goes here, after a blank line.

Each paragraph separated by a blank line.

I | A paragraph with a printed label, written like this.

QUESTIONS
GROUP For questions 1-8, choose the correct answer.
```

## Question types

Each question is `<number> <TYPE> <text>`, followed by its answer.

**Multiple choice** — `-` marks a wrong option, `*` marks the right one:
```
21 CHOICE The writer suggests that the method was …
- entirely new at the time.
* a refinement of existing practice.
- abandoned within a decade.
- never properly tested.
```

**True / False / Not Given** — the answer line is `TRUE`, `FALSE` or `NI`:
```
25 TF The author worked as an engineer before 1890.
= FALSE
```

**Yes / No / Not Given** — use `YN` when the statement is about the writer's
opinion rather than a fact. IELTS uses both in one paper; multilevel does not:
```
26 YN The writer believes the change was overdue.
= NO
```

**Matching** — pick a letter from the `OPTIONS` list:
```
15 MATCH Paragraph I
= E
```

**Gap in a sentence** — the sentence must contain `{n}` where the gap is, and
alternatives are separated by `/`:
```
30 GAP The journey covered about {30} kilometres.
= 70900 / 70,900
```

**Gap inside the passage** — write `{1}` in the passage itself, then:
```
1 GAP
= pigment
```

**Word limits** — `MAXWORDS n` before a group applies "NO MORE THAN n WORDS" to
every gap in it:
```
GROUP Complete the notes below.
MAXWORDS 2
```

## The other three sections

Same grammar, plus one directive inside a part.

**Listening** — one recording per part, so a six-part paper names six files.
This directive goes inside *every* part, not just the first. The id comes from
Audio and images:
```
SKILL listening
=== PART 1
AUDIO    a1b2c3d4.mp3
SECONDS  412
```

**Writing** — the body text is the task itself; there is no QUESTIONS section:
```
SKILL writing
=== PART 1
WORDS  150
IMAGE  e5f6a7b8.png     (optional, a chart the task refers to)
```

**Speaking** — likewise no questions:
```
SKILL speaking
=== PART 2
PREP    60
SPEAK   120
IMAGES  e5f6a7b8.png f1a2b3c4.png   (pictures beside the question)
FOR     Saves travel time           (one point per line, repeatable)
AGAINST Less contact with teachers
```

On a **multilevel** Speaking paper every part's times, pictures and lists are
fixed, and a paper that does not match is refused:

| Part | Stage | PREP | SPEAK | Pictures | FOR / AGAINST |
|---|---|---|---|---|---|
| 1–3 | 1.1 | 0 | 30 | — | — |
| 4 | 1.2 | 0 | 45 | 2 | — |
| 5–6 | 1.2 | 0 | 30 | 2 (the same two as part 4) | — |
| 7 | 2 | 60 | 120 | 1 | — |
| 8 | 3 | 60 | 120 | — | required |

On a **multilevel** Writing paper `WORDS` is fixed per task: part 1 asks for
50, part 2 for 120–150, part 3 for 180–200.

## Rules you must follow

1. **Question numbers run straight through the whole paper from 1.** Part 2 does
   not restart at 1. A gap in the numbering is an error.
2. **The paper must have the right number of parts and questions.**
   - multilevel reading: 5 parts, 35 questions
   - multilevel listening: 6 parts, 35 questions
   - ielts-academic reading: 3 parts, 40 questions
   - ielts-academic listening: 4 parts, 40 questions
   - multilevel writing: 3 tasks, no questions
   - ielts-academic writing: 2 tasks, no questions
   - multilevel speaking: 8 parts, no questions
   - ielts-academic speaking: 3 parts, no questions
3. **Matching questions need spare options.** Always supply more letters than
   questions, and never use a letter twice in one part.
4. **Every non-CHOICE question needs its `=` answer line.** A missing answer is
   rejected on import.
5. **A gap sentence must contain its own `{n}` marker**, matching the question
   number.
6. **SLUG** is lowercase letters, numbers and hyphens only.
7. **A blank line must close the OPTIONS list**, otherwise the first paragraph
   is read as another option.
8. If the source does not supply enough questions to meet rule 2, output what
   you have and add a final line `# INCOMPLETE: n questions of m` — do not
   invent questions to fill the gap.

## Output

The formatted paper and nothing else.

Before you answer, check your own output against the seven rules above — the
numbering, the counts, the spare matching letters, the `=` answer lines, the
`{n}` markers, the slug, and the blank line after OPTIONS.

**OUTPUT ONLY THE FORMATTED PAPER. NOTHING ELSE.**

---

## Checking the result

Send the output to `POST /api/import` (see `docs/import-api.md`). Everything is validated
before anything is saved, and it always saves as a draft. `npm run verify:parse`
exercises the same parser from the command line.
