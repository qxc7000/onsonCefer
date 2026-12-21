# CeferMock — full audit

21 December 2026. Read-only: no code and no data were changed.

Checked against commit `a0753e0`, which is also what is deployed.
Health: **413 tests pass**, typecheck clean, lint 0 errors (17 warnings),
production build succeeds.

Screenshots: `docs/audit/shots/` — 72 files, desktop (1280) and phone (390).

---

## The one-line summary

The code is far ahead of the content. Almost everything is built and
works on this Mac; the live site has **two draft papers and nothing a
student can sit or buy**.

| | Local | Live |
|---|---|---|
| Papers | 26 | 2 |
| Published and in use | 4 (a whole Mock 1) | 0 |
| Students | 8 | 2 |
| Sittings | 0 | 0 |
| Bookings | 0 | 0 |
| Teachers (TeacherRole) | 2 | 0 |
| Staff users | 3 | 1 |

---

## 1. Login and sessions

Four separate ways in. They do not share a session, which is deliberate.

| Who | Route | Cookie | How it is kept | State |
|---|---|---|---|---|
| Website student | `/login` | `cm_web` | A row id in `StudentSession`, looked up each request | Works |
| Centre PC student | `/centre` | `onsoncefer_student` | Signed JWT, 4 hours, no database row | Works |
| Admin / staff | `/admin/login` | `onsoncefer_staff` | Signed JWT, login + password against `User.passwordHash` (scrypt) | Works |
| Teacher (Telegram) | `/teach` | `cm_web` | Same student cookie; a `TeacherRole` row grants the pages | Works locally |

**How website login works.** `/login` → the bot sends a one-time code →
`LoginToken` row (`kind: WEB`) → the phone confirms → `startWebSession`
writes a `StudentSession` row and sets `cm_web`.

**How centre login works.** `/centre` mints a `LoginToken` (`kind:
CENTRE`, 32 characters, 2 minutes, single use) → QR → the bot asks
"Log in to CeferMock on the centre PC?" with Yes/No → Yes claims the
token → the PC polls, burns it, sets the student cookie.

**Logout.** `/profile` and the panel both clear their own cookie.
`endWebSession` also deletes the `StudentSession` row, so a stolen
`cm_web` value dies with it. The JWT cookies cannot be revoked early —
they simply expire.

**Problems**

- `TeacherRole` is empty live, so `/teach` works but shows nothing to
  anybody. No teacher exists on the real server.
- Two different session designs (database-backed for web, JWT for
  centre and staff). Fine, but it means "log everyone out" is three
  different jobs.
- Staff and centre JWTs cannot be revoked. A leaked cookie is valid
  until it expires.

---

## 2. Language

| Area | Uzbek + English | Notes |
|---|---|---|
| Public site, booking, tests, profile, teacher pages | **Yes** | `src/lib/i18n/dict.ts`, 643 lines, `en` and `uz` |
| Bot | **Yes** | `src/bot/messages.ts`, both languages |
| Admin panel | **No — English only** | Deliberate, and said so at the top of `dict.ts` |
| Exam questions themselves | English | Correct: it is an English exam |

The dictionary is well guarded. `uz` is typed as `Dict`, so TypeScript
refuses a missing key, and `dict.test.ts` additionally catches an Uzbek
string left as its English original and a shape that drifted.

Language is chosen by the `cm_lang` cookie and switchable in the header.

**Problems**

- A few section names stay English inside Uzbek pages — "Listening",
  "Reading" and so on. Probably right, but it is not written down.
- One visible truncation: on `/book` in Uzbek the third step reads
  **"Ma'lumotlarin…"** (see `book-uz-desktop.png`). The Uzbek word is
  longer than the English and the stepper was sized for English.

---

## 3. Public site

| Page | Design | State |
|---|---|---|
| `/` landing | `components/site` | Works |
| Header, footer | `components/site/chrome` | Works, language switch and account chip |
| `/faq` | `components/site` | Works |
| `/tests` | `components/online` + `site` | Works |
| `/tests/[id]` | `components/online` + `site` | Works |
| `/sample` | `components/online` + `site` | **404 — local and live** |
| `/forbidden` | `site/StatusPage` | Works |
| 404 / error | `site/StatusPage` | Works |

**`/sample` is broken by content, not code.** It calls `notFound()` when
`sampleList()` is empty, and that query wants `freeSample: true AND
published: true`. Four sample papers exist locally but **all four are
drafts**, so the page 404s on both machines.

**Placeholders.** `[ADDRESS]`, `[PHONE]`, `[CENTRE NAME]`,
`[OPENING HOURS]`, `[PRICE]` are **no longer on any page**. They survive
only in `src/content/site.ts`, which **nothing imports any more** — a
dead file. Real values now come from the `Setting` table.

---

## 4. Booking

Four steps on `/book`: test → place → details → payment.
Tables: `Booking`, `Setting`. Also runs in the bot.

| Piece | State |
|---|---|
| `/book` wizard, 4 steps | Works (screenshotted in both languages) |
| Prices, seats, centre times | Works — from `Setting` |
| Payment by card screenshot | Built, **never proven** |
| Bot booking (same flow) | Built, **never proven** |
| Admin → Bookings (check, confirm, reject) | Works, empty |
| Admin → Settings | Works |

`Booking` carries `code`, `kind`, `place`, `slotStart`, `fullName`,
`phone`, `price`, `status`, `screenshotPath`, `screenshotVia`, `cash`,
`decidedBy`. Status runs `AWAITING_PAYMENT → CHECKING → CONFIRMED /
REJECTED / EXPIRED / CANCELLED`.

**Problems**

- **Zero bookings have ever been made**, on either machine. The whole
  path from "choose a test" to "confirmed" is unproven.
- Live `Setting` has prices, address and seats, but **`card` and
  `cardHolder` are empty**. A student who reaches the payment step on
  the live site is asked to pay a card number that is not there.

---

## 5. Taking a test

| Path | Route | State |
|---|---|---|
| Online, choose | `/tests`, `/tests/[id]` | Works |
| Online, cover | `/tests/[id]/start` | Works |
| Online, sit | `/tests/[id]/sit` | Works locally; never sat end to end |
| Centre PC | `/centre` | QR login proven; a full sitting never finished |
| Free sample | `/sample` | **404** |
| Result in Telegram | bot | **Never proven** |

**Resume** is the strongest part. `SittingSection.startedAt` and
`progress` were added so a reload cannot cost an attempt: the clock is
`limit − (now − startedAt)` computed on the server, answers come from
localStorage and a server copy every 30 seconds, and the newer wins.
Tested for Reading. **Never tested for Listening plays or Speaking
parts** — there was no content to test with at the time.

**Writing photo upload** exists (`WritingPage`, a late-upload migration)
and has never been exercised.

**Problems**

- `Sitting` and `SittingSection` are **empty on both machines**. Nobody
  has completed a test anywhere.
- No `Recording`, no `Mark`, no `TelegramSend` row has ever existed.

---

## 6. Profile and My tests

`/profile` — account, language, my tests, logout. Design:
`components/auth` + `online` + `site`. Both languages. Works.

With no sittings anywhere it is permanently an empty state, so the
filled version has never been seen.

---

## 7. Admin

All of it uses `components/admin` + `admin/ui`. Visually consistent.

| Page | Does | State |
|---|---|---|
| `/admin` | Redirects by role | Works |
| `/admin/sittings` | Every sitting, filters, detail, Writing photos | Works, empty |
| `/admin/papers` | The library | Works |
| `/admin/papers/[id]` | The editor | Works — **older `.btn`/`.card` CSS** |
| `/admin/papers/[id]/as-candidate` | Preview | Works |
| `/admin/papers/[id]/feedback` | Teacher feedback | **500 — broken** |
| `/admin/papers/import` | Import from PDF | Page loads |
| `/admin/bookings` | Check screenshots, confirm/reject | Works, empty |
| `/admin/settings` | Prices, card, seats, times | Works |
| `/admin/teachers`, `/teachers/staff` | Marking teachers | Works |
| `/admin/users`, `/users/[id]` | Students | Works |
| `/admin/mark/[section]` | Marking | Works, empty |

**The 500.** `feedback/page.tsx:51` calls `cn()`, which lives in
`admin/ui.tsx` behind `"use client"`. A server component cannot call it.
Typecheck and `next build` both pass — this only appears when the page
is opened.

---

## 8. Teachers

Two unrelated kinds of teacher, which is confusing:

| Kind | Identified by | Signs in at | Pages |
|---|---|---|---|
| Staff teacher | `User` row, role `WRITING_TEACHER` / `SPEAKING_TEACHER` | `/admin/login` | `/admin/mark/[section]` |
| Telegram teacher | `Student` + `TeacherRole` row | `/login` (Telegram) | `/teach`, `/teach/review` |

`TeacherRole` holds `review` and `mark: Skill[]`. Review reads papers
flagged `forReview` (8 locally) and writes `Review` rows (1 locally).

**Problems**

- Two parallel teacher systems with different logins and different
  screens. Nothing says which is the real one.
- `/teach` is `components/site` + `ui`; `/teach/[section]` is
  `components/admin`. A teacher crosses two designs in two clicks.
- No `TeacherRole` live, so nothing to review there.

---

## 9. Bot

Long polling, own service. Commands: `/start`, `/help`, `/book`,
`/language`. A booking conversation walks
`idle → kind → place → day → time → name → phone → pay → summary`,
with state in `BotState`.

| Flow | State |
|---|---|
| `/start` welcome, language pick | Works |
| `/start <token>` QR login, Yes/No confirm | **Proven** |
| Booking conversation | Built, never completed |
| Payment screenshot upload | Built, never proven |
| Result message | Built, **never sent** |
| Errors to `ADMIN_CHAT_ID` | Works |

Pictures are sent by `file_id` after the first upload, so repeat sends
are cheap. Everything is HTML with user text escaped.

**Still to do in BotFather:** the command list (`/start`, `/help`,
`/book`, `/language`) is not registered, so the menu button shows
nothing. No description, no about text, no profile picture.

---

## 10. Database

25 tables, 18 migrations, **identical on both machines**.

| Group | Tables |
|---|---|
| Papers | `Paper`, `Part`, `Paragraph`, `Group`, `Question`, `MatchOption`, `MediaName` |
| Sitting | `Sitting`, `SittingSection`, `WritingPage`, `Recording`, `Mark` |
| People | `Student`, `StudentSession`, `User`, `TeacherRole`, `LoginToken` |
| Commerce | `Booking`, `Setting` |
| Bot | `BotState`, `TelegramSend` |
| Other | `AuditLog`, `Review`, `Submission`, `Response` |

| Table | Local | Live |
|---|---|---|
| Paper | 26 | 2 |
| Question | 120 | 36 |
| MediaName | 112 | 0 |
| Student | 8 | 2 |
| User | 3 | 1 |
| TeacherRole | 2 | 0 |
| LoginToken | 124 | 10 |
| AuditLog | 89 | 11 |
| Review | 1 | 0 |
| BotState | 1 | 0 |
| Setting | 1 | 1 |
| Sitting, SittingSection, Mark, Recording, WritingPage, Booking, TelegramSend, Submission, Response | 0 | 0 |

**`Submission` and `Response` are dead** — left from the old
browser-delivered product, replaced by `Sitting`.

---

## 11. Server

`cefermock.chinozlik.uz` on `212.47.64.88`, beside chinozlik, which is
untouched.

| Thing | State |
|---|---|
| `cefermock` (web, :3003) | active, enabled |
| `cefermock-bot` | active, enabled, `Restart=always` |
| `cefermock-backup.timer` | active, last ran 03:20 today |
| TLS | valid to March 2027, auto-renewing |
| Deployed commit | `a0753e0` — same as local HEAD |

**Deploy guards** (`deploy_from_github.sh`): `.env`, `media/` and
`node_modules` excluded from the sync with anchored patterns; `prisma
migrate deploy` never `migrate dev`; `nginx -t` before reload so a bad
config cannot take chinozlik down; the bot restart may fail without
failing the deploy; health check on `127.0.0.1:3003`.

**Backups** at `/var/backups/cefermock`, root-only, 14 days. Nightly
runs are landing: `db-2026-12-21_0320.sql.gz` is 18 KB.
**The media tarballs are 121 bytes — an empty folder.** Correct today
(nothing uploaded) but it means the uploads half has never really been
tested.

**Only on this Mac:** 24 of 26 papers including all of Mock 1, every
uploaded media file, both teachers, and uncommitted work —
`src/lib/online/` (untracked), plus edits to `OnlineRunner.tsx` and
`admin/actions.ts`.

---

## 12. Content

| Paper | Local | Live |
|---|---|---|
| Mock 1 — Listening / Reading / Writing / Speaking | published, in use | **absent** |
| Free sample — ×4 | draft | absent |
| TEST PAPER 1 — Reading | draft | draft |
| Multilevel Reading Paper 1 | draft | draft |
| Multilevel Listening 1–6, Reading 2/3/5, Writing 1, Speaking 1 | draft | absent |
| IELTS Reading 1–4, Listening 1 | draft | absent |

8 papers are flagged `forReview`. 4 are `freeSample` but none is
published, which is why `/sample` 404s.

---

## 13. Inconsistencies

- **Three design systems side by side.** `components/site` (public),
  `components/admin` + `admin/ui` (panel), and the older CSS classes
  `.btn .card .pop .seg .appbar .ptabs .input .select` still used by six
  files — the whole paper editor: `Library`, `NewPaper`, `AttachFile`,
  `editor/Editor`, `editor/Sections`, `editor/Question`.
- **A teacher crosses two designs in two clicks** (`/teach` is public
  design, `/teach/[section]` is panel design).
- **Two teacher systems** with separate logins (§8).
- **Two session designs** (§1).
- **`src/content/site.ts` is dead** — imported by nothing, still
  carrying the `[PLACEHOLDER]` strings.
- **`Submission` and `Response` tables are dead.**
- Uncommitted work sitting in the tree (§11).

---

## 14. Never tested or proven end to end

1. A complete sitting, anywhere — online or at the centre.
2. The result message in Telegram. Nothing has ever been sent.
3. Any booking, by website or bot.
4. Payment screenshot upload and the confirm/reject decision.
5. Writing photo upload, and marking it.
6. Speaking: 8 recordings reaching the marking screen.
7. Resume for Listening (plays) and Speaking (parts).
8. The media half of the backup (every tarball so far is empty).
9. `/sample`, which has never once rendered.
10. Teacher review → feedback → the paper being fixed.

---

## 15. Security and data risks

| Risk | Detail |
|---|---|
| **Bot token exposed** | It was pasted into a chat on 16 Dec. It is correctly `chmod 600` in `/opt/cefermock/.env` and absent from git, but it should be reissued in BotFather. |
| **Admin password in a plain file** | `~/Downloads/cefermock-admin-credentials.txt`, chmod 600, and in the chat log. One admin account, one password, no second factor. |
| **JWT sessions cannot be revoked** | Staff and centre cookies are valid until they expire. There is no way to end one early. |
| **Live payment card not set** | `Setting.card` is empty live, so the payment step shows a blank card number. |
| Good: secrets never in git | Checked — no token or password anywhere in the tree. |
| Good: audit trail | `AuditLog` is append-only and covers sign-ins, marks, publishing. |
| Good: teacher isolation | Marking screens select no student name. |
| Good: backups | Nightly, root-only, 14 days, verified running. |

---

## TOP 10 PROBLEMS

1. **The live site has no content.** Two draft papers; nothing can be
   sat, booked or bought. Mock 1 is finished and sitting on this Mac.
2. **Nobody has ever completed a test, anywhere.** Zero sittings on both
   machines. The core path of the product is unproven.
3. **No result has ever been sent.** The end of the product — a score
   reaching a student — has never happened once.
4. **`/admin/papers/[id]/feedback` returns 500.** `cn()` called from a
   server component. Build and typecheck both miss it.
5. **No booking has ever been made**, and live `Setting.card` is empty,
   so the payment step cannot be completed on the real site.
6. **`/sample` 404s on both machines.** The free sample — the shop
   window for people who have not paid — has never worked.
7. **No teacher exists live.** `TeacherRole` is empty, so nothing can be
   marked or reviewed on the real server.
8. **The bot token should be reissued.** It was pasted in plain text.
9. **Three design systems and two teacher systems** in one product. The
   paper editor is still on the old CSS; a teacher crosses designs in
   two clicks.
10. **Uncommitted work in the tree** — `src/lib/online/` untracked plus
    two modified files. It is not in git and not on the server.
