# Admin panel UI: drop-in code

These files are the finished admin panel UI. **Use the markup and classes
exactly as they are.** Your job is only to wire the data and the actions.

## Files

```
src/components/admin/ui.tsx            Button, Badge, Card, Input, Select, Field, Segmented, PageHeader, Toast
src/components/admin/types.ts          the data shapes the views expect
src/components/admin/AdminShell.tsx    super admin sidebar: Sittings · Papers · Teachers
src/components/admin/SittingsView.tsx  Sittings: filters, table, details panel, Writing photo upload
src/components/admin/TeachersView.tsx  Teachers: one Writing slot and one Speaking slot
src/components/admin/MarkingView.tsx   teacher screen: queue, pages or recordings, marks
src/app/admin/(panel)/layout.tsx       wraps the super admin pages in AdminShell
src/app/admin/(panel)/sittings/page.tsx
src/app/admin/(panel)/teachers/page.tsx
src/app/admin/mark/[section]/page.tsx  /admin/mark/writing and /admin/mark/speaking
src/app/admin/_actions.ts              server action signatures; the bodies are yours to fill
```

## Rules

1. **Do not change any markup, class names, wording or layout** in
   `src/components/admin/*`. If something truly can't work, change the
   smallest thing possible and list it in your report.
2. Fill only the `TODO(agent)` lines and the bodies in `_actions.ts`. Keep
   every function signature.
3. **Delete** any sidebar, admin layout, stat tiles or Sittings, Teachers or
   marking screens you built before that these files replace.
4. Install `lucide-react` if it isn't already installed. Use the **Geist** font for the whole app (`next/font/google` → `Geist`, set as `--font-sans`), so `font-sans` resolves to it.
5. Use no hardcoded exam numbers. `parts` and `conversion` come from
   `spec.ts`.
6. **Teacher pages never receive** the student's name, username or Telegram
   id.
7. Every action checks the session and role on the server, and writes an
   AuditLog row where `docs/centre-build.md` says so.

## Routing

- **`/admin` redirects by role:**
  - super admin → `/admin/sittings`
  - Writing teacher → `/admin/mark/writing`
  - Speaking teacher → `/admin/mark/speaking`
- **Move the existing Library** (the papers list) to
  `src/app/admin/(panel)/papers/page.tsx`. That puts it inside the sidebar.
  Remove its own logo and top bar, because the sidebar has them. Use
  `PageHeader` for its title, with the New paper button and the Import from
  PDF button as its children.
- **These stay full screen, outside `(panel)`, with no sidebar:**
  - the paper editor `/admin/papers/[id]`
  - Import from PDF `/admin/papers/import/...`
  - the login page

## Data notes

- **`SittingRow.sections[k].score75`:** the score out of 75 when a
  conversion exists, else `null`. In that case fill `raw` and `rawMax`, and
  the UI shows "23 raw".
- **`result.message`:** the exact Telegram text that was sent.
- **Speaking `recordings`:** 8 items, each with
  `stage: "1.1" | "1.2" | "2" | "3"`, so the screen can group them.
- **`conversion`:** `[raw, score75]` pairs. Speaking uses the UZBMB table.
  Writing is `null` until the official criteria exist.

## Check in a browser before you report back

Check at 1400px and at 700px wide:

1. Sittings
2. Clicking a row
3. Uploading 2 photos and dragging to reorder them
4. Send to writing teacher
5. Teachers: add, change, reset password
6. The Writing marking screen
7. The Speaking marking screen
8. Submit marks, after which the next item in the queue opens

It must look like the screenshots of the prototype. Send screenshots in your
report.
