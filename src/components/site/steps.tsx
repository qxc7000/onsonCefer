// The four "How it works" scenes. Plain markup; the movement is CSS in
// site-motion.css (classes starting with sa-). Each scene is a small,
// simplified copy of the real thing: the booking chat, the QR login screen,
// an exam question, and the result message.
import { Check, Send } from "lucide-react";

const stage = "relative h-[184px] overflow-hidden rounded-lg bg-zinc-50 ring-1 ring-inset ring-zinc-950/[0.05]";

/* 1 · Book on Telegram */
export function ChatScene() {
  return (
    <div className={stage} aria-hidden>
      <div className="flex items-center gap-2 border-b border-zinc-950/[0.06] bg-white px-3 py-2">
        <span className="grid size-5 place-items-center rounded-full bg-blue-600 text-white">
          <Send className="size-2.5" />
        </span>
        <span className="text-[11px] font-semibold text-zinc-900">onsonCefer</span>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div className="sa sa-chat-out ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 px-3 py-2 text-[11.5px] leading-snug text-white shadow-[0_1px_2px_rgb(15_23_42/0.15)]">
          Hi! Aziz Karimov. Full mock on Saturday, please.
        </div>
        <div className="relative h-[44px]">
          <div className="sa sa-chat-typing absolute left-0 top-0 inline-flex items-center gap-1 rounded-2xl rounded-bl-md bg-white px-3 py-3 ring-1 ring-zinc-950/[0.07]">
            <span className="sa sa-dot size-1.5 rounded-full bg-zinc-400" />
            <span className="sa sa-dot size-1.5 rounded-full bg-zinc-400" />
            <span className="sa sa-dot size-1.5 rounded-full bg-zinc-400" />
          </div>
          <div className="sa sa-chat-in absolute left-0 top-0 inline-flex max-w-[88%] items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-3 py-2 text-[11.5px] leading-snug text-zinc-800 ring-1 ring-zinc-950/[0.07]">
            Booked: Saturday, 10:00
            <Check className="size-3.5 text-blue-600" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* 2 · Log in with a QR code */
function qrCells() {
  // A fixed pattern with the three corner squares, so every render is identical.
  const n = 21;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const cells: Array<[number, number]> = [];
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() < 0.48) cells.push([x, y]);
  return cells;
}
const QR = qrCells();

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width={7} height={7} fill="#09090b" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#09090b" />
    </>
  );
}

export function QrScene() {
  return (
    <div className={stage} aria-hidden>
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <div className="relative rounded-lg bg-white p-2.5 shadow-[0_1px_2px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.08]">
          <svg viewBox="0 0 21 21" className="sa sa-qr size-[88px]" shapeRendering="crispEdges">
            {QR.map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#09090b" />
            ))}
            <Finder x={0} y={0} />
            <Finder x={14} y={0} />
            <Finder x={0} y={14} />
          </svg>
          <span className="sa sa-scan absolute inset-x-1 top-2 h-0.5 rounded-full bg-blue-600 shadow-[0_0_10px_2px_rgb(37_99_235/0.45)]" />
          <span className="sa sa-ok absolute inset-0 grid place-items-center">
            <span className="grid size-11 place-items-center rounded-full bg-blue-600 text-white shadow-[0_6px_16px_-4px_rgb(37_99_235/0.6)]">
              <Check className="size-6" strokeWidth={2.5} />
            </span>
          </span>
        </div>
        <div className="relative h-6 w-[170px] text-center text-[11.5px] font-medium">
          <span className="sa sa-wait absolute inset-0 inline-flex items-center justify-center gap-1.5 text-zinc-500">
            <span className="size-1.5 rounded-full bg-blue-600" />
            Waiting for Telegram
          </span>
          <span className="sa sa-ok absolute inset-0 inline-flex items-center justify-center text-zinc-900">
            Logged in as Aziz
          </span>
        </div>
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
