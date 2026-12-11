# Student UI for the centre: drop-in code

This is the candidate side for the centre PCs, in the same style as the admin
panel. **Use the markup and classes exactly as they are.** Your job is only to
wire the data and fill the server actions.

The `screenshots/` folder shows how every screen must look.

## Files

**Replaced.** Same exports and props as before, so nothing that imports them
breaks:

```
src/components/exam/shell.tsx      cover sheet, header, clock, part tabs, buttons. Restyled. Adds Brand and examText.
src/components/exam/AudioPart.tsx  the Listening player. Restyled. Same play-count rules.
src/components/exam/SpeakerTest.tsx
src/components/PaperRunner.tsx     Listening and Reading. Restyled, with a confirm dialog before finishing, and a new `centre` prop.
```

**New:**

```
src/components/centre/CentreFlow.tsx      the whole journey: QR → choose → sections → finished → QR
src/components/centre/CentreScreens.tsx   LoginScreen, ChooseMock, FinishedScreen, CentrePage
src/components/centre/WritingOnPaper.tsx  Writing at the centre: tasks on screen, clock, "I've finished". Nothing is typed.
src/components/centre/SpeakingCentre.tsx  Speaking: 8 parts, pictures, for/against lists, each part uploaded as it ends
src/app/centre/page.tsx                   the page the centre PCs keep open all day
src/app/centre/actions.ts                 server action signatures. You fill the bodies.
```

These files depend on `@/components/admin/ui` (already in the repo), on
`lucide-react`, and on **`qrcode.react`**. Install `qrcode.react`.

## Rules

1. **Do not change markup, classes, wording or layout** in the files above.
   If something truly can't work, change the smallest thing possible and say
   so in your report.
2. Keep every signature in `actions.ts`. Fill the bodies, following
   `docs/centre-build.md` §6–8:
   - one-time tokens that last 2 minutes and work once
   - the student session cookie
   - AuditLog rows.
3. **`finishCounted`: re-grade on the server** from `answers`. Never store
   the `correct` the browser sends.
4. **`uploadRecording`:** each call carries one part. On a retry, replace
   that part's recording; don't add a second one.
5. **Students never see scores on the PC.** `PaperRunner` in `centre` mode
   already hides all marking. Don't add any.
6. Every number comes from `spec.ts`. That includes the times, the word
   guidance, the Speaking stages and the play counts.

## Routing

- **`/centre`** is the only page the centre PCs use.
- **Public site** (the operator has approved this): keep `/` and `/faq`.
  - Delete `/test/**`, `/account/**` and `RandomTestButton`.
  - Delete `WritingRunner.tsx` and `SpeakingRunner.tsx`, after the admin
    preview stops using them (next section).
  - Remove "Tests" and "Sign in" from `SiteHeader`.

## Admin preview

`/admin/papers/[id]/as-candidate`:

| Section | Render | Shows |
|---|---|---|
| Listening, Reading | `<PaperRunner paper preview={{ backTo }} />` | "Preview · answers aren't saved". There is no Finish button. |
| Writing | `<WritingOnPaper paper onFinish={() => {}} />` | Same as a candidate sees |
| Speaking | `<SpeakingCentre paper uploadPart={async () => {}} onFinish={() => {}} />` | Records, but stores nothing |

None of these call `/api/submissions`, which fixes the "No such paper" bug.

## Check in a browser before you report back

Check at 1366×768:

1. `/centre` shows the QR code.
2. With the bot unset, it shows "Telegram isn't set up".
3. After scanning (or a test token marked confirmed), the screen shows
   "Hi, <name>".
4. A section with no paper in use shows "No test available right now", and
   Full mock is disabled.
5. **Full mock**, in order:
   - Listening: the cover sheet has the headphone test. Playing works twice,
     then locks.
   - Reading: the Finish dialog appears.
   - Writing: the amber notice shows, and so does "I've finished".
   - Speaking: 8 parts. The pictures appear on parts 4–7 and the lists on
     part 8. Each part says "saved".
   - The finished screen shows "Hand your Writing paper to the desk".
6. The admin's Sittings shows the new sitting with L and R scores and
   `W upload`. The Speaking queue has 8 recordings.
7. Cut the network during a Speaking part. "Your answer didn't save. Call the
   desk" appears, and Try again works once the network is back.
8. After 30 seconds on the finished screen, it returns to the QR code.

Send screenshots of each.
