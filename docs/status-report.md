# Status report

Written 12 December 2026, for the designer.

Everything below was checked today against the running app and the
database. Where it says "done", it says how it was checked.

---

## 1. Done and working

### docs/centre-build.md

| Step | State | How it was checked |
|---|---|---|
| 1. Git remote | **Not started** | 32 commits, `git remote -v` is empty. `gh` is not installed on this machine and no repo URL has been supplied. |
| 2. `spec.ts` shapes and conversions | **Done** | Tests and browser. Speaking is 8 parts, Writing is 3 tasks, images and for/against lists are allowed on Speaking parts, and the Speaking raw-to-75 lookup is in. 61 tests on `spec.ts` alone. Seen in the browser: a new Speaking paper is born with 8 parts at the right times. |
| 3. Users, roles, login, server checks, AuditLog | **Done** | Tests and browser. Signed in as the Writing teacher: she reached her own queue, and was refused the admin panel, the Speaking queue, and both APIs with 403. 16 audit rows exist. |
| 4. Telegram bot, login tokens, QR login | **Not started** | Nothing in the codebase mentions grammY, a bot token or a login token. There is no bot. |
| 5. Sittings and the student flow S1–S4 | **Partly** | The data model is done and the admin side reads it: Sitting, SittingSection, WritingPage, Recording, Mark and TelegramSend all exist, with 6 sittings and 15 sections seeded. **The student half does not exist.** There is no QR screen, no choose-mock screen, no finish screen, and no Speaking upload from a candidate. |
| 6. Admin Sittings: list, details, Writing upload | **Done** | Browser. Filtered by date and status, opened a row, uploaded two photos, dragged to reorder (the order changed in the database and wrote a `pages.reorder` audit row), and sent to the teacher — the amber tag went grey and the pages locked. |
| 7. Teachers screen | **Partly** | Browser. Both slots show the real teacher, login and queue length. **Add, Change teacher and Reset password have not been exercised** — the actions are written and guarded, but no one has clicked them end to end. |
| 8. Teacher queues and marking | **Done** | Browser, twice. See section 2. |
| 9. Result calculation and Telegram send, with Resend | **Partly** | The scores are right and the exact message is built and shown in the panel. **Nothing is ever sent**, because there is no bot. Every attempt writes a failed `TelegramSend` row, which is why #143 shows a red "Not sent". |
| 10. Delete the old admin redirect stubs | **Not started** | `/admin/tests`, `/admin/media` and `/admin/submissions` are all still there, all redirecting to `/admin`. |

### docs/import-build.md

Every step is **not started**. There is no `ImportJob`, `ImportPage`,
`ImportTest`, `ImportSlot` or `ImportDraft` model, no import route, and no
model interface. The Papers screen has an **Import from PDF** button and it
leads nowhere.

---

## 2. Marking

**Yes to all four. Checked in the browser today, on the Writing queue.**

What happened, in order:

1. The queue held #142, #139, #141. I opened #142.
2. Typed 4, 8 and 11. The panel showed **Total 23** and
   "Conversion to 75 not set", which is correct — the official Writing
   maximums are unknown, so no score out of 75 is invented.
3. Pressed Submit marks.
4. The queue became #139, #141 and the next candidate opened by itself.

What the database holds now:

```
#142 writing  state=DONE  rawScore=23  score75=null
              markedById set   markedAt set
marks         1.1=4/null  1.2=8/null  2=11/null
audit         mark.submit, after = {"marks":[…],"rawScore":23}
```

`score75` is null on purpose and `maxValue` is null on each mark, because
the official Writing criteria have not been supplied. The same flow on
Speaking gave 17 of 21 and converted to **61 / 75**, which is exactly what
UZBMB's published table says for 17.

It all happens in one transaction, so a mark cannot be stored without its
audit row.

---

## 3. Papers

**The "In use" flag is not built.** Nothing in the schema or the code marks
a paper as the one a sitting should use. A `SittingSection` has a `paperId`
column ready for it, and it is null on every row.

In the database today:

| Exam | Section | Papers | Published |
|---|---|---|---|
| Multilevel | Listening | 6 | 0 |
| Multilevel | Reading | 3 | 0 |
| Multilevel | Writing | 1 | 0 |
| Multilevel | Speaking | 1 | 0 |
| IELTS | Listening | 1 | 0 |
| IELTS | Reading | 4 | 0 |
| | **Total** | **16** | **0** |

**Nothing is published, and there is almost no content.** 3 questions exist
across all 16 papers. Most are empty scaffolds with a title and nothing
else. The Writing and Speaking papers were created today only so the
runners could be photographed for this report.

---

## 4. Student side

Everything a candidate can reach today.

### Routes

| Route | What it does | What it looks like |
|---|---|---|
| `/` | The landing page. | Full-bleed deep blue hero with a repeating arrow pattern, "Multilevel" set very large in white, one yellow pill button. The only decorated page on the site. |
| `/test` | Pick Multilevel or IELTS. | White. Two bordered cards side by side, each listing the four sections with their shapes and times, read from `spec.ts`. |
| `/test/[exam]` | Pick a section. | White. Four cards in a 2×2 grid. Each has a "Not ready" pill and the line "Being written", because nothing is published. |
| `/test/[exam]/[skill]` | The papers in that section. | White, and **currently empty** — a dashed box reading "No Multilevel Reading papers published yet." |
| `/test/[exam]/[skill]/[slug]` | Sits the paper. Picks the runner by skill. | See the runners below. |
| `/faq` | Eight questions. | White. Stacked bordered cards, question bold, answer grey. |
| `/account` | A placeholder. | White. Heading "Accounts are not ready yet", a paragraph, one yellow button. There is no sign-in for students at all. |
| `/account/submissions/[id]` | Reads back a saved Writing or Speaking submission. | Not reachable in practice — nothing publishes, so nothing submits. |

### Components

| File | What it does | What it looks like |
|---|---|---|
| `PaperRunner.tsx` (643 lines) | Listening and Reading. Holds every answer in memory, marks on submit, never saves. | Two panes split down the middle: passage or audio on the left, questions on the right. A row of part tabs across the top, each showing answered-of-total. One clock. Listening adds a transfer phase at the end. |
| `WritingRunner.tsx` (352 lines) | Writing. Three tasks, free movement, one submit. | Same two panes: the task on the left, a big textarea on the right. Tabs read "Task 1 0/50", "Task 2 0/120", "Task 3 0/180" — the targets come from `spec.ts`. Live word count above the box, and a line underneath saying how many more are needed. |
| `SpeakingRunner.tsx` (500 lines) | Speaking. One take per part, no going back, no second attempt. | A cover sheet asks for the microphone, then each part fills the screen: the question, a prep countdown if the part has one, then recording with a countdown. Moves on by itself. |
| `exam/shell.tsx` (253 lines) | The chrome all three share. | Exports the cover sheet, the runner header, the clock pill, the part tabs and the two button styles. **Change this and all three runners change.** |
| `exam/AudioPart.tsx` (171 lines) | The Listening player. | A single player with the play count beside it. Multilevel allows two plays, IELTS one. No scrubbing. |
| `exam/SpeakerTest.tsx` (76 lines) | A "can you hear this" check before Speaking starts. | Small, plain, one button. |
| `SiteHeader.tsx` | The header on every page that is not an exam. | White bar, wordmark left, two pills centred, a yellow "Sign in" right — which goes to the placeholder above. |
| `RandomTestButton.tsx` | "Pick one for me" on a section's paper list. | A single button. Currently never has anything to pick. |

**The exam pages deliberately drop the site header.** Once the clock starts,
the only chrome is the runner's own bar.

---

## 5. Student UI files

In **`ui-for-designer.zip`**, with a `README.md` explaining the layout. It
holds the three runners, the shared `exam/` chrome, `SiteHeader`,
`RandomTestButton`, the root layout, `globals.css`, the route that chooses a
runner, and the four `lib/exam` files they depend on — `types.ts`,
`spec.ts`, `words.ts` and `paths.ts`.

---

## 6. Screenshots

Twelve, all at 1366 wide, in `screenshots/` inside the same zip.

The browser viewport is 1366×625 rather than 1366×768, because Chrome's own
toolbars take the rest of an 768px-tall window. The width — the part that
decides the layout — is exact.

Two could not be taken:

- **The Speaking runner mid-recording.** It needs microphone permission, and
  granting it opens a dialog that can wedge the automated session.
- **A real finish screen.** See the bug below.

---

## 7. Known bugs, shortcuts, and what looks wrong

### Bugs

**Submitting from the admin preview always fails.** Press Submit in
`/admin/papers/[id]/as-candidate` and you get a red
"Your paper did not save. No such paper." The submit endpoint looks the
paper up with `publishedPaperId()`, and a preview is by definition a draft,
so it can never match. Either the button should not be offered in a preview,
or the message should say it is a preview. As it stands it reads like data
loss. Screenshot 12.

**The two previews disagree.** A Reading paper previewed as a candidate goes
straight into the runner with a PREVIEW badge. A Writing or Speaking paper
shows the public site header and the cover sheet first. Same route, two
different experiences.

**Seeded Speaking recordings have no questions.** The marking screen reads
"Question 1 / Question 1" because the sample sittings have no paper attached
and the code falls back to the part number. Real papers will fill this in.

### Shortcuts

**The sample sittings are generated.** `npm run seed:sittings` writes six
students and their sittings, with handwriting drawn as PNGs and three
seconds of silence standing in for each recording. None of it is real.

**`resendResult` always fails on purpose.** It records the attempt and
throws "Telegram is not configured", rather than pretending.

**`awaitingWritingUpload()` was a function returning zero** for a while so
the sidebar count had something real to call. It now counts properly.

### What looks wrong to me

**The landing page and the app look like two products.** The landing page is
deep blue with a yellow accent. Everything else — the exam pages, the whole
admin panel — is white with a blue accent. A candidate crosses that line on
their first click. This is the thing I would most want a designer to settle.

**The student side has not been touched since the direction changed.** All
three runners still assume a candidate sitting a paper alone at home. The
plan in `centre-build.md` is a centre, a Telegram login, and Writing on
paper. The Writing runner in particular is now wrong: it offers a textarea,
and the plan says Writing is written by hand and photographed.

**`/account` promises something that does not exist.** It says results are
saved and a link is the way back to them. Nothing publishes, so nothing
submits, so there is never a link.

**The empty state is the normal state.** Every section page says "no papers
published yet". That is the honest thing to show, but it means the student
side has never been seen with real content in it.

---

## 8. What I need from the operator

1. **The GitHub repo URL.** 32 commits exist on this laptop and nowhere
   else. One disk failure is the whole project.
2. **A Telegram bot token and username**, from @BotFather. Step 4 cannot be
   tested without one, and steps 5 and 9 depend on step 4.
3. **The official Writing criteria** — the per-task maximums and the
   conversion to 75. Until they arrive, Writing shows a raw mark and says
   the conversion is not set. The file is on the UZBMB site:
   `gov.uz/oz/uzbmb/sections/view/49531`, *yozish bo'limi uchun baholash
   mezonlari yangi format*. **Do not let anyone estimate these.**
4. **Which model reads photos** for the import flow: a local open-weights
   one, or a paid API. The docs lean local-first.
5. **A decision on the student side.** The runners were built for a
   candidate at home. The plan is now a centre. Someone should say whether
   the public site survives at all, because a designer redrawing those
   screens needs to know if they are being redrawn or deleted.
