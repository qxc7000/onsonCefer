# CeferMock

Mock exams in the Uzbek **Multilevel CEFR** format — Listening, Reading, Writing,
Speaking, each scored 0–75, the level from the average. Sat at our centre in
Tashkent on our computers, or online on the student's own computer; Writing is
always on paper. Students log in with Telegram (**@cefermock_bot**), book and pay
by card screenshot, the owner confirms, and the result comes back in Telegram.

**All of this was built in earlier sessions of this same agent.** Nothing here is
someone else's code. **Read `docs/DESIGN.md` before any UI change**, and
`docs/PLAN.md` before anything else — it is the master plan: every page, flow,
message and job. When a page changes, update its entry in `docs/PLAN.md` in the
same commit.

## Running it

```bash
npm run dev        # localhost:3000
npm run bot        # the Telegram bot (long polling, its own process)
npm test           # vitest, no database needed
npm run lint
npm run smoke      # every route, every role, both languages — before any deploy
npm run inventory  # what is actually in the database
```

## The map

Two looks, never mixed (`docs/DESIGN.md` §1).

**Student look** — `components/site`, `online`, `booking`, `auth`, `exam`:

| Route | What |
|---|---|
| `/` `/faq` `/staff` | landing, FAQ, staff sign-in chooser |
| `/tests` `/tests/[id]` | the shop |
| `/tests/[id]/start` `/sit` | sitting a test online |
| `/sample` `/sample/[id]` | the free sample, real exam screens |
| `/book` | the four-step booking |
| `/login` `/profile` | Telegram login, account |
| `/results/[id]` | the result page — **being built in Job 2 part 2** |
| `/centre` | the centre PC: QR login → tickets → runner |
| `/forbidden`, 404, error | `site/StatusPage` |

**Work look** — `components/admin` + `@/components/admin/ui`, inside the panel shell:

| Route | What |
|---|---|
| `/admin` | Today: payments to check, today's centre bookings, marking waiting, setup checklist |
| `/admin/bookings` `/sittings` `/users` `/settings` | the owner's day |
| `/admin/papers` `/[id]` `/[id]/feedback` `/import` | the paper library and editor |
| `/admin/teachers` | Telegram teachers and their sections |
| `/teach` `/teach/review` `/teach/review/[id]` | a teacher's work and paper review |
| `/teach/mark/[section]` | the marking queues (blind) |

**Folders:** `src/app` routes · `src/components` the two looks · `src/lib/exam`
(spec, validation, marking) · `src/lib/i18n` (`dict.ts`, `dates.ts`) ·
`src/lib/admin`, `student`, `booking`, `centre`, `teach`, `telegram`, `online`,
`import`, `db` · `src/bot` (messages, conversation, state) · `prisma/` ·
`content/mock-1` (the authored papers) · `media/` (uploads, never in git) ·
`ops/` (systemd, nginx, backup) · `docs/`.

**Main tables:** `Paper → Part → Paragraph / Group → Question → MatchOption`,
`MediaName`, `Review` · `Student`, `StudentSession`, `LoginToken`, `TeacherRole`,
`User` (the owner only) · `Booking`, `Setting` · `Sitting → SittingSection →
WritingPage / Recording → Mark` · `BotState`, `TelegramSend` · `AuditLog`.

## Hard rules

- **No copied exam content, ever.** Not Cambridge IELTS, not official UZBMB
  papers, not prep books, not websites. `reference/` is format reference only,
  gitignored, and never a source of questions.
- **No invented facts.** Prices, bands, hours, addresses, phone numbers and
  contacts come from the `Setting` table or the owner. Never make one up.
- **`src/lib/exam/spec.ts` is the only place a part count, question count or
  duration may live.** The same number anywhere else is a bug.
- **Every student-facing string lives in `src/lib/i18n/dict.ts`**, in both
  languages. Dates only through `src/lib/i18n/dates.ts`, always Tashkent time —
  never `toLocaleDateString`, never `Intl` with an Uzbek locale. Admin and the
  work look are English only.
- **Secrets only in `.env`.** Never in git, logs, reports or chat.
- **No Mac `say` audio on live.** `draft-audio/` is for local testing;
  `ops/check-no-draft-audio.sh` guards the deploy. Live Listening needs real
  audio.
- **The server re-grades every answer.** A score computed in the browser is
  never trusted or stored.
- Results are shown only when every section is marked. Payment screenshots are
  admin only. No refunds, said wherever money or starting a test is involved.
- **Never call a `"use client"` helper (such as `cn`) from a server component.**
  Import it from the server-safe file.

## Deploying

```bash
npm test && npm run lint && npm run build && npm run smoke   # all must pass
git push origin main
ssh <server>  # 212.47.64.88
sudo /opt/cefermock/deploy_from_github.sh
```

The script pulls `main`, runs `prisma migrate deploy` (never `migrate dev`),
excludes `.env`, `media/` and `node_modules` from the sync, checks `nginx -t`
before reloading so the neighbouring chinozlik site cannot be taken down, and
health-checks `127.0.0.1:3003`. Then run `npm run smoke` against the live site as
a visitor only. Services: `cefermock`, `cefermock-bot`,
`cefermock-backup.timer`. Backups: `/var/backups/cefermock`, 14 days.

## The docs

| File | What |
|---|---|
| `docs/PLAN.md` | **read first** — every page, flow, message, and the job order |
| `docs/DESIGN.md` | the design rules, binding on every page |
| `docs/audit/AUDIT.md` | the full state of the code and both databases, 21 Dec 2026 |
| `docs/exam-rules.md` | how each section behaves; read before touching `src/lib/exam/` or the runners |
| `docs/marking.md` | the multilevel marking scheme; read before touching Writing or Speaking scores |
| `docs/import-api.md` | `POST /api/import`, the paper text format |
| `content/mock-1/SOURCES.md` | where every picture in Mock 1 came from, and its licence |

History, not instructions: `docs/HANDOFF.md`, `docs/the-paper-exam.md`,
`docs/centre-build.md`, `docs/status-report.md`, `docs/brief*`. They describe
earlier shapes of the product. Where they disagree with `docs/PLAN.md`, the plan
wins.
