<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## onsonCefer

An exam platform for the Uzbek national multilevel English exam.

**Read `docs/centre-build.md` first** — it is the live plan: a learning
centre running mock exams on its own computers, with Telegram login, Writing
on paper and photographed, and two teachers marking. It carries its own build
order and its own list of decisions that must not be reopened.

**Then `docs/import-build.md`** — how a paper is built from a PDF or from
photographs. It runs after centre-build's step 3 and before its step 4. Its
hard rule: **no model ever judges another model's output.** Every check
after the reading stage is plain code.

**Then `docs/HANDOFF.md`** — the complete picture of what already exists,
written for exactly this situation.

**`docs/the-paper-exam.md`** is the direction change that led here, kept for
its reasoning. `centre-build.md` narrows it: Listening, Reading and Speaking
are sat on the computer, and only Writing is on paper, so OMR and handwriting
OCR are out of scope.

**Read `docs/exam-rules.md` before touching `src/lib/exam/`, the runners, or
anything about timing, navigation or marking.** It records how each section
actually behaves, which file enforces each rule, and where the platform
knowingly differs from the real exam.

**Read `docs/marking.md` before touching anything about Writing or Speaking
scores.** The multilevel scheme anchors each group of questions to a CEFR
level and caps it there, which is not how IELTS works — and `spec.ts`
currently holds IELTS's shape for both sections, which is wrong.

**To put a paper in, read `docs/import-api.md`** — `POST /api/import` with a
bearer token takes a paper in the paper format, validates it exactly as the
panel does, and stores it as a draft. There is no way to publish through it.

Two rules that are easy to break by accident:

- **`src/lib/exam/spec.ts` is the only place a part count, question count or
  duration may live.** The same number anywhere else is a bug.
- **No exam content is copied from Cambridge IELTS books, official UZBMB
  sample papers, or commercial prep books.** `reference/` is format reference
  only and is gitignored.
