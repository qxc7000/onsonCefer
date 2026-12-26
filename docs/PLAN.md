# CeferMock master plan

Every page, every flow, every message, and the order we finish them in. This is the single source of truth.

- **Design rules:** `DESIGN.md`.
- **Current state:** `docs/audit/AUDIT.md` (21 Dec 2026).
- **Keep it current:** when a page is added, removed or changed, update its entry here in the same commit.

---

## 0. The product in one paragraph

CeferMock sells mock exams in the Uzbek **Multilevel CEFR** format: Listening, Reading, Writing and Speaking, each scored 0–75, with the level from the average (B1 38–50, B2 51–64, C1 65–75).

- **Ways to sit it:** at our centre in Tashkent (Chilonzor), on our computers, or **online** on the student's own computer. Writing is always on paper.
- **Booking:** on the website or in the Telegram bot **@cefermock_bot**. The student pays by card transfer and sends a screenshot. The owner confirms in admin. The test opens only after that.
- **Marking:** Listening and Reading are marked automatically. Writing and Speaking are marked by teachers.
- **Results:** come to Telegram and the profile.
- **Language:** everything a student sees is in Uzbek or English, which they choose once.
- **Payments:** no refunds.

## 1. People and what they can do

| Who | Logs in with | Sees | Can |
|---|---|---|---|
| **Visitor** | — | Student look | Browse everything, try the free sample, read FAQ |
| **Student** | Telegram (`/login`, QR or button) | Student look | Book, pay, sit online, see results, profile |
| **Student at the centre** | Telegram QR on the centre PC | Centre screens | Sit the sections they paid for |
| **Teacher** | Telegram (same login) + a `TeacherRole` | Work look (`/teach`) | Review new mocks, mark their sections |
| **Owner (admin)** | Password at `/admin/login` | Work look (`/admin`) | Everything: bookings, users, teachers, settings, papers, sittings, marking |

**Rules:**
- **Sessions:**
  - Website: `cm_web`, a database row.
  - Centre PC: its own cookie, 4 hours.
  - Admin: a password session.
  - They never share.
- **Role checks** happen on the server, on every page and every action.
- **Screenshots** can show card details, so they're admin only.
- **Marking is blind:** teachers never see student names.

## 2. The two looks

Students see the **student look**; anyone working sees the **work look**. Full rules: `DESIGN.md`.

---

## 3. Every page

**Template:** *Who · Look · Width* / **Purpose** / **Shows** / **States** / **Actions** / **Data** / **Now** (from the audit and screenshots) / **To do** (which job).

### 3.1 Student look: public

#### `/` Landing
- Everyone · student look · 6xl
- **Purpose:** explain the product in one scroll and get people to book or try the sample.
- **Shows, in order:**
  1. **Hero:** headline, one-line pitch, "Book a test" + "Try a free sample", three facts (4 sections · 0–75 · B1–C1), and a miniature of the real centre ticket screen.
  2. **The exam:** four section cards. Listening 6 parts · 35 questions · 45 min. Reading 5 · 35 · 60 min. Writing 3 tasks · 60 min, on paper. Speaking 3 parts · 8 questions, recorded. All read from spec.ts.
  3. **How it works**, four steps with true pictures: book (site or bot buttons) → pay and send the screenshot → sit at the centre or online → result in Telegram.
  4. **Results:** the example result card and the level bands.
  5. **Book:** prices from Settings, the centre-recommended reason, the address, the no-refund line, "Book a test".
  6. Footer.
- **Actions:** Book a test → `/book`. Try a free sample → `/sample`. How it works (scrolls).
- **Data:** Setting (prices, address), spec.ts.
- **Now:** works in both languages. The hero miniature shows the old "choose a mock" menu. Step 1 and step 2 pictures are wrong. A lone "Questions" link sits under the Book card. Speaking is counted differently from other pages.
- **To do:** Job 1 (items 9–9d).

#### Header and footer (every student page)
- **Header:**
  - Logo
  - links: The exam · How it works · Results · FAQ (collapsed on phones)
  - `UZ | EN`
  - **Book a test**
  - Log in, or the avatar menu (Profile · My tests · Teacher area for teachers · Log out)
- **Footer:**
  - "Independent mock exams… not affiliated…"
  - links
  - Staff sign in → `/staff`
  - © year
- **Now:** works.
- **To do:** Job 1 (Staff sign in → `/staff`).

#### Language gate
- Shown on the first visit only, as a full white page: two big buttons, Oʻzbekcha and English. It sets `cm_lang`, and `Student.lang` when logged in. Never shown in admin.
- **Now:** works.

#### `/faq`
- Everyone · student look · 3xl
- **Shows:** the questions:
  - Is this the official exam?
  - Where do I sit it?
  - How do I book?
  - Can I take one section?
  - Do I need an account?
  - How is it marked, and when do I get my result?
  - Can I get a refund? (No.)
  - Another question?

  Then a box: "Something else? Ask in Telegram" → bot help.
- **Now:** works. The box's button wrongly says "Book a test".
- **To do:** Job 1 (item 8).

#### `/tests`
- Everyone · student look · 6xl
- **Purpose:** every test for sale, open to look at.
- **Shows:** a Full mock group, then four section groups. Each row: **mock name** ("Mock 1"), size · time, price, or the student's status chip. "Book a test". "Try a free sample". The phone notice ("Best on a computer").
- **States:** no tests in a group → "No tests here yet."
- **Data:** Paper (published, in use, not archived, not sample), Setting.prices, the student's latest Booking per test.
- **Now:** works. Names repeat ("Mock 1 — Listening" under Listening; "Full mock" row).
- **To do:** Job 1 (item 6). Job 3 (live content).

#### `/tests/[id]`
- Everyone · student look · 5xl
- **Purpose:** what this test is, and the one next step for this student.
- **Shows:**
  - section chip, mock name, about text, size · time · price
  - locked preview (blurred)
  - **right card with exactly one next step**
- **States** (the right card):
  - **guest** → Book this test (via login)
  - **none** → Book this test
  - **awaiting payment** → Continue payment
  - **checking** → ⏳ "We're checking"
  - **rejected** → reason + Send a new screenshot
  - **booked online** → Start the test
  - **booked centre** → seat time, address, "come 10 minutes early"
  - **in progress** → Continue
  - **marking** → Being marked
  - **done** → See my result
- **Rule:** the server never sends questions for a test the student can't open.
- **Now:** works (Reading checked). Other states are unproven.
- **To do:** Job 1 (naming). Job 2 (prove every state).

#### `/sample` and `/sample/[id]`
- Everyone · student look
- **Purpose:** a free short taste of all four sections, using the real exam screens.
- **Shows:** a list of the published samples. Each opens the real runner. At the end, a score for Listening and Reading; Writing and Speaking say "In the real test this is checked and scored." Then "Book a test".
- **Data:** Paper with `freeSample` and published. Nothing is saved.
- **Now:** **proven on dev (Job 2, journey 1).** The four samples are published and `/sample` answers 200. Publishing was impossible before Job 2: neither loader carried `freeSample` through, so the validator judged every sample as a full paper and refused it.
- **To do:**
  - Job 3: publish Reading, Writing and Speaking samples on live.
  - Job 4: Listening sample, once it has real audio.

#### `/book`
- Students · student look · 5xl (logged out → `/login?next=`)
- **Steps:**
  1. **Test**
  2. **Place:** centre (⭐ Recommended, with day and time from Settings) or online
  3. **Your details:** full name and phone; @username shown
  4. **Payment:** card and amount with copy buttons, upload a screenshot or "Send in Telegram", the required no-refund tick

  Then **"⏳ We're checking your payment"**.
- **States:**
  - payments not set up → "Payments open soon"
  - a time fills up while booking → back to step 2 with a message
  - resume an open booking with `?code=`
- **Data:** Booking (`AWAITING_PAYMENT` → `CHECKING`), Setting, seat counts.
- **Now:** **proven end to end on dev (Job 2, journey 2):** four steps, screenshot uploaded with the no-refund tick, owner confirmed, ✅ in Telegram. Step 3 refuses a one-word name with nothing said, which is the next thing to look at.
- **To do:** Job 1 (layout, names). A word on why Continue is grey at step 3.

#### `/login`
- Everyone · student look · 3xl
- **Shows:**
  - **Card:** title, intro, QR on a computer / "Open Telegram" on a phone, status line ("Waiting", "Check Telegram", "You're logged in", "Cancelled", or a new code)
  - **Under the card:** the three phone pictures (scan, Start, Yes)
- **After login:** back to `?next=`, with a "Welcome, Name!" toast. The header changes straight away.
- **Now:** works. English steps inside the card on the Uzbek page. The instructions appear twice.
- **To do:** Job 1 (item 4).

#### `/profile`
- Students · student look · 3xl
- **Shows:**
  - **Header:** avatar, name, @username, "Logged in with Telegram · since …", Log out
  - **My tests:** every booking with its status chip and one next action
  - **Your results:** each result → its result page
  - **Empty states:** "No tests yet → Book a test", "No results yet → How it works"
- **Now:** **seen filled (Job 2, journey 2):** a booked test, a sitting being marked, and a finished result linking to `/results/[id]`. Cramped on a phone. English date on the Uzbek page.
- **To do:** Job 1 (item 7).

#### `/results/[id]` (result page)
- The owner of the result only · student look · 3xl
- **Shows:**
  - the test name and date
  - **four scores out of 75**, each with a bar
  - the average and the **level**
  - for the sections taken; a single-section test shows that section only
  - "Book another test"
- **States:** "Being marked" until every section is marked. Nothing partial is shown.
- **Now:** **built in Job 2 part 2.** Access is 404 for anyone but the owner of the result, so a guessed id cannot be confirmed. "Being marked" until every section is done — the data layer returns no scores at all in that state. Listening and Reading carry the approximate caveat; Writing shows the raw mark and never an invented band. Linked from the profile rows, MyTests, the test page's done state and the bot's result button.
- **To do:** nothing. Proven in Job 2 part 3, journey 2.

#### `/staff` (new)
- Everyone · student look · 3xl
- Two cards: **Teacher** ("Log in with Telegram" → `/login?next=/teach`) and **Admin** ("Password" → `/admin/login`).
- **To do:** Job 1 (Part 3).

#### `/forbidden`, 404, error
- A small card: title, one sentence, a button (Home / Back to your work / Reload + Log out). Both languages.
- **Now:** works.

### 3.2 Exam screens (online and at the centre)

Shared frame (`components/exam`):
- **ExamBar:** logo, section, part, a clock that turns amber at 10 minutes and red at 5
- **Cover**
- **QuestionNav**
- **HandInWarning:** answered X of Y, a red warning under half, "Go back" as the big button
- **Handing in** (with a Try again after 10 seconds)
- **Time's up**
- **Done**

| Section | Online `/tests/[id]/sit` | Centre `/centre` |
|---|---|---|
| **Listening** | Plays each recording twice (spec `audioPlays`), headphones check, transfer time | Same |
| **Reading** | Passage + questions, gaps with the number inside, score right after | Same |
| **Writing** | Tasks shown; written on paper; when time ends, a 20-minute photo upload of the pages (late = flagged) | Written on paper, collected at the desk |
| **Speaking** | Mic check + level meter, ring timer for prep and answer, each answer recorded and uploaded | Same |

- **Resume:** answers in localStorage plus a server copy every 30 s; the newer copy wins. The clock is computed on the server. Reload never costs an attempt.
- **Before it starts:** online tests begin at `/tests/[id]/start`, with **BeforeYouStart** (what you need, no refunds, "I'm ready" + Start). Only Start uses the booking.
- **Now:** **all four proven online (Job 2, journey 2).** Listening plays twice and refuses a third, with no seek bar; Reading's amber warning at 20 of 35 and red at 3 of 35; Writing's photo window, with pages sent after it flagged Late; Speaking's mic check and eight recordings, each playing back in marking. A reload keeps the section, the part, the answers and the running clock.
  Three bugs were in the way and are fixed: a reload used to hand back the ten transfer minutes, the online runner kept no browser copy so a reload lost every answer since the last 30-second save, and the photo window ignored `DEV_TIME_SCALE` so "late" could not be reached at all.
- **To do:** nothing from Job 2.

### 3.3 Centre PC (`/centre`)

- Centre look (student look, full screen, big type) · English labels + the student's language for help text
- **Screens:**
  1. **Login:** big QR only, never opens Telegram on the PC.
  2. **Tickets:** "Hi, Aziz — your tests today". One ticket per paid, unused section. Refresh picks up a cash payment.
  3. Section runner.
  4. Done → next ticket.
  5. All done → "Your result comes to Telegram".
  6. Log out.
- **Now:** QR login is proven. A full sitting has never been finished.
- **To do:** Job 2.

### 3.4 Work look: teachers (`/teach/*`, inside the panel shell)

| Page | Purpose | Now | To do |
|---|---|---|---|
| `/teach` "Your work" | Cards: Review tests (count), Mark <section> (count each); an empty state when there's nothing | Student look | Job 1: move into the panel |
| `/teach/review` | Mocks out for review, grouped by mock, "Listening · 2 of 6 parts reviewed · Draft", button **Review** | Student look, flat list, "1 parts" | Job 1 |
| `/teach/review/[id]` | Part by part, no clock: the exam screen inside the panel, answer key, Listening script, **Good / Needs changes** + comment per part | **Proven (Job 2, journey 7):** both verdicts recorded and shown on the paper's Feedback page. Removing the role closes every `/teach` route | Job 1: move into the panel |
| `/teach/mark/[section]` | Queue (blind: candidate number only) → marking screen: Writing photos / Speaking recordings, the rubric, the score per criterion, submit | **Proven with real work (Job 2, journey 2):** candidate `#18`, the late upload flagged, all 8 recordings played back, marks submitted. Nothing in the marking area names the candidate | — |

### 3.5 Work look: admin (`/admin/*`)

| Page | Purpose | Now | To do |
|---|---|---|---|
| `/admin/login` | Owner password | Works | — |
| `/admin` **Today** (new content) | One screen for the day: payments to check, today's centre bookings, marking waiting, **setup checklist** (card set, centre times set, teachers added, a published mock, a published sample, bot pictures) | **Crashes** | Job 1: fix it and build the "Today" page |
| `/admin/bookings` | To check / Waiting for payment / Confirmed / Rejected; screenshot, phone, place, time; Confirm, Reject (reason), Paid in cash, Walk-in | Works, empty | Job 2: prove it |
| `/admin/users` + `/[id]` | Everyone logged in; detail with bookings, results, **Give one more try**, Make teacher | Works | — |
| `/admin/teachers` | Telegram teachers: add from users, roles, remove | Works; a second "staff" system exists | Job 1: remove the staff teachers |
| `/admin/settings` | Prices, card, address, seats, weekly times, closed days | Works; **live card empty** | Owner fills it in (Job 3) |
| `/admin/sittings` | Every sitting, filters, detail with sections, Writing photos, recordings, marks | Works, empty | Job 2: prove it |
| `/admin/papers` | The library: filters, status, Live / In use, **Archive** | Works; cluttered with scratch papers | Job 1: archive |
| `/admin/papers/[id]` | Editor: parts, passages, questions, answers, media, script, Speaking pictures, FOR/AGAINST, mock name, flags (for review, free sample) | Works; **old CSS** | Job 1: move to the work look |
| `/admin/papers/import` | Paste the text format, files first | Works | — |
| `/admin/papers/[id]/as-candidate` | Preview as a student | Works | — |
| `/admin/papers/[id]/feedback` | Teacher feedback, "Needs changes" filter | **500** | Job 1 |
| Teaching group (sidebar) | Owner shortcuts to Review and Mark | — | Job 1 |

### 3.6 Telegram bot (@cefermock_bot)

| Flow | Messages | Now | To do |
|---|---|---|---|
| First contact | Language pick → welcome photo + menu (📝 Book · 📋 My tests · 🌐 Website · ❓ Help · 🌍 Language) | Works. The caption used to arrive as raw `<b>` tags — `sendPhoto` never set `parse_mode`. Fixed in Job 2 | — |
| Login | `/start <token>` → seen → "Log in…?" Yes / No → done / cancelled / expired | **Proven** | — |
| Booking | kind → test → place → day → time → name → phone (share button) → summary → pay (card, copy button, code) → photo → "Got it, checking" | **Was impossible to finish.** The summary asked for inline buttons and the menu at once; Telegram allows one, the menu won, and the message arrived with nothing to press. Fixed in Job 2 | Job 2: finish the rehearsal |
| Pay from website | `/start pay_<code>` → the pay message for that booking | Built | Job 2 |
| After a decision | confirmed (online: Open the test; centre: time and address), rejected (reason), extra try, expired after 2 h, reminder the day before | Built, never sent | Job 2 |
| Result | "📊 Your result is ready" + See my result | **Proven (Job 2, journey 2):** sent by the bot's own loop once every section was marked, `TelegramSend.ok` true | — |
| My tests | List with status emoji | Built | Job 2 |
| Help | Text + ✉️ Write to us (the next message goes to the admin chat); other text → "use the buttons" | Built | Job 2 |
| Admin chat | "🔔 New payment to check" + link (never the image); errors | Sends to `ADMIN_CHAT_ID`, which fails with *chat not found* until that account has pressed Start in the bot | — |
| Bot profile | Commands, descriptions (uz / en / default) set at startup; **userpic and description picture by the owner in BotFather** | **Not showing** | Job 1: find why. Owner: pictures |

---

## 4. Data and life cycles

**Main tables:**

| Area | Tables |
|---|---|
| Content | Paper (mockName, skill, published, inUse, archived, forReview, freeSample) → Part → Paragraph / Group → Question → MatchOption; MediaName; Review |
| People | Student (lang, fullName, phone), StudentSession, LoginToken, TeacherRole, User (owner only after Job 1) |
| Money | Booking, Setting |
| Sitting | Sitting → SittingSection → WritingPage / Recording → Mark |
| Bot | BotState, TelegramSend |
| Other | AuditLog |

`Submission` and `Response` are dead and get dropped in Job 1.

**Life of a booking:** `AWAITING_PAYMENT` (seat held for 2 h) → `CHECKING` (screenshot in) → `CONFIRMED` / `REJECTED` (send again within 24 h) · `EXPIRED` · `CANCELLED`.

**Life of a test:**
1. Confirmed booking
2. Start (online) or ticket (centre) creates the Sitting
3. Sections: started → handed in (auto-marked for L/R)
4. W/S go to the marking queue → Mark
5. All sections marked → result → TelegramSend → profile and result page

**Attempts allowed per booking:** 1 + `extraTries`.

## 5. The journeys that must work (proved in Job 2)

**Where they stand**, 26 Dec 2026 — the rehearsal on the owner's Mac, dev
server and test bot:

| # | Journey | State |
|---|---|---|
| 1 | Visitor → sample | **PASS** |
| 2 | Online student, website | **PASS** |
| 3 | Centre student, bot only | in progress |
| 4 | Cash walk-in | waiting on journey 3 |
| 5 | Rejected payment | waiting on journey 3 |
| 6 | Mistakes | **PASS** |
| 7 | Teacher | **PASS** |
| 8 | Owner's day | last, after the rest |

Thirteen bugs were found by running them; `docs/JOB2-PROGRESS.md` lists each
one. Four of them would have been met by the first real student: the exam ran
half in English for anyone who chose Uzbek, a reload during Listening handed
back ten minutes, a reload at home lost every answer since the last save, and
nobody could finish a booking in the bot.


1. **Visitor → sample:** landing → Try a free sample → sits Reading → sees the score → Book a test.
2. **Online student, website:** `/book` online → screenshot on the site → owner confirms → bot ✅ → Start → all four sections (Listening plays twice, Speaking recorded, Writing photos) → teachers mark W/S → result message → result page.
3. **Centre student, bot only:** books in the bot with a centre time → photo → confirm → reminder the day before → QR at the centre PC → tickets → sits → result.
4. **Cash walk-in:** owner "Walk-in, paid cash" → the student logs in at the PC → sits.
5. **Rejected payment:** reject with a reason → bot message → new screenshot → confirm.
6. **Mistakes:** hand in with 3 of 35 (red warning) → owner gives one more try → bot 🎁 → sits again.
7. **Teacher:** logs in with Telegram → added in admin → sees "Your work" → reviews Mock 1 → marks a Writing and a Speaking → the result is released.
8. **Owner's day:** `/admin` Today → check payments → see today's centre list → see marking waiting.

## 6. Rules that never change

- **Content:** original only. Never `reference/`, real exams, books or websites. spec.ts decides the shapes; the validator gates publishing.
- **Pictures:** free licence, listed in SOURCES.md.
- **Facts:** no invented facts, prices, bands, hours or contacts. Ask the owner.
- **Audio:** Mac voices for local tests only. Live Listening needs real audio (ElevenLabs paid plan, Azure, or recordings).
- **Grading:** the server re-grades; the browser's score is never trusted.
- **Results:** shown only when every section is marked.
- **Money:** no refunds, stated everywhere. Screenshots are admin only.
- **Language:** every student string in both languages. Dates via dates.ts.
- **Secrets:** only in `.env`. Never in git, logs or reports.

---

## 7. Jobs, in order

Each job is one instruction file. The owner sends it after `/clear`. The agent keeps a progress file, commits per part, deploys at the end, and reports in plain words.

### Job 1: fix and make consistent (`docs/jobs/JOB1-README.md`)
- CLAUDE.md and DESIGN.md
- all bugs
- one kind of teacher
- teachers in the work look
- the editor in the work look
- the "Today" admin home
- cleanup, archive
- the smoke test
- a full check against DESIGN.md

### Job 2: rehearsal on the Mac (instruction file written after Job 1 reports)
- Use the **test bot** and Mock 1 with draft audio. Run all 8 journeys in §5 for real: real bookings, real uploads, real Telegram messages to the owner's phone, real marking by a test teacher.
- **Build what's missing:** the result page, if absent.
- **Fix whatever breaks.**
- Screenshots of every filled state (profile with results, admin with data, the marking screens).
- Prove the media half of the backups.

### Job 3: live without Listening (owner present)
- **Owner:** fills in the card and centre times; does the BotFather pictures; (optional) issues a new bot token.
- **Agent:**
  - Mock 1 and the samples go to live through the live admin (drafts, for review)
  - archive the scratch papers on live
  - the owner adds teachers
  - teachers review and the agent fixes "Needs changes"
  - the owner publishes Reading, Writing and Speaking, and the R/W/S samples
- **From here,** students can book single sections.

### Job 4: real Listening audio → full mock on sale
- **Owner:** buys one month of ElevenLabs Creator (or uses Azure), or records.
- **Agent:**
  - makes audio from the saved scripts
  - uploads it in admin
  - the owner listens
  - publish Listening and the Listening sample → **the full mock is on sale**

### Job 5: Mocks 2 and 3
Same method as Mock 1: original content, added through admin, teachers review, publish. One job per mock.

### Later (not now)
- Statistics for the owner (bookings, income, scores)
- Results PDF
- Promo codes
- Payme/Click payments instead of screenshots
- More mocks

## 8. Launch checklist ("ready to sell")

- [ ] Live: Mock 1 (all four) published and in use; the full mock appears in /tests and /book
- [ ] Live: samples published (all four)
- [ ] Settings: card, holder, prices, address, centre times, seats
- [ ] At least one teacher per section, on live
- [ ] All 8 journeys passed in Job 2, and the website booking done once on live by the owner (real screenshot), then rejected in admin
- [ ] Bot: menu, descriptions and both pictures showing
- [ ] A native speaker has read the Uzbek
- [ ] Smoke test passes on live; backups include media
- [ ] Bot token reissued (recommended)
