# 04 — Every student page: what's wrong, and how it should be

**What this is built from.**
- **Code read:** `app/page.tsx`, `components/site/{chrome,landing,steps,StatusPage}.tsx`, `app/{faq,staff,login,forbidden}/page.tsx`, `not-found.tsx`, `error.tsx`, `components/auth/{LoginPage,TelegramLogin}.tsx`, `app/book/*`, `components/booking/BookingFlow.tsx`, `app/tests/[id]/{page,start/actions,sit/*}`, `components/online/{TestPage,OnlineRunner}.tsx`, and the state logic in `ResultPage.tsx`, `MyTests.tsx`, `WritingAtHome.tsx`, `SpeakingCentre.tsx`, `AudioPart.tsx`, `TicketsScreen.tsx`, `CentreScreens.tsx`, `CentreFlow.tsx`, plus the dictionary sections they use.
- **Screenshots seen in full:**
  - rehearsal `1-visitor-sample` (all 7; the tall phone shots cut into strips at full width)
  - `2-online-student` student pages 01–05, 08–25, 27, 37–39
  - `6-mistakes` 04–09
  - `docs/audit/after` for landing, FAQ, staff, tests, tests-detail, book and profile (en + uz desktop, narrow)
- **Not covered, and why:**
  - **The centre PC** has never been sat in the rehearsal (journey 3 isn't done), so there are no screenshots. Its section below comes from code only.
  - The **Speaking question screens** weren't captured (the rehearsal used a fake mic).
  - The **language gate**, `AccountMenu`, `ProfilePage`, `TestList` and `shell.tsx`/`PaperRunner.tsx` beyond what the screenshots show weren't read line by line.

---

## A. Rules that apply to every student page

1. **Pages that wait on someone else update by themselves.** This is the owner's question. Rehearsal shot `08-student-after-confirm` is byte-for-byte the same file as `05-book-sent-waiting`: after the owner confirmed, the student's screen didn't change at all. The waiting states:
   - `/book` "We're checking your payment"
   - `/tests/[id]` while awaiting, checking or rejected
   - the result page's "Being marked"
   - the profile's status chips
   - the centre tickets screen

   **Build:** one `useAutoRefresh(active)` hook. While `active` and the tab is visible, it calls `router.refresh()` every 10 s and again on focus; it stops at a final state. `active` comes from the server's state for that page. The `/book` Sent screen keeps polling `status()` and turns into "✅ Confirmed" (online: Start; centre: the seat time and address) or "❌ Payment not found — <reason>" with "Send a new screenshot".
2. **Errors are words, never codes or thrown text.** Every server action returns `{ ok: true } | { error: <code> }`, and the page shows `t.errors[code]`. Today:
   - `/book` shows raw `not_an_image`, `too_big`, `wrong_state`, `no_refund_required` (`BookingFlow.tsx:160`);
   - the Writing upload shows `e.message`, which in production is Next's generic text;
   - `finishSpeaking` and `requireStudent` throw English sentences.
3. **One primary button per screen** (DESIGN §2). The exam bar has a blue "Hand in Reading" at the top **and** a blue "Next part" at the bottom (rehearsal 11–16); on the last part both say "Hand in". Make the top one outline.
4. **The level is translated.** "Below B1" comes from `spec.ts` and shows in English on Uzbek pages (result page, profile, sample score). Keep the threshold in `spec.ts`; the label comes from `dict.ts` (uz e.g. "B1 dan past" — native check).
5. **Sections vs parts.** English says "4 sections" on the landing but the catalog says the full mock is "4 parts" (`catalog.ts:87`, seen on /tests and /book) — while Listening has "6 parts". In Uzbek "qism" is used for both ("4 qism, imtihon tartibida" and "Qismlar: 6"). **Fix:** full mock = "4 sections" / "4 boʻlim" (native check), part = "part" / "qism".
6. **One Uzbek verb for booking:** "yozilish" everywhere. The result page says "Yana test band qilish".
7. **No numbers outside `spec.ts`.** Hard-coded today:
   - the landing hero: `minutes(45)`, `minutes(60)`, `count(8, "questions")` (`landing.tsx:91-94`)
   - the Reading card: `["time", "60"]` (`:206`)
   - the level bands: `LEVELS` in `landing.tsx:321`
8. **Fix every error the dev overlay shows.** Every exam screen in the rehearsal shows the Next.js overlay with **1 to 5 "Issues"** (landing and booking show none). Those are real console errors or hydration warnings in the exam runners. Open each, fix, and add a smoke check that fails on console errors on the exam pages.
9. **The Writing story has to be true everywhere.** See Owner decision O1.

---

## B. Page by page

### Landing `/`
| Problem | Where | Fix |
|---|---|---|
| The example result shows **Writing 52 / 75** and an average of four (56 → B2), in three places: the hero's Telegram card, "How it works" step 4, and the Results section. The text under Results says "each section 0–75, the average of the four gives your level". The real result shows Writing as a raw mark and averages three (rehearsal 38: "Writing 20 raw · average 34"). | `landing.tsx:146-178, 327-396`, `steps.tsx:137-175` | O1. Until Writing has an official conversion: show Writing as "raw" in the examples and say the average is of the other sections. |
| English inside the pictures on the Uzbek page: "Your mock result", "Level", "Reading · Part 2". | `steps.tsx:100, 152, 169` | From `dict.ts`. |
| Hard-coded minutes and counts (A7). | `landing.tsx` | From `spec.ts`. |
| The Telegram card sits on top of the tickets picture's Start button and hides half of it (desktop and phone). | hero | Move the card down or left so the button reads whole. |

### Header and footer
Fine in every screenshot, both languages, phone and desktop.

### FAQ `/faq`
- No one-sentence intro under the H1 (DESIGN §3 order).
- After the owner decisions, add answers for: paying after the 2 hours, moving a centre time, cash, and how Writing is scored today.

### Staff `/staff`
Fine.

### Login `/login`
- Works.
- The container isn't the reading-page container (`px-6 py-14 sm:py-20` instead of `max-w-3xl px-4 sm:px-6 py-10 sm:py-14`).

### Tests `/tests`
- The full mock row reads "4 parts · 180 min" (A5).
- "Best on a computer" is an amber box. Amber means "waiting / your action" (DESIGN §2); a tip is zinc.

### One test `/tests/[id]` — by state
| State | Problem | Fix |
|---|---|---|
| guest | A student who paid but is logged out on this device sees "Book this test" — the ✅ message's "Open the test" lands here. | Under the button: "Already booked? Log in" → `/login?next=/tests/<id>`. The ✅ button itself goes through login (02 §7). |
| awaiting / checking / rejected | Never updates (A1). | Auto-refresh. |
| in_progress, **centre** booking | "Continue the test" links to `/tests/<id>/sit`, which only opens online sittings. | Centre: "You're sitting this at the centre" with no button. |
| booked_centre, time passed | "Your seat: <yesterday>" forever. | "This time has passed. Write to us." (+ D5 in 01). |
| two bookings for this test (03 §1.3) | Only the newest is shown; the paid one's Start is hidden. | Fixed by 03 §1.3 (refuse the duplicate) and `nextStep`. |
| the paper archived after booking | The page 404s (`catalogItem` → null). | 03 §6.1: the booking decides. |

### Book `/book`
| Step | Problem | Fix |
|---|---|---|
| 2, centre | No centre times at all → an empty row and no message; Continue stays grey. | The no-times message (01 A5). Uzbek `noTimes` says "no time on this day", English says "this week" — one meaning for both. |
| 2 → 3 | A time that filled up sends them back to step 2 with **the same, stale list**. | `router.refresh()` the slots. |
| 4 | Amount from today's catalog, not the booking (01 A12). | `booking.price`. |
| 4 | Raw error codes; HEIC accepted by the picker and refused by the server; a wrong type or a big file is ignored without a word; the hint says "up to 10 MB", the real limit is 1 MB (03 §7.0). | A2 + shrink before upload + one intake (01 §E3). |
| 4 | **Back** is still there after the booking exists. Going back and picking another test makes a second booking that holds a seat for 2 h. | On step 4, "Change" keeps the same booking; picking a different test cancels the open one first. |
| 4 | No Cancel (01 D3). | |
| 4 | "Send it in Telegram" builds `https://t.me/<bot>?start=pay_` by hand — empty bot name → broken link. | `botLink()`. |
| Sent | Never changes (A1, the owner's question). The heading has an emoji **and** an icon for the same thing ("⏳" + clock). | Polls; shows Confirmed / Rejected. One of the two marks. |
| resume, rejected | The reason isn't shown. | The reason in red above the upload, as on the test page. |
| resume, expired | Says "awaiting" forever; upload → raw `wrong_state`. | "This booking ended. Book again." |
| logged out, `?code=` | The code is dropped on the way through login. | Keep it in `next`. |

### Before you start `/tests/[id]/start`
- Three buttons: "Not now", "**Try a free sample**", and the primary "Start" (rehearsal 10). A free-sample button on the start page of a test they've paid for is out of place. Remove it.
- The rest is right: the tick gates Start, and no refunds is shown.

### The exam screens (online; the centre uses the same runners)
| Screen | Problem | Fix |
|---|---|---|
| All | Two blue buttons (A3). Dev overlay issues (A8). | |
| All, phone (390) | The bottom bar overflows: the part chips and the "Next / Hand in" button are cut off on the right (rehearsal 04, 06: "Read…", "Nex…"). | The bar wraps, or the chips scroll and the button stays whole. |
| Listening | Works: plays twice, locks, counts ✓ (11–15). | — |
| Reading hand-in | Amber at half, red at 3 of 35, "Go back" big ✓ (16, 07). | — |
| Writing tasks | A task's bullet list runs into one line: "In your note: - say why … - say what … - say when …" (rehearsal 18). | Keep line breaks in task and passage text (`white-space: pre-line`, or `- ` lines as a list). |
| Writing tasks | "about 50 words", "Informal letter", "Task 1.1" are English on the Uzbek screen. | "Task 1.1" and the task names are the exam's own words (keep). "about 50 words" is UI → dict. |
| Writing upload (computer) | "Open this page on your phone" — no way to do that quickly, and the 20-minute window is running. | Show a QR on this screen that opens the same upload page on the phone (after Telegram login). |
| Writing upload | Big photos fail (03 §7.0); types not checked (§7.10). | Shrink in the browser; check on the server. |
| End of the last section | Jumps straight to the profile. | A short "All done — your result comes to Telegram once Writing and Speaking are marked." screen, then the profile (the centre already has one). |

### Profile `/profile`
| Problem | Fix |
|---|---|
| The empty "My tests" card uses the **results** sentence ("After you sit a mock, your scores appear here…", `MyTests.tsx:56`). | Its own line: "Book a test and it shows here with its next step." |
| "When" is the booking date (`mine.ts:81`), not the seat time. | Seat time for centre bookings. |
| A confirmed **centre** booking's button says "Start the test" (`MyTests.tsx:34`) and goes to the test page. | "Your seat: <time>" with no Start. |
| No auto-refresh (A1). | |
| The results row shows "34 / 75 · Below B1" (A4). | |

### Result `/results/[id]`
| Problem | Fix |
|---|---|
| The average leaves Writing out without saying so (rehearsal 38: L 29, R 16, S 57 → 34). | Decided: a line under the average, both languages: "Writing is shown as a raw mark and isn't in the average yet." |
| "Below B1" in English (A4). | |
| "Being marked" never updates (A1). | |
| "Yana test band qilish" (A6). | "Yana testga yozilish". |
| The single-section case ("Level (this section only)") wasn't in any screenshot. | Prove it in the sweep. |

### Free sample `/sample`, `/sample/[id]`
| Problem | Fix |
|---|---|
| Two Start screens in a row: the sample's own card, then the runner's cover. | One: the runner's cover. |
| The "Sample is over" card is on screen under the exam while it's being sat (rehearsal 04). | Show it after the score only. |
| The list and the score header show the paper's own title, "Free sample — Reading" — English, and the section twice. | The section chip + "Free sample" / "Bepul namuna". |
| The score's explanation is English on the Uzbek page ("0–9 correct corresponds to Below B1… Rasch method…", rehearsal 06) — `LR_SCORE_CAVEAT` from `spec.ts`. | The dictionary's `resultPage.approximate`, which already exists in both languages. |
| Phone: bottom bar cut off (above). | |

### Status pages
- `/forbidden` is English only (`forbidden/page.tsx`), while 404 and error are translated.

### The centre PC `/centre` (code only — never sat in the rehearsal)
| Problem | Fix |
|---|---|
| Two languages in one flow: the exam screens now follow the student's language, but the tickets, finished and error screens are hard-coded English ("No paid test yet", "Your paid tests. Which one now?", "You're finished", "Next student", "Nearly there", "Something went wrong", "Log in again", "No test available", "Log out", `TicketsScreen.tsx:58-73`, `CentreScreens.tsx:17-115`, `CentreFlow.tsx:281-436`). Ticket times are English too ("45 min + 10 to transfer"). | O3. |
| Ticket titles are the admin's paper titles. | `testLabel`. |
| Tickets from any day; extra tries ignored; the wrong paper for a single section; a reload jumps sections. | 01 §C8–C9, 03 §7.1–7.3. |
| A cash payment appears only after pressing Refresh. | Auto-refresh the tickets every 15 s (A1). |

---

## C. Owner decisions (recommendation first)

- **O1 — Writing's score out of 75.** The product says every section is 0–75 and the level is the average of four, but the official Writing conversion was never added. **Recommend:** get the official UZBMB criteria file (gov.uz/oz/uzbmb/sections/view/49531, *yozish boʻlimi uchun baholash mezonlari yangi format*) so it goes into `spec.ts`. Until then, every example and promise on the site says Writing is shown as a raw mark. Selling the full mock before this is settled means selling a result that can't give a four-section level.
- **O2 — A QR on the Writing upload screen** so a student on a computer can switch to the phone in one scan. **Recommend:** yes.
- **O3 — The centre PC's language.** The plan said English labels at the centre; the exam screens now follow the student's language. **Recommend:** the whole centre PC follows the student's language after login (from their Telegram account); the QR screen before login shows both.
