# CeferMock design rules

Read this before changing any page. Every page must follow it. When unsure, copy the nearest page that already does.

## 1. Two looks, never mixed

| Look | Built from | Used by |
|---|---|---|
| **Student look** | `components/site`, `ui/button-styles`, `components/online`, `components/booking`, `components/auth`, `components/exam` (exam screens) | Every page a visitor or student sees: landing, FAQ, tests, test page, book, login, profile, sample, status and error pages, centre PC, exam screens |
| **Work look** | `components/admin` + `@/components/admin/ui`, inside the panel shell (sidebar on desktop, top tabs on phone) | Every page someone *works* on: `/admin/*`, and everything under `/teach/*` (review, marking) |

- A page belongs to exactly one look.
- A flow never switches look halfway. A teacher who goes from "Review tests" to "Mark Writing" stays in the work look.
- **No other CSS.** The old classes (`.btn .card .pop .seg .appbar .ptabs .input .select .pg .hd .tbl .badge .muted .sm`) are being removed. Don't add new uses.

## 2. Shared tokens (both looks)

- **Fonts:** Geist (`--font-geist`). Exam passages use Source Serif 4 (`--font-exam`).
- **Colour:** zinc for everything neutral, plus exactly one blue (`blue-600`, #2563eb) for the primary action, the selected state and links.
  - **Amber** only means "waiting / needs your action".
  - **Red** only means an error, or a warning about something that can't be undone.
  - No other colours.
- **Card:** `rounded-xl bg-white ring-1 ring-zinc-950/[0.08] shadow-[0_1px_2px_rgb(15_23_42/0.04)]`. In the work look, use `<Card>`.
- **Radii:** inputs and buttons `rounded-lg`, cards `rounded-xl`, dialogs `rounded-2xl`.
- **Buttons:**
  - Student look: `buttonClass(variant, size)`. Work look: `<Button>`.
  - **One primary button per screen.**
  - Labels are short verbs: "Book a test", "Start", "Hand in", "Review", "Save changes".
- **Overlays:** `useReveal` + `.ui-backdrop` / `.ui-pop`. Every overlay has a visible way out, closes on Esc, and unmounts on route change.

## 3. Student look: page layout

| Page kind | Container |
|---|---|
| Reading pages: FAQ, profile, login, status | `mx-auto max-w-3xl` |
| Flows with a side card: `/book`, `/tests/[id]` | `mx-auto max-w-5xl` |
| Lists and landing: `/tests`, `/` | `mx-auto max-w-6xl` |

- Side padding: `px-4 sm:px-6`. Top: `py-10 sm:py-14`.
- **Order on every page:** back link (if any) → eyebrow (optional) → H1 (`text-[30px] sm:text-[36px] font-semibold tracking-[-0.03em]`) → one-sentence intro → content.
- **Every state has a heading and at least one action.** An empty state is an icon + a title + one sentence + one button. Never a blank area. Never a background with nothing on it.

## 4. Work look: page layout

- `<PageHeader title description>{actions}</PageHeader>`, then `Segmented` filters, then `Card`s.
- Tables turn into stacked rows on phones. Nothing is cut off. If the top tabs don't fit on a phone, they scroll sideways.
- **Every page renders on the server without crashing.** Never call a `"use client"` helper such as `cn` from a server component: import the plain helper from a server-safe file.

## 5. Names and words

- **A test's display name is its mock name** ("Mock 1"). The section is a separate label or chip ("Listening").
  - **Never** "Listening · Mock 1 — Listening" or "Full mock · Full mock".
  - In student pages, a full mock is "Mock 1" under the "Full mock" heading.
  - Admin may show the full paper title.
- Section names stay English in both languages (Listening, Reading, Writing, Speaking). They're the exam's own words.
- **Counts** go through `t.tests.count(n, unit)`. Never "1 parts".
- Sentence case everywhere. No Title Case except people's names.
- Prices never mention AI or teachers. "Takes more work to check" is the only reason given.
- "No refunds" appears wherever money or starting a test is involved.

## 6. Language

- Every student-facing string lives in `src/lib/i18n/dict.ts`, in both languages. Bot texts live in `src/bot/messages.ts`.
- **Nothing English is hard-coded in student pages**, including small labels inside shared components such as the login card.
- Admin and the work look are English only. Exam content is English.
- Uzbek uses `ʻ` (U+02BB) in oʻ / gʻ and `ʼ` (U+02BC) for the tutuq belgisi.

## 7. Dates, money, phones

- **Dates** only through `src/lib/i18n/dates.ts`, always in Tashkent time. Never `toLocaleDateString`, and never `Intl` with an Uzbek locale. Add helpers there if a new format is needed.
- **Money:** `t.common.price(n)` gives "80 000 so'm".
- **Phones:** `+998 90 123 45 67`.

## 8. Phones (390 px)

- Names wrap; they're never cut to "Sardo…".
- Headers stack: avatar, then name, then details, then buttons.
- The main button of a flow is full width.
- Side cards move under the main content.
- Long Uzbek labels wrap instead of truncating.

## 9. Before you finish any UI change

1. Screenshot the page at 1280 and 390 wide, in Uzbek and English, logged out and logged in if it differs.
2. Put it next to its neighbour pages. Spacing, headings, buttons and cards must match.
3. `npm run smoke` passes (no page returns 500 or shows the error screen).
