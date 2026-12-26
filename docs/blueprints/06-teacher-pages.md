# 06 — Teacher pages, redesigned

> **Status, 26 Dec:** the owner found these teacher mockups hard to follow. The teacher area gets
> its own redesign round, after admin, using the same patterns as `05-admin-design.md`.
> **The findings below still hold** (B1, M1–M13, R1–R6, Y1–Y4). **Don't build from these mockups.**

The teacher area redesigned: Your work, Review tests, one paper under review, the marking
queue and the marking screens. All of it uses the admin (work) look, is blind, and shows
the marking descriptors beside the work.

**The mockups** are a Design canvas for the owner to look at, with seven screens:
https://claude.ai/artifact/KtAHaWNwGNBtfsgWmcssKv
The same source files are in `docs/blueprints/mockups/teacher/` for Claude Code. They are
a *picture* of the target, not code to paste. Build them from `@/components/admin/ui`
inside `AdminShell`.

## What I read for this part

**Read in full:**
- **Teach area:** `src/app/teach/{layout,page}.tsx`, `teach/review/{page,actions}.ts(x)`, `teach/review/[id]/page.tsx`, `teach/mark/[section]/{page,actions}.ts(x)`
- **Components:** `src/components/teach/ReviewRun.tsx`, `src/components/admin/MarkingView.tsx`
- **Lib:** `src/lib/teach/{roles,review,work}.ts`, `src/lib/admin/sittings.ts` (the marking half)
- **Docs:** `docs/marking.md`
- **Content:** `content/mock-1/{speaking,writing}.txt`, and `content/mock-1/listening.txt` part 1

**Read in part:**
- `src/lib/admin/marking.ts` (`applyMarks`)
- `src/app/api/media/[id]/route.ts` (the code, without its comments)
- `src/middleware.ts` (the matcher)
- `src/lib/media.ts` (`saveMedia`)

**Screenshots I looked at:**
- `rehearsal/2-online-student` 30–35
- `rehearsal/7-teacher` 01, 02, 03, 07
- `audit/after` teach-en-desktop, teach-mark-writing-en-desktop, teach-review-en-narrow

**Not checked:**
- I did not read `lib/teach/gates.test.ts` line by line.
- I did not play any recording.

---

## A. What's wrong now

### A1. Blind marking leaks outside the screen (the most serious)

| # | Now | Must | Test |
|---|---|---|---|
| B1 | **Students' Writing photos and Speaking recordings are open to anyone who has the link.** `/api/media/[id]` checks nothing, and the middleware matcher covers only `/admin` and `/api/admin`. It answers with `cache-control: public, max-age=31536000, immutable`, so any proxy may keep a copy. A teacher whose role is removed keeps working links in their browser history. The ids are random UUIDs, so the links can't be guessed, but anyone a link reaches can open it. These files hold a candidate's voice and their handwritten name. | Candidate work gets its own route, `/api/work/[id]`. It serves a file only to the owner, to the teacher who holds that section, or to the student whose work it is. Answers are `private, no-store`. Exam files (paper audio, Speaking pictures) stay on `/api/media`. Existing `WritingPage` and `Recording` URLs move to the new route. | Signed out: `/api/work/<page id>` gives 404. A teacher without Writing asking for a Writing page also gets 404. |
| B2 | `markingItem` selects no student fields. That's right, keep it. | Keep, and pin it with a test. | Render the marking page with a fixture whose student is called "Zzname Testov": the HTML contains no "Zzname", no @username and no phone. |
| B3 | The handwritten name on the Writing photo shows to the teacher (the screen says so). | See T2: the answer sheet has a candidate-number box and no name line. The owner's check in Sittings becomes "the number on the paper matches #0018" (it was a name check, part 5 SI3). | — |

### A2. Your work (`/teach`)

| # | Now | Must |
|---|---|---|
| Y1 | Three cards, each with a blue "Open" button: three primary buttons on one screen (DESIGN §2). | One list. Only the oldest job gets the blue button ("Start with #0016"). Each row says how many are waiting and for how long. *Mockup 1.* |
| Y2 | When the owner opens a Teaching link, the shell drops their admin sidebar, leaving them with only "Your work". The owner's version of this screen is the `audit/after/teach-en-desktop` shot, whose sidebar shows only that group; the layout passes only `teaching(work)`. | The owner keeps the full panel sidebar (Workspace and Teaching) on every `/teach` page. |
| Y3 | A teacher whose role was removed is redirected to `/` with no word of why (shot `7-teacher/07`). | Show a plain status page in the work look: "You're not a teacher here any more" with a link home. |
| Y4 | Nothing tells a teacher in Telegram that work is waiting. | See T4. |

### A3. Review tests (`/teach/review`, `/teach/review/[id]`)

| # | Now | Must | Test |
|---|---|---|---|
| R1 | Eight blue "Review" buttons in a row (shot 01). | One button, "Continue: Mock 1 · Listening", at the top. Each row gets a progress bar and a plain "Open". *Mockup 2.* | — |
| R2 | **Listening has no recording to play.** `ReviewRun` shows the script only. Speaking shows no pictures, no for/against lists and no timings. Writing shows no image. Hearing the audio is exactly what reviewers must check before Job 4. | The left pane shows what the student meets, for every section: <ul><li>Listening: the part's audio player (scrub allowed here), plus the script, folded.</li><li>Speaking: its pictures, the for/against lists, and prep/speak times.</li><li>Writing: the task with any image.</li></ul> Use the runner's own part components in preview mode where they can be separated. Otherwise fix `ReviewRun` to draw the same things. *Mockup 3.* | Review a Listening part: an `<audio>` element points at that part's `audioId`. |
| R3 | Gap markers show raw: "The children's room is on the {1} floor." (shot 02). | Draw numbered answer boxes, as in the exam. | Snapshot: no `{` followed by a digit in the rendered review page. |
| R4 | Answers are shown in emerald, and the buttons use the student look (`buttonClass`, its own `card` string). DESIGN §2 allows zinc, blue, amber and red only, and §1 says a page belongs to one look. | Answers go in a side card ("Answers accepted — part 1"). Use `<Button>`, `<Card>` and `<Segmented>` from `admin/ui`. | — |
| R5 | "Needs changes" can be saved with no comment, which tells the owner nothing. | A comment is needed for "Needs changes", checked on the server too. "Good" needs none. | `saveReview(…, good=false, "")` is refused. |
| R6 | After the owner fixes a part, the teacher's old "needs changes" stays as it was. | Once the owner marks a Needs-changes row as fixed (part 5, F3), the teacher sees "fixed since, look again" on that section and part. | — |

### A4. Marking queue and screens (`/teach/mark/[section]`)

| # | Now | Must | Test |
|---|---|---|---|
| M1 | **No descriptors beside the work.** The marks panel says "Part 1.1 / 5" and nothing more. `docs/marking.md` says the screen *must* carry them, or "marking drifts to memory by the fifth candidate". | Each stage gets a **point ladder**: one row per point, each with its level anchor from `marking.md`. For example, stage 1.2: 5 Above B1, 4 Higher B1, 3 Lower B1, 2 Higher A2, 1 Lower A2, 0 no meaningful language. A "+½" control sits under it. Under the chosen point is the official descriptor text (T1) and the seven areas it covers. The anchors and areas go in `spec.ts` next to `speakingStages`, the one place exam numbers may live. *Mockup 5.* | Unit: the ladder for stage 3 has 7 rows (0–6), and the anchors match marking.md. |
| M2 | Speaking: the marker can't see the pictures the candidate answered about (Q4–7) or the for/against lists (Q8). | Show them above that stage's recordings. | — |
| M3 | Writing: the task text is not on the screen. The teacher sees only "Informal letter · about 50 words". | Show the task, folded open, above the page viewer. A task tab switches both the task and the page. *Mockup 6.* | — |
| M4 | "Score 0 / 75" shows before any mark is entered (shot 34). | The score appears only once every stage has a mark. Until then: "Score shows when all four stages have a mark". | — |
| M5 | A reload loses every mark typed so far. | Keep marks in `localStorage` per item (try/catch) until submitted, and clear them on submit. | Enter two marks, reload: they're back. |
| M6 | No sign of which recordings were played. | A "Played" / "Not played yet" pill per recording. Submitting with any unplayed shows a warning but is allowed (T5). | — |
| M7 | Recording times show "0:00 / 0:00" (shot 34). Either the rehearsal takes were under a second, or the WebM file carries no length (a known MediaRecorder gap). One shot can't tell which. | A player that uses the stored `seconds` for its length and can scrub, at 1× or 1.25×. Test with a real 30-second take. | — |
| M8 | **Two people can mark the same script.** `applyMarks` checks `state === "MARKING"` outside the transaction, then deletes and writes marks and sets DONE with no condition. If the owner and the teacher both submit, the second silently overwrites the first, and two audit lines are written. | Inside the transaction: `updateMany({ where: { id, state: "MARKING" }, data: { state: "DONE", … } })`. If the count is 0, refuse with "Already marked by someone else" and write no marks. Opening a script also holds it for 20 minutes (`openedById` and `openedAt`): others see "the owner opened it at 10:32" in the queue and can still go ahead. *Mockup 4.* | Two `applyMarks` at the same time: one succeeds and one is refused. One set of marks and one audit line. |
| M9 | A Speaking part that never uploaded is found only by scrolling. | The queue shows "7 of 8 · part 6 missing". On the screen, that part shows "No recording". The teacher can send it back to the centre with a note (T3). | — |
| M10 | Writing has no maximum (`/ —`), and the stepper accepts any number. | The Writing scale is now in (`06b`): **5 / 5 / 6** in `spec.ts`, with its descriptors beside each task like Speaking. The 0–75 conversion for Writing is still missing, so the result stays "raw" until a table is supplied. Task 2 being 6 or 5 is still open (06b). | `spec.ts` Writing maximums are 5, 5, 6, and the stepper stops there. |
| M11 | Dates use `toLocaleDateString` (part 5, A7). | `dates.ts`. | — |
| M12 | On a phone the queue comes first and the marks sit at the very bottom. | On a phone: stage chips that scroll, recordings in a stack, and a bottom sheet with the 0–5 points as large buttons plus a "Next: stage 2" button. *Mockup 7.* | Screenshot at 390 px. |
| M13 | Every server-action error here is lost in production (part 5, A1). | `{ ok, error }`. | — |

---

## B. The screens (what each mockup fixes)

1. **Your work.** One list, one blue button for the oldest job, and "Marked by you recently". It also spells out the three empty or blocked states in words.
2. **Review tests.** One "Continue" button, a progress bar per section, and states: *needs changes*, *not started*, *all good*, *fixed since — look again*.
3. **Review one paper.** Part tabs that show each verdict. On the left, what the student sees: audio player, form with numbered boxes, the script folded. On the right, the answers accepted, then Good / Needs changes, a comment (needed for Needs changes), and "Save and go to part 2".
4. **Marking queue.** A table of candidate, sat, where, recordings, waiting and status. It shows waiting time in amber when it's old, missing parts, and who has a script open. One blue "Start with #0016".
5. **Mark Speaking** (it works: click the stages, points and "+½"):
   - four stage tabs, each with its mark
   - the pictures and recordings for the stage, with played pills
   - the point ladder with level anchors, and the descriptor box
   - per-stage totals, the score only when complete, and Submit disabled until all four stages are marked
6. **Mark Writing** (it works):
   - three task tabs, each showing its task text from `writing.txt`
   - a page viewer with a number-only answer sheet
   - the mark stepper with "/ ?"
   - an amber note that the Writing criteria aren't loaded
7. **Mark Speaking on a phone.** Scrolling chips, stacked recordings, and a bottom sheet of points.

---

## C. Shared pieces to build

1. **`ScoreLadder`.** It takes the stage, from `spec.ts`, plus the value and onChange. It draws the rows, "+½", the anchor and the descriptor box.
2. **`WorkAudio`.** Uses the stored length, can scrub, plays at 1× or 1.25×, and reports `onPlayed` for the pill.
3. **`PageViewer`.** Zoom, rotate, flick between pages, and works by tap. The same viewer serves the owner's Sittings (part 5, SI3).
4. **`useDraftMarks(itemId)`.** Keeps marks in `localStorage`, wrapped in try/catch, and clears them on submit.
5. **`claimScript(itemId)` / `openedBy`.** The soft 20-minute hold (M8).
6. **`/api/work/[id]`.** The route for candidate work only (B1).

---

## D. Owner decisions (with my recommendation)

| # | Question | Recommend |
|---|---|---|
| T1 | The official Speaking descriptors. | **Done, 26 Dec.** The owner supplied the Speaking and Writing scales. Their text is in `06b-scoring-sources.md`. It goes into `src/lib/exam/descriptors.ts`, shown to teachers only. |
| T2 | The Writing answer sheet: a name on it, or a number only? | **A candidate-number box and no name line.** The owner checks the number, not the name. The candidate number already exists (`Sitting.number`). |
| T3 | A recording is missing. What can the teacher do? | **"Send back to the centre" with a note.** It goes to the owner's Today page. The teacher doesn't decide the mark for a part that's missing. |
| T4 | Tell teachers in Telegram when work is waiting? | **Yes, once a day at a time you set**, and only if something is waiting, e.g. "3 Speaking scripts waiting. The oldest is 2 days." |
| T5 | Must every recording be played before Submit? | **Warn, don't block.** |

Part 4 O1 (the Writing criteria) is half settled by `06b`: the maximums and descriptors are in. Still missing: the Writing raw → 0–75 table, and confirming Task 2 is out of 6 and not 5. Mockup 6 still shows "/ ?". Build it with the 06b maximums.

---

## E. Tests to add

- `/api/work/[id]`:
  - signed out gives 404
  - the wrong section gives 404
  - the right teacher gets 200 with `private, no-store`
  - the student whose work it is gets 200
  - the old `/api/media` URL for a WritingPage gives 404
- The marking page HTML contains no student name, username or phone (fixture).
- `applyMarks` run twice at the same time: one wins.
- `saveReview` with `good=false` and an empty comment is refused.
- The review page renders no `{n}` markers, and Listening has an `<audio>`.
- Ladder rows and anchors match `marking.md` for all four stages.
- Score text is hidden until all four stages are marked. 16 → 57 and 12.5 → 47, from the table.
- A removed teacher on `/teach` sees the status page, not `/`.
- The owner on `/teach/mark/speaking` still has the Workspace sidebar.
