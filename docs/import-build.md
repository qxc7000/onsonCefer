# Build: Import tests from PDF or photos

> **Where this sits.** [centre-build.md](centre-build.md) is the main plan.
> Its step 3 — staff accounts, roles and the audit trail — is **done**. This
> instruction is built next, before centre-build's step 4 (Telegram).

Instruction for the coding agent. Read it all before you start.
Build exactly what is described here and shown in the prototype. **Add
nothing else**: no extra screens, settings, options or features. Do not ask
the operator questions. If something isn't covered here, copy the prototype.
If the prototype doesn't show it, pick the simplest option and list it under
"Decisions I made" in your final report.

Prototype, built exactly like this:
https://claude.ai/artifact/UDRDokGkzrB2JQgvC2JRou
Click through all three steps before writing code. Same layout, same
components, same wording.

Put this file in the repo as `docs/import-build.md` and link it from README
and AGENTS.

---

## 0. Where this fits

- `docs/centre-build.md` stays the main plan. **Pause it after step 3, build
  this, then go back to its step 4.**
- Only the **super admin** can use import. Teachers get 403.
- Multilevel only.
- Use this only for tests the centre owns or has the rights to. The rule
  about `reference/` (no Cambridge, UZBMB or commercial content) does not
  change.

---

## 1. What it does

The operator uploads a PDF or photos. He picks which pages belong to which
test and section. The system reads the pages, builds the questions and
answers, crops pictures, and checks everything. Then it shows only what
needs him. He compares each part with the original page and publishes.

**The operator's only jobs:**
1. Pick the pages.
2. Fix what the system flags.
3. Tick that each part matches its page.

Everything else is automatic.

---

## 2. Do not touch

- `validate.ts` stays the only thing that decides whether a paper can be
  published.
- Everything imported is a **draft**. Publishing is a person pressing
  Publish.
- **No model ever judges another model's output.** All checks after
  reading are plain code.
- `spec.ts` stays the only source for part counts, question counts and
  shapes.

Existing tests must still pass. New logic gets tests (see §9).

---

## 3. Entry point

- On the Papers screen, add one button next to New paper: **Import from PDF**.
- It opens `/admin/papers/import/[jobId]`: a full-screen flow with a top
  bar and three steps, **Pick pages → Building → Review**. This matches the
  prototype's header exactly.
- An import job that isn't finished shows on the Papers screen as one line:
  "Import: <file name> · <step>". Clicking it reopens the job.

---

## 4. Step 1: Pick pages

**Upload**
- PDF, JPEG or PNG. Many photos at once, or one PDF.
- Convert HEIC to JPEG on the server, or refuse it with a clear message.
- Render PDF pages to images with poppler. `src/lib/scan/pdf.ts` already
  uses it.
- Keep the text layer of each PDF page if it has one.
- Store the page images with the existing media storage.

**Layout** (exactly as the prototype)
- **Left:** the page grid.
  - Above it: the file name, the page count, **Suggest from headings**, and
    **Upload PDF or photos**.
  - Each page shows its thumbnail and "Page n".
  - An eye button on hover opens the page large. Esc or a click closes it.
- **Right:** a panel titled **Tests in this file**.
  - One line of help text.
  - One card per test.
  - **Add test**, then a **Build n drafts** button at the bottom, with one
    line under it.

**Test cards**
- Each test has a colour. Use the prototype's colours, in order.
- Each card has five rows: **Listening, Reading, Writing, Speaking, Answer
  key**. Each row shows its pages as "pp. 3–5", or "None".
- A remove button appears when there is more than one test.

**Picking**
- Clicking a row makes it active.
- Clicking a page adds it to the active row.
- Clicking it again removes it.
- Shift-click adds every page from the last clicked page to this one.
- A page can belong to one row only. Picking it for another row moves it.
- Picked pages get a coloured outline and a tag such as "T1 · Reading".
- Empty rows are skipped.
- **Build** is disabled until at least one section row has pages.

**Suggest from headings**
- On a PDF with a text layer, use the existing scanner (`npm run scan` /
  `scan/ielts.ts`). Add Multilevel headings: "Listening", "Reading",
  "Writing", "Speaking", "Answer key", with test numbers.
- Fill the cards, then show the toast "Pages suggested from headings. Check
  them, then build."
- On photos, or on a PDF without text, show the toast "No headings found on
  photos. Pick pages by hand." Do not guess.

---

## 5. Step 2: Building

**Screen**
- A list of five stages, with a spinner, a tick, or waiting for each.
- The line "You can leave this screen. Drafts appear in Papers when they're
  ready."

**How the job runs**
- In the Node process, with a database row for state. There is no queue
  service and no worker, because the project rules say none.
- If the server restarts, an unfinished job restarts from its last finished
  stage.

**The five stages, in order, run for each section that has pages:**

1. **Reading text from the pages**
   - If a page has a text layer, use it exactly. No model.
   - If it's a photo or a scan, a vision model reads it.
   - Keep this raw text. Stage 5 needs it.
2. **Building questions and answers**
   - A model turns the raw text into the paper text format, using
     `docs/text-to-paper-prompt.md`.
   - Answers come from the Answer key pages and are matched by question
     number.
   - Parse it with `parse.ts`.
3. **Finding and cropping pictures**
   - For Speaking parts 1.2 and 2, and Writing tasks with a picture.
   - A vision model returns the picture's box on the page. Crop it on the
     server and attach it to the right part.
4. **Checking each test is complete.** Plain code, no model:
   - `validate.ts`.
   - Every part the section needs, from `spec.ts`, is present.
   - Every question has an answer.
5. **Matching every word against the pages.** Plain code, no model:
   - Every word in the built passages, questions and options must appear in
     the raw text from stage 1.
   - Anything that doesn't is listed as a problem, with its part and
     question.

**Retries**
- If stages 4 or 5 find errors, the model in stage 2 may retry **at most 2
  times**.
- Each retry must have **fewer errors than the one before**, or it stops.
- Whatever is left becomes issues for the operator.

**AI models**
- Put every model call behind one small interface (`readPage`,
  `structure`, `findPictures`). The operator hasn't chosen the provider yet.
- Implement the local open-weights option the project docs already plan.
- If no model is configured, stage 1 fails on photo pages with "Reading
  photos needs an AI model. Not configured.". Text-layer PDFs still work up
  to stage 2.
- Never fall back to guessing.

**Drafts**
- Each picked section becomes **one Paper draft**: Multilevel, with that
  section.
- Title: `<file name> · Test N · <Section>`.
- The drafts are real papers, so they show in Papers with the tag
  "Imported · review".

---

## 6. Step 3: Review

**Left: the draft list**
- The header line "n drafts from <file>".
- One row per draft: the test colour, "Test N · Section", and a status
  badge:
  - **Needs you · n** (amber)
  - **To check** (grey)
  - **Checked** (blue)
  - **Published** (solid blue)
- **Back to pages** at the bottom.

**Right: the open draft**
- A heading "Test N · Section", a Multilevel badge, and **Publish** at the
  right.
- **Issues card.** One row per issue. Only these kinds, each with its own
  fix in the row:

| Issue | Fix in the row |
|---|---|
| "Part n not found. Did you miss a page?" | **Pick pages** button, back to step 1 |
| "Page n looks like Listening, not Reading." | **Pick pages** |
| "Upload the Listening audio. A PDF can't hold sound." | **Upload audio**. This uses the existing upload, keeps the filename and attaches the file to the paper. |
| "No answer key picked. Type the 35 answers." | A text area plus **Save answers**. Parse "1 B, 2 TRUE, 3 library …", one answer per question number. Saving fixes this issue for every draft of the same test. |
| "Question n: the answer in the key is unclear. Type it." | An input plus **Save** |
| "Check n picture crops." | Shows the real crops, plus **Crops look right** |
| Validator errors and source-match problems | The message, with part and question, and **Pick pages** |

  A fixed issue gets crossed out, with a "Fixed" badge.
- One line under the card: "Fix n things above, then tick each part below
  after comparing it with the page. Publish unlocks when both are done."
- **One card per part:**
  - The header shows the part label, "page n", and the **Matches the page**
    tick box.
  - Left: the original page image.
  - Right: the rebuilt part with its answers shown. Use the real paper data
    with the same styles as the prototype.

**Publish**
- Enabled only when **no issues are open** and **every part is ticked**.
- It goes through the normal publish path, so `validate.ts` still decides.
- An imported draft can't be published from the editor either until its
  parts are ticked. The editor's Publish shows "Review this import first"
  and links here.

**Re-picking**
- After **Back to pages** and Build again, rebuild only the sections whose
  pages changed.
- Ticks and fixes on unchanged drafts stay.

---

## 7. Data model

Add these in Prisma, with a migration. Names are suggestions.

```
ImportJob    id, fileName, createdById, step (PICK | BUILDING | REVIEW | DONE),
             stage (0–5), error?, createdAt
ImportPage   id, jobId, index, mediaId, textLayer?, suggested (json?)
ImportTest   id, jobId, number, color
ImportSlot   id, testId, section (L | R | W | S | KEY), pages (int[])
ImportDraft  id, jobId, testId, section, paperId?, rawText, attempts,
             issues (json: kind, message, part?, question?, fixed),
             partsChecked (json), pagesHash
```

`pagesHash` is how re-picking knows which sections changed.

AuditLog (from `centre-build`): log job created, draft built, issue fixed,
part ticked, and published.

---

## 8. Look

- Copy the prototype exactly: zinc neutrals, blue, amber for "needs you",
  one colour per test, Inter, with Source Serif for exam text in the
  rebuilt view.
- Same badges, buttons, cards and wording.
- Check it at 1280px wide, and stacked at 900px.

---

## 9. Build order

1. Data model and migration. Upload. Rendering pages. The Step 1 screen
   with picking, built exactly like the prototype.
2. Suggest from headings, using the existing scanner with Multilevel
   headings added. Tests.
3. The job runner and the five stages, behind the model interface. Stages 4
   and 5 get tests: source match must catch an invented word, and the
   completeness check must catch a missing part.
4. Retries, with the fewer-errors rule. A test for it.
5. The Step 3 screen, with every issue fix and the ticks.
6. Publish gating, both here and in the editor. A test for it.

---

## 10. Check in a browser before you say it's done

1. Upload a PDF that has a text layer. The pages appear. Suggest from
   headings fills the cards correctly.
2. Pick Listening pages 3–5 using shift-click. The tags show "T1 ·
   Listening".
3. Pick Reading but leave out one page. After Build, "Part n not found"
   appears.
4. Change one word in a built passage in the database. Source match flags
   it.
5. Leave the Answer key empty. The type-answers issue appears, and saving
   fixes it on both the Listening and Reading drafts.
6. Upload audio from the issue row. The filename is kept.
7. Publish stays disabled until every issue is fixed and every part is
   ticked. The editor's Publish is blocked for the same draft.
8. Upload photos with no model configured. You get the exact "Not
   configured" message, and nothing is guessed.
9. Leave the Building screen and come back. The job is still running, or
   finished.
10. All tests pass, old and new.

**Your final report**, in short plain sentences:
1. What you built.
2. "Decisions I made".
3. What is still waiting on the operator.

---

## 11. Still waiting on the operator

Don't guess these.

- **Which AI reads photos:** a local model, or a paid online one. Build
  behind the interface. The local one comes first.
- **Not in this task:** adjusting a picture crop by hand. If a crop is
  wrong, the operator replaces the picture in the paper editor after
  import.
