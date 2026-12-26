# 05 — Admin: the final design

This file is **the target** for every `/admin` page: where everything lives, how each page
works, and what every button does. `05-admin-pages.md` stays as the list of what's wrong
today. Each of its bug ids (K1, SI5, E1…) appears here next to the place that fixes it.

**Nothing here is a TODO.** Where a fact or a figure is still missing (the Writing → 0–75 table,
for example), this file says exactly what the screen shows until it arrives.

**Mockups:** the "CeferMock admin" Design canvas, https://claude.ai/artifact/UDewQopF1GdyzstUyBFpV1, copied to
`docs/blueprints/mockups/admin/`. It has 12 screens and the shared menu. The names, numbers and times in them are examples.

---

## 0. Decisions taken

The owner said "do it". These are my recommended answers from parts 1 and 5. Change any
line, and the spec changes with it.

| # | Decision | Taken |
|---|---|---|
| D1 | Correct a live paper | Wording can be fixed in place, with an audit line. Answer keys, question count and files lock once anyone has sat the paper. |
| D2 | Correct a mark after the result was sent | Allowed, with a red warning. The student gets a "corrected result" message, and the old marks stay in the audit log. |
| D3 | Reject reasons | Four fixed reasons in uz/en, plus "Other" (sent exactly as typed). |
| D4 | Teachers for Listening and Reading | None. Only Writing and Speaking have teachers. |
| D5 | Centre address | Starts empty and is a setup item. The code never supplies an address. |
| D6 | Owner cancels a booking | Allowed, with a typed reason, and the student is told. A paid booking shows a warning that cancelling gives no money back. |
| D7 | A centre student doesn't come | Two hours after their time, the booking reads "Didn't come". The owner may move it once. |
| D8 | Switch the mock in use | All four sections switch at once. It is refused unless all four are live. |
| D9 | IELTS | Hidden everywhere in admin. The code stays. |
| P1-2 | Cash | Only for centre bookings. |
| P1-5 | Owner moves a booking | Yes, to any free time in the next 14 days. |
| P1-6 | Seats | A booking holds its seat for the test's whole length (from `spec.ts`). |

---

## 1. The map

### 1.1 Menu

| Group | Label | URL | Badge (amber, only when above 0) |
|---|---|---|---|
| — | **Today** | `/admin` | — |
| Work | **Bookings** | `/admin/bookings` | payments to check |
| Work | **Results** | `/admin/results` | items needing the owner (see 5.1) |
| Work | **Students** | `/admin/students` | — |
| Work | **Teachers** | `/admin/teachers` | — |
| Work | **Mocks** | `/admin/mocks` | teacher notes not yet fixed |
| Work | **Settings** | `/admin/settings` | red dot while setup is incomplete |
| Teaching | **Marking** | `/teach/mark` | scripts waiting |
| Teaching | **Reviewing** | `/teach/review` | sections out for review |

- **Old URLs redirect permanently:** `/admin/sittings` → `/admin/results`, `/admin/users` → `/admin/students`, and `/admin/papers` → `/admin/mocks`. The editor moves to `/admin/mocks/paper/[id]`, with the old path redirecting.
- **The Teaching items keep the owner's whole menu** (fixes 06-Y2). They open the same screens a teacher uses.
- The bottom of the menu holds the owner's name and "Log out".
- On a phone the menu is a row of tabs that scrolls sideways. The current tab scrolls into view.
- Badges refresh every 20 s while the tab is visible (A3).

### 1.2 Only four kinds of page

| Kind | Used by | Layout |
|---|---|---|
| **Dashboard** | Today | Cards in one column (two on wide screens). Every card is a list of things to act on, each with one button. |
| **List** | Bookings, Results, Students, Teachers, Mocks | A **header** (title, one sentence, at most one blue button), then **tabs** with counts, then a **search** on the right, then the **list**. On a computer the list is a table; on a phone, stacked rows. Click a row to open its work screen. At the bottom, "Show 50 more". |
| **Work screen** | One booking, one result, one student, one paper | A **top line** (back link, title, status badge, and for queues "2 of 3 to check ‹ ›"). On the **left**, the evidence: the screenshot, the sections, the bookings. On the **right**, a 360 px panel with the decision, holding the screen's one blue button. On a phone the left part comes first, and the panel's buttons stick to the bottom. |
| **Form** | Settings | Cards of fields. A save bar slides up at the bottom only when something changed: "Unsaved changes · Discard · Save changes". |

The paper editor keeps its own full-width layout (it is a tool, not a page). Its changes are in §7.3.

### 1.3 The same on every page

- **One blue button per screen.** Everything else is an outline button or a link.
- **Dialogs only for two things:**
  - **Confirming what can't be undone.** These are red buttons: Cancel booking, Remove teacher, Send back after sent.
  - **Three short forms:** Walk-in, Move, Add teacher.

  Every dialog closes with Esc and has a visible Close.
- **Toasts** (bottom right) say what happened and what the student got. For example: "Confirmed. Aziz got the message in Uzbek." A failed action gives a red toast with the real reason, and the page stays as it was (A1, A2).
- **Every action returns `{ ok, error }`**, never a thrown message (A1).
- **Every change to money, a result or a paper writes one audit line** (A8).
- **Dates:**
  - "Today 14:46", "Yesterday 09:10", or "Thu 24 Dec, 14:46", all in Tashkent time through `dates.ts` (A7).
  - Durations: "25 min", "2 h", "3 days".
- **Formats:**
  - Money: "80 000 so'm".
  - Phones: "+998 90 123 45 67".
  - Candidate numbers: four digits, "#0018".
- **A student's name** is the name they gave when booking, with "@username" as the second line. It is the same on every page (A4).
- **A test is shown as** "Full mock · Mock 1", "Reading · Mock 1" and so on (A5).
- **Empty states:** an icon, a title, one sentence, and a button where one helps.
- **Loading:** grey row skeletons, never a blank page.

---

## 2. The words

### 2.1 Booking status (one badge each)

| Status | Badge | Shown when | Line under it |
|---|---|---|---|
| Waiting for payment | grey | booked, no screenshot, hold running | "Seat held until 16:40" |
| To check | **amber** | screenshot in | "Sent 25 min ago" |
| Confirmed | blue | approved or cash, test not taken | "Sat 27 Dec, 10:00 · Centre" or "Online" |
| Rejected | red | owner rejected | "Can send a new screenshot until 14:46 tomorrow" |
| Expired | grey | hold ended, no screenshot | "Hold ended 16:40" |
| Cancelled | grey | by student or owner | "By the student" or "By you: <reason>" |
| Didn't come | grey | centre booking, time + 2 h passed, no sitting (D7) | "Was Sat 27 Dec, 10:00" |
| Taken | blue (solid) | a sitting exists | "Result #0018" |

### 2.2 Result status

| Status | Badge | Meaning |
|---|---|---|
| Sitting now | blue dot | a section is running |
| Photos needed | **amber** | centre sitting, Writing pages not uploaded |
| Waiting for photos | grey | online, before the upload deadline |
| Photos late | **amber** | online, past the deadline |
| Marking | grey | with the teacher (their name is shown to the owner) |
| Sent back | **amber** | a teacher returned it with a note (06-T3) |
| Sending | grey | every section marked, the message is in the outbox |
| Sent | blue | delivered, shown with the time |
| Not delivered | red | the outbox gave up, with the reason |
| Re-marking | amber | the owner sent a section back after the result went out (D2) |

### 2.3 Fixed names

Mock, section (Listening, Reading, Writing, Speaking), part (Listening, Reading, Speaking: Part 1.1, 1.2, 2, 3),
task (Writing: Task 1.1, 1.2, 2), candidate (#0018), booking code (KCT7K2). "Paper" is used only inside the editor.

---

## 3. Today (`/admin`)

Header: **Today** · "Saturday 26 December". No blue button in the header: the one blue button is in the "Needs you" list.

**Card order, top to bottom:**

1. **Warnings.** Shown only when there is one. One line per warning with a "Fix" link (05-T5):
   - The papers in use come from different mocks, or a section has no paper in use (→ Mocks).
   - A removed time or a closed day still has confirmed bookings (→ Bookings, filtered to them).
   - Messages to students weren't delivered (→ Results or Bookings, filtered).
   - Red is used only when someone's test is at risk today. Everything else is amber.
2. **Needs you.** A list, oldest first. Each row has an icon, a sentence, a count, the oldest age and a button. The **first** row's button is blue, the rest are outline.
   - "Payments to check · 3 · oldest 25 min" → **Check** (opens the first one).
   - "Writing photos to upload · 2 · #0019 and #0020, centre today" → **Upload**.
   - "Sent back by a teacher · 1 · #0017 Speaking, part 6 missing" → **Open**.
   - "Not delivered · 1 · result to Aziz Karimov" → **Open**.
   - Empty: "Nothing needs you right now." with a check icon.
3. **At the centre today.** One block per time: "10:00 · 4 of 6 seats". Under it, one row per person: name, test, and a state chip:
   - *Paid, not arrived*
   - *Payment not checked* (amber)
   - *Sitting now*
   - *Finished*
   - *Didn't come*

   The card header has an outline **Walk-in** button. Empty: "Nobody is booked at the centre today."
4. **Marking.** One row per section: "Speaking · 3 waiting · oldest 2 days · Sardor Qodirov". The row opens Marking.
5. **Setup.** Only until it's complete, then a single line: "Setup complete ✓". The items:
   1. Card number and name on the card.
   2. Centre address (D5).
   3. Centre times.
   4. A teacher for Writing and one for Speaking (D4).
   5. A mock with all four sections live and in use.
   6. A free sample for each section.
   7. The bot's two pictures in BotFather (the owner ticks this one).

   Each item has a "Fix" link to its place.

**Phone:** the same cards stacked. The "Needs you" buttons are full width.

---

## 4. Bookings

### 4.1 List (`/admin/bookings`)

- **Header:** **Bookings** · "Payments from the website and the bot." Blue button: **Check payments · 3**, hidden when 0. Outline button: **Walk-in**.
- **Tabs:** To check (3) · Waiting for payment (2) · Confirmed · Rejected · All.
- **Search:** "Code, name, phone or @username" (K4).
- **Columns:**
  - Student: name, then @username
  - Test
  - Where and when: "Centre · Sat 27 Dec, 10:00" or "Online"
  - Amount
  - Status: badge and its line
  - Code (mono)
- **Order:** To check, oldest first. Waiting for payment, by hold end. Confirmed, by test time. Others, newest first.
- **Phone:** a stacked row with name and badge, then test, then where/when, then amount and code.
- **Empty states:**
  - To check: "No payments to check. New screenshots appear here and in the admin chat."
  - Any other tab: "Nothing here."

### 4.2 Work screen (`/admin/bookings/[code]`)

The admin-chat alert links straight here.

**Left, the screenshot:**
- It fills the column. Tap to zoom 2×, with a rotate button (K9). When there's no screenshot: "No screenshot yet."
- On top of the picture, a strip: "Should be **80 000 so'm** to **8600 •••• 1234 · CARDHOLDER NAME**." It reads the current card from Settings.
- Flags above the picture, amber (K7, K8):
  - "Sent after the hold ended. The seat is still free." Or, if taken: "Sent after the hold ended. The seat has been taken, so confirming it overbooks 10:00."
  - "The same picture was sent for booking JMU9A7."
  - "This time has already passed."

**Right, the panel:**
1. **Student:** name, @username (opens Telegram), phone (tap to call), language (UZ/EN), "3 bookings before" → Students.
2. **Booking:** test, where/when, amount, code, booked at (via website or bot), screenshot sent at.
3. **Decision**, by status:

| Status | Buttons | What happens | The student gets (their language) | Toast |
|---|---|---|---|---|
| To check | **Confirm payment** (blue) | CHECKING → CONFIRMED, guarded move (K1) | confirmedCentre (time and address) or confirmedOnline (Open the test) | "Confirmed. Aziz got the message." Then it opens the next one to check. |
| To check | Reject… (outline) | Opens the reason picker: 4 reasons plus Other (D3). A **preview of the exact message**, in the student's language, appears before **Reject and tell the student** (red). | rejected: reason, "send a new screenshot until <time>" | "Rejected. Aziz was told why." Then the next one. |
| Waiting for payment, centre | **Mark paid in cash** (blue) | It re-checks the seat (K6), then sets CONFIRMED and cash | confirmedCentre | "Marked paid in cash." |
| Waiting for payment, online | none (cash is centre only, P1-2) | — | — | — |
| Confirmed, centre | **Move to another time…** (outline) | Dialog: day, then free times (same seat rules, P1-6), with a message preview | moved: new time and address | "Moved to Sun 28 Dec, 14:00." |
| Waiting, Confirmed or Rejected | Cancel booking… (red link) | Dialog: reason (required). If paid, the warning "They paid 80 000 so'm. Cancelling does not give it back." | cancelledByCentre: code and reason | "Cancelled. Aziz was told." |
| Rejected, centre | **Mark paid in cash** | as above | confirmedCentre | — |
| Didn't come | **Move to another time…** (once, D7) | as Move | moved | — |
| Taken | link "Open result #0018" | — | — | — |

4. **History:** a timeline, newest at the bottom. "Booked 14:40 · bot", then "Screenshot 14:46", then "Confirmed by you 14:52", then "Message delivered ✓ 14:52". A message that failed shows "Not delivered: the student blocked the bot" with **Try again** (outbox, part 3 §5).

**Top line:** "Bookings / To check" · **KCT7K2** · badge · "2 of 3 to check ‹ ›".

**Phone:** the screenshot, then the strip, then the student and booking, then the history. **Confirm** and **Reject** stick to the bottom, full width.

### 4.3 Walk-in (dialog, from Bookings or Today)

- **1. Student:** search by name, @username or phone (server search). Not found: "They must log in once: open the centre PC's QR, or send them t.me/cefermock_bot."
- **2. Test:** shows its price.
- **3. Time:** **Now**, or one of today's centre times with a free seat. A time with no seats is disabled.
- **4. Phone:** taken from their Telegram, or typed in. It is never invented (K2).
- **5. A checkbox,** required: "I have taken 80 000 so'm in cash."
- **Button:** **Book and mark paid**. One transaction makes the booking CONFIRMED with cash, writes one audit line, and sends the student confirmedCentre.

---

## 5. Results

### 5.1 List (`/admin/results`)

- **Header:** **Results** · "Everyone who took a test, and where their result is." Blue button: **Upload Writing photos · 2**, hidden when 0.
- **Tabs:**
  - **Needs you:** photos needed, photos late, sent back, not delivered, re-marking.
  - In progress
  - Marking
  - Sent
  - All
- **The opening tab:** Needs you when it has anything, otherwise All (SI6).
- **When filter:** Today · This week · All time.
- **Search:** "#number, name or booking code".
- **Columns:**
  - #
  - Student
  - Test
  - Sat: "Today 09:07 · Centre"
  - Sections: chips "L 29 · R 16 · W marking · S 57"
  - Status

**The menu badge** counts photos needed, photos late, sent back and not delivered. Online sittings still within their deadline are left out (SI7).

### 5.2 Work screen (`/admin/results/[number]`)

**Top line:** "Results" · **#0018 · Full mock · Mock 1** · badge.

**Left, one card per section, in exam order:**
- **Listening / Reading:** "29 / 75 · 22 of 35 right". The caveat "Listening and Reading scores are approximate" (LR_SCORE_CAVEAT).
- **Writing**, by state:
  - **Photos needed:** a large upload area: "Take or choose photos of each page. Phone photos are fine, we shrink them." It resizes to JPEG in the browser and works by tap (SI1, SI2).
    - The pages: thumbnails with ← → ✕ buttons, tap to see full size (SI3, SI4), and "Check each page shows **0018**" (06-T2).
    - The panel's blue button becomes **Send to the Writing teacher**.
  - **Marking:** "With Sardor Qodirov since 10:12" and the pages.
  - **Marked:** the three task marks "Task 1.1 4/5 · Task 1.2 3/5 · Task 2 4/6 · 11/16 raw", who marked it and when, and the pages.
    - Until the Writing 0–75 table exists: "Not counted in the level. There's no official conversion yet."
    - **Send back to the teacher…** (red link, D2).
- **Speaking:**
  - **Marked:** the four part marks, the total and score ("16 / 21 · 57 / 75"), who marked it and when. Players grouped by Part 1.1, 1.2, 2 and 3 (SI8). Send back… (D2).
  - **Marking:** "With … since …" and the players.
  - **Sent back:** the teacher's note, plus **Ask the student to record again** or **Mark it yourself** (06-T3).

**Right, the panel:**
1. **Student:** name, @username, phone, and the booking code (→ booking).
2. **Result:**
   - The average and level: "**34 / 75 · Below B1**".
   - Then "Counted: Listening, Reading, Speaking. Writing not counted: no conversion yet." That line is shown until the Writing table exists.
   - Before every section is marked: "The result goes out once every section is marked."
3. **Message:** what the student actually got, in their language, from the outbox (SI11), with the state: Sending · Sent 10:41 ✓ · Not delivered: <reason>.
   - **Send again** (outline) puts the outbox item back to now. It replaces the stub from SI5.
4. **Something went wrong?** "Give one more free try…" (outline). It opens a dialog that explains what it does.
   - It is refused while an unused extra try exists, and then shows "1 extra try waiting to be used" (UD1).
   - The student gets retryGiven.

**Phone:** the sections stack, then the panel. The upload area is full width.

---

## 6. Students and Teachers

### 6.1 Students list (`/admin/students`)

- **Header:** **Students** · "Everyone who has logged in with Telegram · 412". No blue button.
- **Tabs:** All · With a booking · No booking.
- **Search:** name, @username or phone, on the server (U2).
- **Columns:** Name and @username, Phone, Language, Bookings, Last result ("34 · Below B1", worked out by `overall()`, U1), Joined.
- **Phone:** stacked rows (U3).

### 6.2 Student page (`/admin/students/[id]`)

- **Top:** name, a "Teacher" chip if they are one, @username, phone, language, joined.
- **Buttons:** Write in Telegram (t.me link), and **Make teacher…** (the Add-teacher dialog, already filled in).
- **Bookings:** all of them, expired and cancelled included (greyed, UD2). Each row has its badge and links to its work screen.
- **Results:** each row has the L · R · W · S chips and the average and level, and links to its result (UD3, UD4).
- **No actions are done on this page.** Actions live on their work screens, so each one has exactly one home.

### 6.3 Teachers (`/admin/teachers`)

- **Header:** **Teachers** · "Who marks and who reviews." Blue button: **Add teacher**.
- **"Who does what" card:**
  - "Writing — Sardor Qodirov"
  - "Speaking — Sardor Qodirov"
  - "Reviewing — Javohir Tursunov, Sardor Qodirov"

  A section with nobody says "Nobody: scripts wait" in amber.
- **List:** name, @username, role chips (Marks Writing · Marks Speaking · Reviews), "marked this month: 23", then **Edit** and Remove… (red, confirm).
- **The Add/Edit dialog** has three steps:
  1. Who: search everyone who has logged in, on the server (TE4).
  2. What they do:
     - Marks Writing, with "now: Sardor, picking this moves it"
     - Marks Speaking
     - Reviews tests

     There is no Listening or Reading (D4, TE1).
  3. Save.
- **Messages:** a new teacher gets teacherMade. An edit that changes sections gets sectionsChanged. Removal gets nothing (TE2). The toast says which.

---

## 7. Mocks

### 7.1 List (`/admin/mocks`)

- **Header:** **Mocks** · "Each mock has four sections. Students sit the mock in use." Blue button: **New mock**. Outline: **Import text**.
- **One card per mock** (P1), newest first:
  - **Head:** the mock's name, then its state badge: **In use** (blue solid), **Ready** (all four live), or **Draft**.
  - **Four rows,** one per section (Listening, Reading, Writing, Speaking). Each row shows:
    - progress "35 / 35"
    - state: Draft · Live
    - files: "audio ✓" or "audio missing"
    - review: "2 notes to fix" (amber) or "reviewed"
    - **Open**
  - **Footer:**
    - **Put Mock 2 in use** (outline), only when all four are live. It switches all four in one transaction (D8) and shows a confirm: "The centre and online tests switch to Mock 2 now. Bookings already confirmed keep the mock they paid for."
    - Archive mock… (link). It is refused while the mock is in use or has paid bookings not yet sat, and says how many (P2).
- **"Free sample" card:** four rows with "Offered" or "Not offered" and **Open**.
- **Archived:** a closed line at the bottom, "Archived · 18", which opens the list.
- **New mock (dialog):** a name ("Mock 2") → **Create**. It makes four blank papers from `spec.ts`. A Writing part gets its paragraph at birth (E5).

### 7.2 One section opens the editor (`/admin/mocks/paper/[id]`)

The editor is as built today, with the fixes from 05 §B9. In short:
- **Top line:** "Mocks / Mock 1 / Reading" · Draft · Live · In use · progress.
- **On a live paper:** a "Fix wording" switch. Passages, prompts, options and instructions become editable, each change with an audit line. Answer keys, numbers, kinds and files show a lock with "Locked: 12 sittings used this paper" (D1, E1–E3). There is no "unpublish to edit" any more.
- **Teacher notes inside the editor:** a "Notes · 2" button opens a side panel with the teachers' Needs-changes notes for the part on screen. Each note has **Mark fixed** (F1, F3). The separate Feedback page goes; it redirects to the editor with the panel open.
- **Saving:** "Saving… / Saved / Not saved: reason" next to each field (E7).
- **Writing parts** show the paper answer sheet, not a typing box. The word guide comes from `spec.ts` (E6).

### 7.3 Import (`/admin/mocks/import`)

As today. The file ids are kept through a reload (B11).

---

## 8. Settings (`/admin/settings`)

Five cards. One save bar.

| Card | Fields | Rules |
|---|---|---|
| Prices | Full mock, Listening, Reading, Writing, Speaking (so'm) | whole number above 0 |
| Payment card | Card number (shown 8600 0000 0000 0000), Name on card | 16 digits, or empty. Saving works with it empty (S1). |
| Centre | Address students see; Seats per time | address required to be "ready" (D5); seats 1–50 |
| Weekly times | 7 day rows with time chips and "+ time". Under each day: "A full mock takes 3 h" (the four sections added up from `spec.ts`: 35 + 10 transfer + 60 + 60 + 15 minutes, no breaks; S6) | HH:MM |
| Closed days | date chips (future only, "Tue 31 Dec") and "+ Close a day" | — |

- **Save:** if the change hits bookings (a removed time, a closed day, fewer seats), a dialog lists them first: "3 confirmed bookings are at Sat 14:00." Then two choices:
  - **Keep those bookings:** the time stays for them only.
  - **Save and move them:** this opens Move for each.

  It is never silent (S2).
- The red banner at the top ("Not ready for bookings yet: card number, address") stays until setup is complete.

---

## 9. Sign in (`/admin/login`)

As today. After 5 wrong tries in 10 minutes from one IP: "Too many tries. Try again in 15 minutes." The owner's admin chat gets "🔐 5 wrong admin passwords from <ip>". There is also an nginx `limit_req` on the route (L1).

---

## 10. Admin chat (Telegram)

| When | Message | Button |
|---|---|---|
| A screenshot arrives | "🔔 Payment to check · Aziz Karimov · Full mock · Mock 1 · 80 000 so'm · KCT7K2" | Open → `/admin/bookings/KCT7K2` |
| A teacher sends a script back | "📥 #0017 Speaking sent back: <note>" | Open → result |
| Something wasn't delivered | "⚠️ Not delivered to Aziz Karimov: <reason>" | Open |
| Login lockout | as §9 | — |

Names and the reason are HTML-escaped (part 2). The screenshot itself is never sent.

**New bot strings** (uz and en, in `messages.ts`), as part 2 lists:
- `moved`
- `cancelledByCentre`
- `sectionsChanged`
- `correctedResult`
- `askRecordAgain`
- the admin-chat lines above

---

## 11. Screens and tests

**Each page passes at 1280 and 390 px.** Every tab, empty state and dialog renders in `npm run smoke`, with no 500s and no horizontal scroll except the menu tabs.

**Tests per page:**
- Toast text comes from the action's result, never fixed (A2).
- Each status shows the right buttons (tables §4.2, §5.2).
- Old URLs redirect.
- The Today card order holds, with each warning appearing from a fixture.
- The bug ids in `05-admin-pages.md` each have their own test there.
