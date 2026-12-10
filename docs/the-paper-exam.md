# The paper exam, and what the platform becomes

**Decided December 2026. Designed here, not yet built.**

> **Narrowed since.** [centre-build.md](centre-build.md) is the live plan, and
> it keeps Listening, Reading and Speaking **on the computer** — only Writing
> is on paper. That removes the whole answer-sheet problem below: there is no
> sheet to read, so OMR, handwriting OCR and the QR-coded printed pages are
> out of scope. The reasoning in those sections is kept because it is the
> right design *if* the written sections ever go back onto paper.

This document describes a change of product, not a change of code. Nothing in
it is implemented. It exists so the decision is written down while the
reasoning is still fresh, and so whoever picks this up knows which parts are
settled and which are still open.

---

## What changed, and why

The platform was built to deliver mock exams in a browser. Then two facts
turned up:

- **The multilevel exam is sat on paper.** Practising a paper exam on a screen
  rehearses the wrong thing.
- **IELTS has no local market worth chasing.** It is computer-delivered, so
  the original product would have worked — but it is smaller here and already
  served.

Rather than abandon the engine, the product moves to where the exam actually
is. **The platform stops being a place candidates sit an exam and becomes the
thing that administers and marks one.**

That change deletes the problem that stopped the project. The old plan needed
dozens of original papers, hundreds of hours of writing, and refused to copy
any of it — which is why the catalogue was empty. **In the new shape the
papers come from whoever runs the exam.** No content has to be written here
at all.

---

## How a real sitting runs

```
WRITTEN — one session, 2 hours 45 minutes, on paper
  Listening   6 parts · 35 Q · ~45 min  (35 + 10 to transfer)
  Reading     5 parts · 35 Q ·  60 min
  Writing     2 parts · 3 tasks · 60 min

SPEAKING — a separate session, at a computer, ~15 min
  4 stages: 1.1, 1.2, 2, 3 — 8 questions, recorded one at a time
```

**Decided since.** Speaking is modelled as **8 parts, one recording each**,
and the marking screen groups them back into the four official stages. That
and the three-task Writing shape are now in `spec.ts` — see
[marking.md](marking.md).

Speaking is officially taken apart from the written components, so splitting
them is not a compromise — it is what the exam does.

**Run it as one unbroken 2h45m sitting.** Splitting it in half would make the
mock easier than the thing it rehearses, and the endurance is a real part of
the difficulty. That is the same reasoning as the known gap in
`exam-rules.md` about Listening being played per-part rather than
continuously: where the platform is easier than the exam, say so rather than
pretend.

---

## What the platform does now

```
BEFORE                          AFTER
candidate sits it in browser    candidate sits it on paper
                                  (except Speaking)
answers typed into the page     answer sheets photographed
everything auto-marked          R + L auto-marked
                                  W + S marked by people
one shared admin password       roles: admin, writing examiner,
                                  speaking examiner
```

### The four sections, by route

| | How it is sat | How it is marked |
|---|---|---|
| Listening | paper | counted, automatically |
| Reading | paper | counted, automatically |
| Writing | paper, photographed | a human examiner, 3 marks |
| Speaking | **at a computer** | a human examiner, 4 marks |

Marking schemes are in [marking.md](marking.md).

---

## What survives

More of the existing work than the change suggests.

```
spec.ts         still the authority on shapes and durations
validate.ts     still decides a paper is well-formed — papers
                are now PRINTED from the platform rather than
                served, but they still have to be correct
grade.ts        still marks Reading and Listening, once the
                answers are data
parse / serialise, the import API, the editor, the library
                unchanged — authoring is the same job
media storage   now holds answer-sheet photographs
SpeakingRunner  the one candidate-facing runner still used
```

**"Published" changes meaning.** It used to mean *visible to candidates on
the site*. It now means *approved and ready to print for a session*. Same
mechanism, different thing unlocked.

PaperRunner and WritingRunner stop being the delivery route. They stay useful
for previewing a paper as a candidate would meet it.

---

## What is new

```
roles and permissions    a writing examiner must not see speaking,
                         and neither should see the other's marks
a candidate record       a person in a session, carrying four
                         section results from three different sources
answer-sheet images      stored against a candidate, a section and
                         a page
human mark entry         Writing and Speaking marks become INPUTS,
                         not computed values
the marking screens      descriptors beside the work being judged
an audit trail           who marked what, when, and what it was
                         before it changed
a results view           one candidate, four sections, one place
```

The audit trail has to exist **from the first result**, not be retrofitted.
A band that is disputed six months later needs a history, and results entered
before the trail existed will not have one.

---

## Getting answers off the paper

This is the one part with a real risk in it.

### Design the answer sheet so most of it needs nothing clever

```
multiple choice   A B C D    → a ticked box
True/False/NI     3 options  → a ticked box
matching          A-H        → a ticked box
gap fill          "pigment"  → handwriting ← the only hard case
```

Reading a ticked box is **optical mark recognition** — image processing, no
model, decades old, and what every real exam board uses. Roughly two thirds
of a paper's questions can be boxes if the sheet is designed for it.

**Design the sheet first.** That removes most of the risk permanently and
costs a page of layout work.

### What is left

Ten to fifteen handwritten gap answers per paper. Short words or numbers in
a box. Either a person types them, which takes about a minute and is right,
or a local vision model reads them **and a person confirms each one**.

The second is the same rule the PDF scanner already follows:

> **The machine proposes; the operator confirms.** — commit `8bb39fe`

And the same reason that scanner refuses image-only PDFs rather than OCR-ing
them: a paper quietly one page wrong is worse than one that was refused.
Here the stakes are higher — a misread gap answer changes a candidate's band.

---

## Keeping a script attached to a candidate

The dangerous failure is not a wrong mark. It is a **mismatch that shifts
everyone by one** and is noticed by nobody.

**Put the identity on the paper.** Print the sheets from the platform with a
code on every page:

```
candidate 047 · writing · task 1 · page 1 of 2
  encoded once as a QR
  printed once in digits
```

A photographed sheet then files itself — the software reads the code and
knows the candidate, the section and the page. Nothing to select, no separate
list to keep in step.

The printed digits are the fallback: if a code will not scan, a person reads
the number. One failure mode, one recovery.

Speaking needs none of this. The recording is made by the software, with the
candidate already identified, so the link exists at the moment of creation.

### Two checks worth having

- **Count before marking.** Thirty candidates registered, twenty-eight
  scripts uploaded — name the two. A missing script nobody notices becomes a
  zero.
- **Page count per candidate.** Four pages expected, three uploaded — flag
  it.

---

## Still open

None of these should be guessed at in code before being decided.

**How gap answers are read** — typed by a person, or read by a model and
confirmed.

**Blind marking.** Does an examiner see the candidate's name, or a number?
Hiding it costs nothing to build and removes the one bias that can be
removed. Recommended, not decided.

**Double marking.** Real boards put two markers on Writing and a third when
they disagree by more than a band. It is the main quality mechanism they
have. One marker is cheaper and less defensible.

**Who photographs, and when.** Logistics rather than software, but it decides
whether upload is per-candidate or a batch of forty.

---

## What this does not change

The two rules that have outlived everything else still hold, and apply more
strongly now that real results are involved:

**Nothing a machine produced reaches a candidate unseen.** Every route in
creates a draft; publishing is a person. A mark read by a model is a
proposal, not a result.

**No exam content is copied** from Cambridge, official UZBMB papers, or
commercial prep books. In this shape it barely binds — the papers come from
the centre running the exam — but it is why `reference/` stays gitignored.
