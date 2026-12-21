// The four "How it works" scenes. Plain markup; the movement is CSS in
// site-motion.css (classes starting with sa-). Each scene is a small,
// simplified copy of the real thing: the booking chat, the QR login screen,
// an exam question, and the result message.
import { Check, Send } from "lucide-react";

const stage = "relative h-[184px] overflow-hidden rounded-lg bg-zinc-50 ring-1 ring-inset ring-zinc-950/[0.05]";

/* 1 · Book in the bot, with buttons */

/**
 * The booking conversation as it really is: a question and a column of
 * buttons. It used to draw a student typing "Full mock on Saturday,
 * please" into a free-text chat, which has never been how the bot works —
 * every step of a booking is a button, so nobody has to spell anything.
 *
 * The prices are passed in from the Setting table. A price drawn into a
 * picture is a price that goes stale the day the owner changes it.
 */
export function ChatScene({ ask, options }: { ask: string; options: { label: string; picked?: boolean }[] }) {
  return (
    <div className={stage} aria-hidden>
      <div className="flex items-center gap-2 border-b border-zinc-950/[0.06] bg-white px-3 py-2">
        <span className="grid size-5 place-items-center rounded-full bg-blue-600 text-white">
          <Send className="size-2.5" />
        </span>
        <span className="text-[11px] font-semibold text-zinc-900">CeferMock</span>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div className="sa sa-chat-in max-w-[88%] rounded-2xl rounded-bl-md bg-white px-3 py-2 text-[11.5px] leading-snug text-zinc-800 ring-1 ring-zinc-950/[0.07]">
          📝 {ask}
        </div>
        <div className="space-y-1.5">
          {options.map((o) => (
            <div
              key={o.label}
              className={
                "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium " +
                (o.picked
                  ? "sa sa-pickrow bg-blue-600 text-white shadow-[0_1px_2px_rgb(15_23_42/0.15)]"
                  : "bg-white text-zinc-700 ring-1 ring-zinc-950/[0.07]")
              }
            >
              <span className="truncate">{o.label}</span>
              {o.picked ? <Check className="size-3 shrink-0" strokeWidth={3} /> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 2 · Pay, and send the screenshot */

/**
 * The payment step. It used to draw the QR login screen — the right
 * picture for a step that no longer exists here: logging in happens
 * before any of this, and step 2 is paying.
 *
 * The card number is drawn as dots rather than read from Settings. The
 * real one belongs on the payment screen of a booking, not on a poster.
 */
export function PayScene({ copy, waiting }: { copy: string; waiting: string }) {
  return (
    <div className={stage} aria-hidden>
      <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4">
        <div className="w-full rounded-lg bg-zinc-950 px-3 py-2.5 text-white shadow-[0_6px_16px_-8px_rgb(15_23_42/0.6)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[12px] tracking-[0.14em]">•••• •••• •••• 4242</span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9.5px] font-medium">{copy}</span>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 rounded-lg bg-white px-2.5 py-2 ring-1 ring-zinc-950/[0.07]">
          {/* the screenshot they send back */}
          <span className="sa sa-shot grid h-9 w-7 shrink-0 place-items-center overflow-hidden rounded bg-zinc-100 ring-1 ring-inset ring-zinc-950/[0.08]">
            <span className="h-1 w-4 rounded-full bg-zinc-300" />
          </span>
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block h-1.5 w-[70%] rounded-full bg-zinc-200" />
            <span className="block h-1.5 w-[45%] rounded-full bg-zinc-200" />
          </span>
          <Check className="size-3.5 shrink-0 text-blue-600" />
        </div>

        <span className="sa sa-ok inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
          ⏳ {waiting}
        </span>
      </div>
    </div>
  );
}

/* 3 · Sit the exam */
export function ExamScene() {
  return (
    <div className={stage} aria-hidden>
      <div className="flex items-center justify-between border-b border-zinc-950/[0.06] bg-white px-3 py-2">
        <span className="text-[11px] font-semibold text-zinc-900">Reading · Part 2</span>
        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-900">
          59<span className="sa sa-blink">:</span>12
        </span>
      </div>
      <div className="h-0.5 bg-zinc-100">
        <div className="sa sa-progress h-full bg-blue-600" />
      </div>
      <div className="relative px-3 pt-3">
        <div className="h-1.5 w-[85%] rounded-full bg-zinc-300/70" />
        <div className="mt-1.5 h-1.5 w-[60%] rounded-full bg-zinc-300/70" />
        <div className="mt-3 space-y-1.5">
          {["A", "B", "C"].map((l) => (
            <div
              key={l}
              className={
                "flex items-center gap-2 rounded-md bg-white px-2 py-1.5 " +
                (l === "B" ? "sa sa-pickrow" : "shadow-[0_0_0_1px_rgb(9_9_11/0.08)]")
              }
            >
              <span className="relative grid size-3 place-items-center rounded-full ring-1 ring-zinc-950/20">
                {l === "B" ? <span className="sa sa-pick size-1.5 rounded-full bg-blue-600" /> : null}
              </span>
              <span className="text-[10px] font-semibold text-zinc-500">{l}</span>
              <span className={"h-1.5 rounded-full bg-zinc-200 " + (l === "A" ? "w-[55%]" : l === "B" ? "w-[68%]" : "w-[46%]")} />
            </div>
          ))}
        </div>
        {/* pointer, lands on option B */}
        <svg viewBox="0 0 16 16" className="sa sa-cursor absolute left-[46%] top-[86px] size-4 drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]">
          <path d="M2 1.5 13 8.2l-5 .9-2.4 4.6z" fill="#09090b" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

/* 4 · Get your result */
export function ResultScene() {
  const rows: Array<[string, number]> = [
    ["Listening", 58],
    ["Reading", 60],
    ["Writing", 52],
    ["Speaking", 54],
  ];
  return (
    <div className={stage} aria-hidden>
      <div className="sa sa-msg absolute inset-x-3 top-3 rounded-xl rounded-bl-sm bg-white px-3 py-2.5 shadow-[0_1px_2px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.07]">
        <div className="flex items-center gap-1.5">
          <span className="grid size-4 place-items-center rounded-full bg-blue-600 text-white">
            <Send className="size-2" />
          </span>
          <span className="text-[10.5px] font-semibold text-zinc-900">Your mock result</span>
        </div>
        <div className="mt-2 space-y-1">
          {rows.map(([k, v], i) => (
            <div key={k} className="flex items-center gap-2 text-[10.5px]">
              <span className="w-[52px] text-zinc-500">{k}</span>
              <span className="h-1 flex-1 rounded-full bg-zinc-100">
                <span
                  className="sa sa-bar block h-full rounded-full bg-blue-600"
                  style={{ width: `${(v / 75) * 100}%`, ["--bd" as string]: `${i * 120}ms` }}
                />
              </span>
              <span className="w-4 text-right font-medium tabular-nums text-zinc-900">{v}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-zinc-950/[0.06] pt-1.5">
          <span className="text-[10.5px] text-zinc-500">Level</span>
          <span className="sa sa-level text-[15px] font-semibold tracking-[-0.02em] text-zinc-950">B2</span>
        </div>
      </div>
    </div>
  );
}
