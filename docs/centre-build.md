# Build: onsonCefer mock exam centre

> **This is the live plan, written December 2026.** It supersedes the open
> questions in [the-paper-exam.md](the-paper-exam.md) and narrows the paper
> pivot: Listening, Reading and Speaking are sat **on the computer**, and only
> Writing is on paper. OMR and handwriting OCR are out of scope. Step 2 of the
> build order below — the `spec.ts` shapes, the conversions and their tests —
> **is done**; everything after it is not.

Instruction for the coding agent. Read it all before you start.
Build. Do not ask the operator questions. Where this document doesn't decide
something, copy what the prototype does. If the prototype doesn't show it,
choose the simplest option and write it under "Decisions I made" in your
final report.

Clickable prototype of every screen in this document:
https://claude.ai/code/artifact/6c4806e3-f1b7-4740-b4a7-2e1d568d1cc2
Open it and click through all four views before you write any code.

---

## 0. What this covers, and what it doesn't

**Covered here:** students taking mocks at the centre, Telegram login, Writing
photo upload, teacher marking, scoring, and sending results.

**Not covered here.**
- How papers (tests) are written and added. This is the Papers screen and
  the editor.
- **PDF import** — now its own instruction, [import-build.md](import-build.md).
  It is built after step 3 of the build order below, before step 4.
- OCR of answer sheets, OMR, payments.

Until then, the existing paper editor stays as it is. Do not redesign it in
this task.

---

## 1. The product in one paragraph

A learning centre runs Multilevel (UZBMB, CEFR) English mock exams on its own
computers:
- **Listening, Reading and Speaking** are taken on the computer.
- **Writing** is written on paper. The operator collects the papers,
  photographs them, and uploads the photos to the right student.
- **Listening and Reading** are marked automatically.
- **Writing** is marked by one Writing teacher, and **Speaking** by one
  Speaking teacher.
- When every section a student took is marked, the result is sent to the
  student on Telegram.
- A student can take a full mock (all four sections) or a single section.

---

## 2. Do not touch

- `src/lib/exam/validate.ts`. It alone decides whether a paper can be
  published.
- The import API and its rules: drafts only, no publishing route, a live
  paper returns 409.
- The rule that no exam content is copied from Cambridge, UZBMB or
  commercial books. `reference/` is format reference only.
- The rule that no band is invented. If the official conversion isn't in
  `spec.ts`, show the raw mark and say so. Never make up a number.

Existing tests must still pass. New logic gets tests (see §12).

---

## 3. Decisions already made

These are the operator's decisions. Do not reopen them.

| # | Decision |
|---|---|
| 1 | Multilevel only for this work. IELTS stays in the code but gets no new screens. |
| 2 | Listening, Reading, Speaking on the computer. Writing on paper. |
| 3 | Students log in with **Telegram**, using a QR code and the bot. No phone number, no password, no email. |
| 4 | Results are sent by the **Telegram bot**. The student sees nothing until every section of their sitting is marked. |
| 5 | Roles: **Super admin**, **Writing teacher**, **Speaking teacher**. |
| 6 | Exactly **one** Writing teacher and **one** Speaking teacher. Only the super admin creates or changes them. |
| 7 | **Single marking.** One teacher marks each piece of work. No second marker. |
| 8 | Teachers see only their own section, and see a **candidate number**, not the name. (The Writing photo still shows the handwritten name. That's accepted.) |
| 9 | The **operator** uploads Writing photos from the admin panel. He finds the student by date, by name, or by number. |
| 10 | A student can take a **full mock** or **one section only**. |
| 11 | Speaking = **8 parts, one recording each**. This is option A from `docs/handoff`. |
| 12 | Writing = **3 tasks**: 1.1, 1.2 and Part 2. |
| 13 | A teacher's marks are **final when submitted**. Only the super admin can reopen them, and that is logged. |

---

## 4. Exam facts

`spec.ts` must hold these, and nowhere else.

### Section shapes (Multilevel)

| Section | Shape | Time |
|---|---|---|
| Listening | 6 parts, 35 questions | 35 min + 10 transfer (keep current spec value). Plays twice. |
| Reading | 5 parts, 35 questions | 60 min |
| Writing | 3 tasks: **1.1** informal letter, about 50 words · **1.2** formal letter, 120–150 words · **2** forum post, 180–200 words | 60 min for all three |
| Speaking | 8 parts, below | about 15 min |

### Speaking parts (new official format)

| Spec part | Official part | Prep | Speaking time | On screen |
|---|---|---|---|---|
| 1 | 1.1 Q1 | none | 30 s | question |
| 2 | 1.1 Q2 | none | 30 s | question |
| 3 | 1.1 Q3 | none | 30 s | question |
| 4 | 1.2 Q4 | none | **45 s** | question + 2 pictures |
| 5 | 1.2 Q5 | none | 30 s | question + same 2 pictures |
| 6 | 1.2 Q6 | none | 30 s | question + same 2 pictures |
| 7 | 2 | 60 s | 120 s | 1 picture + 3 questions shown together |
| 8 | 3 | 60 s | 120 s | one argument with a "for" list and an "against" list |

The marking screen groups the 8 parts back into the official four: 1.1 is
parts 1–3, 1.2 is parts 4–6, 2 is part 7, 3 is part 8.

Note: Speaking parts 4–6 and 7 need **images**. The engine currently allows
images only in Writing. Allow an image on Speaking parts too. This is a
small, deliberate change to the model, and it needs a validator rule and a
test.

### Scoring

- **Every section is scored out of 75.**
- **Listening and Reading:** count correct answers, then convert to 75.
  - The real exam uses a Rasch model, which we can't reproduce.
  - Use the conversion table in `docs/marking.md`. If it has none for
    Listening and Reading, use this approximate agency guide and label it
    "approximate" on every result:

    | Correct (of 35) | Score (of 75) |
    |---|---|
    | 28–35 | 65–75 |
    | 18–27 | 51–64 |
    | 10–17 | 38–50 |
    | 0–9 | 0–37 |

    Interpolate linearly inside each row.
- **Speaking:** four marks, part 1.1 /5, 1.2 /5, 2 /5, 3 /6, total /21.
  Convert to 75 with the table in `docs/marking.md`. Do not interpolate
  where that file says not to.
- **Writing:** one mark per task.
  - The point value of each task in the new 3-task format is **not yet in
    the repo.**
  - Add the official criteria to `spec.ts` when the operator supplies them.
    They are on the UZBMB site: gov.uz/oz/uzbmb/sections/view/49531, the
    "yozish bo'limi uchun baholash mezonlari yangi format" file.
  - Until then, the Writing task maximums and the conversion to 75 are
    `null`. The marking screen then asks for raw marks only, and the result
    shows the raw Writing mark with the line "Official conversion not set".
  - Do **not** copy the prototype's sample maximums (6/12/18) into the code.
- **Level** = average of the section scores the student took:
  - C1: 65–75
  - B2: 51–64
  - B1: 38–50
  - Below 38: "Below B1", with no level.
  - For a single-section mock, show that section's score and the level that
    score would give, labelled "this section only".

---

## 5. Roles and logins

Replace the single shared `ADMIN_PASSWORD` login with user accounts.

| Role | Logs in with | Can see | Can do |
|---|---|---|---|
| Super admin | login + password | everything | everything; creates and changes teachers; reopens marks |
| Writing teacher | login + password | Writing queue only, by candidate number | mark Writing |
| Speaking teacher | login + password | Speaking queue only, by candidate number | mark Speaking |
| Student | Telegram (QR) | their own sitting while taking it | take the mock |

- Seed the first super admin from `ADMIN_PASSWORD` on first run. The
  "unset password throws" behaviour stays.
- Store passwords hashed with the existing `admin/password` code.
- A teacher account can be deactivated. A deactivated teacher can't log in,
  and their past marks stay attributed to them.
- Enforce every permission **on the server**, in every route and action. A
  teacher calling a Writing endpoint for Speaking work gets 403. Write tests
  for this.

---

## 6. Telegram

### Login (shared centre PCs)

1. The student PC opens `/start`. The server creates a one-time login token:
   random, expires in 2 minutes, single use.
2. The PC shows a QR code for `https://t.me/<BOT_USERNAME>?start=<token>`.
3. The student scans it, Telegram opens the bot, and they tap **Start**.
4. The bot receives `/start <token>` and stores the student's Telegram user
   id, first name, last name and username. It marks the token as confirmed
   and replies: "You're logged in on the centre computer."
5. The PC polls the token's status every 2 seconds (or uses SSE). Once it's
   confirmed, the PC starts a student session.
6. The session ends when the sitting is finished, or after 15 minutes of
   inactivity on the choose-mock screen. Then the PC goes back to the QR
   screen.

Do **not** use the Telegram Login Widget. On a shared PC it can leave one
student's Telegram signed in for the next.

### Bot

- Library: `grammY`.
- Use **long polling**, so it works without a public URL while the site runs
  on the centre's own machine.
- Environment: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`. If they are
  unset, the student login screen shows "Telegram is not configured" to
  staff. It does not fall open.
- The bot only:
  - confirms logins
  - sends results
  - answers `/start` without a token with one line explaining it is for the
    centre's computers.

### Result message

Sent once, when the last section of a sitting is marked:

```
onsonCefer · mock result
10 Dec · Full mock

Listening: 58 / 75
Reading: 52 / 75
Writing: 47 / 75
Speaking: 54 / 75

Average: 52.8 → B2
```

- A single-section mock shows one line, then "Level (this section only): B2".
- Approximate or missing conversions carry their note, for example
  "Listening and Reading are approximate".
- If sending fails, the sitting shows "Not sent" with a **Resend** button for
  the super admin. Log every attempt.

---

## 7. Data model additions

Add these in Prisma, with a migration. Names are suggestions.

```
User           id, name, login (unique), passwordHash,
               role (SUPERADMIN | WRITING_TEACHER | SPEAKING_TEACHER),
               active, createdAt
Student        id, telegramId (unique), firstName, lastName, username, createdAt
LoginToken     token, status (PENDING | CONFIRMED | USED | EXPIRED),
               studentId?, expiresAt
Sitting        id, number (auto, shown as #0144), studentId, date,
               kind (FULL | SINGLE), resultSentAt?, createdAt
SittingSection id, sittingId, skill, paperId,
               state (IN_PROGRESS | AWAITING_UPLOAD | MARKING | DONE),
               submissionId? (the existing Submission for L/R/S answers),
               rawScore?, score75?, markedById?, markedAt?
WritingPage    id, sittingSectionId, mediaId, order, uploadedById, uploadedAt
Recording      id, sittingSectionId, part (1–8), mediaId, seconds
Mark           id, sittingSectionId, key ("1.1", "1.2", "2", "3"), value, maxValue?
AuditLog       id, userId, action, entity, entityId,
               before (json), after (json), at
TelegramSend   id, sittingId, ok, error?, at
```

- **Audit from the first result.** Write an AuditLog row for:
  - every mark submitted or reopened
  - every page uploaded or removed
  - every teacher created, changed or deactivated
  - every result sent or resent

  Never update an AuditLog row.
- Writing photos and recordings use the existing media storage on disk,
  with byte-range serving, and keep their original filenames in `MediaName`.

**Which paper a sitting uses.** The Papers screen marks **one published
paper per section as "In use"**. A new sitting takes the in-use paper for
each of its sections and stores its id. If a section has no paper in use,
the student can't choose it, and the choose screen shows it as unavailable.
How papers are made is the separate task in §0. This "In use" flag is the
only change to Papers here.

---

## 8. Student screens (centre PC)

Use the same visual system as the prototype: standard product UI, zinc
neutrals, one blue accent, Inter, with Source Serif for exam text.

**S1 · Log in**
- QR code in the middle. Heading "Log in with Telegram".
- One line explaining: scan it, tap Start, and this screen logs you in.
- A small line saying the result will be sent to this Telegram account.
- Refresh the QR code when the token expires.

**S2 · Choose mock**
- "Hi, <first name>".
- Radio cards for: Full mock, and each section on its own.
- Show each card's time. Grey out a section if no paper is in use for it.
- **Start** button.

**S3 · Section screens**
- A top bar shows the section name, a step indicator (full mock only) and
  the clock.
- Order for a full mock: Listening → Reading → Writing → Speaking.
- **Listening and Reading:** the existing `PaperRunner`, unchanged in
  behaviour. When it finishes, mark it, store the result on the
  SittingSection, and go to the next section.
- **Writing:**
  - Show the three tasks (1.1, 1.2, 2) on screen, with word guidance, and
    the 60-minute clock.
  - Show a notice at the top: "Write on the paper you were given. Write
    your **full name** at the top of every page."
  - No typing. A button reads **I've handed in my paper**.
  - The section becomes AWAITING_UPLOAD.
- **Speaking:**
  - Before part 1, run the existing `SpeakerTest` microphone check.
  - Then the 8 parts strictly in order, with no going back. Each part shows
    its question (and pictures or lists), a preparation countdown if it has
    one, then recording with a countdown.
  - Record with `MediaRecorder`, and upload **each part as soon as it ends**.
  - Retry a failed upload 3 times. If it still fails, stop and show "Call
    the desk". Never lose a recording silently.
  - The section becomes MARKING once all 8 are stored.

**S4 · Finished**
- "You're finished."
- If they took Writing: "Hand your Writing paper to the desk."
- "Your result will come to Telegram (@username) once marking is done."
- A **Next student** button logs out and returns to S1.

Students never see scores on the PC.

---

## 9. Super admin screens

### The sidebar

The old "no sidebar" rule is replaced. The super admin now has three areas,
so he needs one.

- Left sidebar, **220px** wide, full height, **zinc-50** background, 1px
  border on the right.
- Top: the logo square and "onsonCefer".
- Three items, each a `lucide-react` icon and a label:
  **Sittings** (list) · **Papers** (file) · **Teachers** (users).
- Sittings carries a small **amber count**: how many sittings still need
  Writing photos. **Hidden when it is zero** — a zero is not work to do.
- The active item is white, 1px border, small shadow, dark text. The others
  are grey, with a grey hover.
- At the bottom: the user's name, "Super admin" under it, and **Log out**.
- Under **760px** the sidebar becomes a row of tabs across the top.
- Copy the look from the centre prototype, view "Super admin".

Nothing else goes in it. No dashboard, no settings, no extra links.

**Teachers get no nav sidebar.** Their screen is their queue list on the
left, as in the prototype, with their name and Log out at the bottom of it.

**Import from PDF is full screen, with no sidebar.** Its top bar reads
"Papers / **Import from PDF**", and Papers goes back. See
[import-build.md](import-build.md).

### Sittings (home screen after login)

- **Filters:**
  - a date picker that defaults to today, plus an "All dates" button
  - a search box for name or candidate number
  - a status filter: All / Writing photos needed / Being marked / Result sent
- **Table columns:** No. · Name + @username · Mock · Date · Sections · Result.
- **Sections column:** one small tag per section.
  - Marked: blue, with the score, e.g. `L 58`.
  - Photos needed: amber, `W upload`.
  - With a teacher: grey, `S marking`.
- **Result column:** Waiting / Sent / Not sent (with Resend).
- **Sidebar count:** the Sittings item shows how many sittings still need
  Writing photos.
- **Clicking a row** opens a details panel on the right. It's on the same
  page, not a new one.

**Details panel**

- The header shows the number, date, mock type, name and @username.
- There is one row per section, with its state or score.
- **The Writing row, while photos are needed:**
  - An upload area: click or drag. Several images at once. JPEG and PNG.
    Convert HEIC to JPEG on the server, or reject it with a clear message.
  - Thumbnails, numbered in order, each with a remove button. Let the
    operator drag to reorder.
  - The line "Check the name written on the paper matches <name>."
  - A **Send to writing teacher** button. It's disabled until there's at
    least one page. Sending sets the state to MARKING and locks the pages.
- **Result:**
  - Once sent, show the exact Telegram message.
  - Before that, show "Goes to @username automatically once every section
    is marked."
- **Reopen marks:** the super admin can reopen a marked section. This
  returns it to the teacher's queue and writes an AuditLog row.

### Papers

The existing paper editor, plus the "In use" flag (§7). Nothing else in this
task.

### Teachers

- Two cards: **Writing teacher** and **Speaking teacher**.
- **Empty card:** an "Add teacher" button.
- **Filled card:**
  - The teacher's name, their login, and how many items are waiting.
  - **Change teacher.** This deactivates the old account and creates a new
    one. The old marks stay attributed to the old teacher.
  - **Reset password.**
- **Add teacher form:** full name, login, and a generated password, shown
  once with a note to give it to the teacher.

---

## 10. Teacher screens

The same layout for both teachers:
- a queue on the left
- the work in the middle
- the marks panel on the right.

**Queue**
- "To mark · n", oldest first. Each item shows the candidate number, the
  date and how many pages or recordings.
- Under it, "Marked recently", with each item's score.
- A teacher **never** sees the student's name, username or Telegram id
  anywhere. Not in the UI, not in API responses.

**Writing teacher**
- A large page viewer, with page thumbnails under it. Zoom on click.
- **Marks panel:**
  - One number input per task (1.1, 1.2, 2), with max values from
    `spec.ts`. If the maximums aren't set yet, the input takes raw marks and
    shows "max not set".
  - The total below, and the converted /75 when a conversion exists.
- **Submit marks.**
  - It's disabled until every task has a mark.
  - After submitting, the marks are final, and the next item in the queue
    opens.

**Speaking teacher**
- The 8 recordings, grouped by official part (1.1, 1.2, 2, 3). Each shows
  its question and a normal audio player that can seek. This is the marker,
  not the candidate.
- **Marks panel:** 1.1 /5, 1.2 /5, 2 /5, 3 /6, the total /21, the converted
  /75, and **Submit marks**.

**When marks are submitted** (server side, in one transaction):
1. Store the marks.
2. Compute the raw score and score75.
3. Write the AuditLog row.
4. Set the section to DONE.
5. If every section of the sitting is now DONE, send the Telegram result and
   set resultSentAt.

---

## 11. Look and feel

- Copy the prototype's components: labelled bordered inputs, standard
  buttons, badges, cards, a table for lists, and icons from `lucide-react`.
- Colours: blue for done and state, amber only for "you need to do
  something", red only for real errors. No green.
- No stat tiles, charts, welcome text or empty illustrations.
- Every screen must work at 1280px wide. The student screens must also work
  at the centre PCs' resolution. Check 1366×768.

---

## 12. Build order

1. **Git remote first:** `gh repo create onsonCefer --private --source=. --push`
2. **`spec.ts`:**
   - Speaking becomes 8 parts with the times in §4.
   - Writing becomes 3 tasks.
   - Allow images on Speaking parts.
   - Add the Speaking conversion from `docs/marking.md`.
   - Leave the Writing conversion `null`.
   - Tests for all of it.
3. Users, roles, login, server-side permission checks, and AuditLog. Tests.
4. Telegram bot, login tokens, and QR login. Tests for token expiry and
   single use.
5. Sittings and the student flow (S1–S4), including Speaking recording upload.
6. Admin Sittings: list, details panel, Writing upload.
7. Teachers screen.
8. Teacher queues and marking.
9. Result calculation and Telegram send, with Resend.
10. Delete the old admin redirect stubs (`/admin/tests`, `/admin/media`,
    and so on) if nothing links to them.

---

## 13. Check before you say it's done

Run the app and do each of these in a browser. Fix anything that fails.

1. Scan the QR code with a real phone. The bot replies, and the PC logs in
   within a few seconds. Scanning the same QR code again fails.
2. **Full mock:** finish Listening and Reading. The sitting appears in
   Sittings with L and R scores.
3. Writing shows 3 tasks and the name notice. The sitting shows `W upload`
   in amber.
4. **Speaking:** 8 recordings arrive on disk, one per part. Cut the network
   during part 3: the student sees "Call the desk", and nothing is lost.
5. Admin: find the student by today's date, by part of their name, and by
   their number. Upload 2 photos, reorder them, and send.
6. The Writing teacher sees `#number` only, never the name. They mark it,
   and the queue moves on.
7. The Speaking teacher marks. The result arrives in Telegram with the
   exact format in §6.
8. A single-section mock (Speaking only) sends a one-line result.
9. A teacher calling the other section's API gets 403.
10. Super admin reopens a mark, and the AuditLog shows before and after.
11. Bot token unset: the login screen says so, and nothing falls open.
12. All tests pass, old and new.

**Your final report**, in short plain sentences, in this order:
1. What you deleted.
2. What you built.
3. "Decisions I made".
4. What is still waiting on the operator.

---

## 14. Still waiting on the operator

Do not guess these.

- **Writing task maximums and the Writing conversion to 75.** These come
  from the official UZBMB criteria file.
- **Where the site runs.** It could be one machine in the centre with the
  PCs connecting over the local network, or a hosted server. Build it so
  that both work: everything is configured by env, and the bot uses long
  polling.
- How papers are written and added. That is the next instruction.
