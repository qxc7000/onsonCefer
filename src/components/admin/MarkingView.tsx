"use client";
// Teacher screen: queue on the left, the work in the middle, marks on the right.
// Teachers never see names: everything here is by candidate number.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Inbox, Minus, Plus, ZoomIn, ZoomOut } from "lucide-react";
import { UserMenu } from "./AdminShell";
import { Badge, Button, Card, Empty, Toast, cn, useToast } from "./ui";
import type { AttemptTag, Conversion, MarkPart, MarkingItem, QueueItem, RecentItem } from "./types";

/**
 * Where it was sat, and whether it came in late.
 *
 * Late is amber because it is a decision waiting to be made, not a fact
 * to glance past: the centre says what a late script is worth, and the
 * teacher should know they are looking at one before they start.
 */
function Tags({ tags }: { tags: AttemptTag[] }) {
  const look: Record<AttemptTag, string> = {
    centre: "bg-zinc-100 text-zinc-600",
    online: "bg-blue-50 text-blue-700",
    late: "bg-amber-100 text-amber-800",
  };
  const label: Record<AttemptTag, string> = { centre: "Centre", online: "Online", late: "Late" };
  return (
    <>
      {tags.map((t) => (
        <span key={t} className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", look[t])}>
          {label[t]}
        </span>
      ))}
    </>
  );
}

const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function MarkingView({
  section,
  teacherName,
  queue,
  recent,
  current,
  parts,
  conversion,
  note,
  onSubmit,
  logoutAction,
}: {
  section: "W" | "S";
  teacherName: string;
  queue: QueueItem[];
  recent: RecentItem[];
  current: MarkingItem | null;
  /** From spec.ts. Writing: 1.1, 1.2, 2 (max may be null). Speaking: 1.1 /5, 1.2 /5, 2 /5, 3 /6. */
  parts: MarkPart[];
  conversion: Conversion;
  /** One line under the marks panel, e.g. "Writing conversion to 75 isn't set yet." */
  note?: string;
  onSubmit: (id: string, marks: Record<string, number>) => Promise<void>;
  logoutAction: () => void | Promise<void>;
}) {
  const W = section === "W";
  return (
    <div className="flex min-h-screen bg-zinc-50/60 font-sans text-zinc-900 antialiased max-md:flex-col">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col bg-zinc-50 px-3 pb-3 pt-4 max-md:static max-md:h-auto max-md:w-full max-md:border-b max-md:border-zinc-200">
        <div className="mb-5 flex items-center gap-2.5 px-2">
          <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">CM</span>
          <div className="leading-tight">
            <div className="text-sm font-semibold">CeferMock</div>
            <div className="text-xs text-zinc-500">{W ? "Writing marking" : "Speaking marking"}</div>
          </div>
        </div>

        <div className="mb-1 flex items-center px-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          To mark<span className="ml-auto tabular-nums">{queue.length}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          {queue.length ? (
            queue.map((q) => {
              const on = current?.id === q.id;
              return (
                <Link
                  key={q.id}
                  href={`?item=${q.id}`}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40",
                    on ? "bg-white shadow-[0_1px_2px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.08]" : "hover:bg-zinc-200/50",
                  )}
                >
                  <span className="text-sm font-semibold tabular-nums text-zinc-950">#{q.number}</span>
                  <Tags tags={q.tags} />
                  <span className="ml-auto text-xs text-zinc-500">
                    {fmtDate(q.date)} · {q.count} {W ? (q.count === 1 ? "page" : "pages") : "rec."}
                  </span>
                </Link>
              );
            })
          ) : (
            <p className="px-2.5 py-2 text-[13px] text-zinc-500">All caught up.</p>
          )}
        </div>

        {recent.length ? (
          <>
            <div className="mb-1 mt-5 px-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">Marked recently</div>
            {recent.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 px-2.5 py-1.5">
                <CheckCircle2 className="size-3.5 text-blue-500" />
                <span className="text-sm tabular-nums text-zinc-500">#{r.number}</span>
                <span className="ml-auto text-sm font-medium tabular-nums text-zinc-700">{r.score}</span>
              </div>
            ))}
          </>
        ) : null}

        <div className="flex-1" />
        <UserMenu name={teacherName} role={W ? "Writing teacher" : "Speaking teacher"} logoutAction={logoutAction} />
      </aside>

      <main className="min-w-0 flex-1 p-2 pl-0 max-md:p-0">
        <div className="min-h-full rounded-xl bg-white px-8 py-7 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.06] max-md:rounded-none max-md:px-4 max-md:py-5 max-md:ring-0">
          <div className="mb-6 flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">Candidate {current ? `#${current.number}` : ""}</h1>
            {current ? <Badge tone="muted">{fmtDate(current.date)}</Badge> : null}
            {current ? <Tags tags={current.tags} /> : null}
          </div>
          {current ? (
            <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6 max-xl:grid-cols-1">
              <div>{W ? <PageViewer item={current} /> : <Recordings item={current} />}</div>
              <MarksPanel key={current.id} section={section} item={current} parts={parts} conversion={conversion} note={note} onSubmit={onSubmit} />
            </div>
          ) : (
            <Card><Empty icon={<Inbox />} title="Nothing to mark">New work appears here as soon as it arrives.</Empty></Card>
          )}
        </div>
      </main>
    </div>
  );
}

function PageViewer({ item }: { item: MarkingItem }) {
  const pages = item.pages ?? [];
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const page = pages[Math.min(i, pages.length - 1)];
  if (!page) return <Card><Empty icon={<Inbox />} title="No pages" /></Card>;
  return (
    <>
      <div className="relative overflow-hidden rounded-xl bg-zinc-100 ring-1 ring-inset ring-zinc-950/[0.06]">
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg bg-white/90 p-0.5 shadow-sm ring-1 ring-zinc-950/10 backdrop-blur">
          <span className="px-2 text-xs tabular-nums text-zinc-500">Page {i + 1} of {pages.length}</span>
          <Button variant="ghost" size="icon-sm" aria-label={zoom ? "Fit page" : "Zoom in"} onClick={() => setZoom((z) => !z)}>
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </Button>
        </div>
        <div className={cn("p-6", zoom ? "max-h-[78vh] overflow-auto" : "grid place-items-center")}>
          <img
            src={page.url}
            alt={`Page ${i + 1}`}
            onClick={() => setZoom((z) => !z)}
            className={cn("rounded-sm bg-white shadow-[0_8px_24px_rgb(15_23_42/0.14)]", zoom ? "max-w-none cursor-zoom-out" : "max-h-[68vh] max-w-full cursor-zoom-in")}
          />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {pages.map((p, n) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setI(n); setZoom(false); }}
            aria-label={`Page ${n + 1}`}
            className={cn(
              "relative aspect-[3/4] w-16 overflow-hidden rounded-lg bg-white outline-none transition-shadow",
              n === i ? "ring-2 ring-blue-600" : "ring-1 ring-zinc-950/10 hover:ring-zinc-950/25",
            )}
          >
            <img src={p.url} alt="" className="size-full object-cover" />
            <span className="absolute bottom-1 left-1 rounded bg-zinc-950/70 px-1 text-[10px] font-medium text-white">{n + 1}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-zinc-500">The handwritten name isn&apos;t hidden in the photo. Mark by candidate number.</p>
    </>
  );
}

function Recordings({ item }: { item: MarkingItem }) {
  const groups = useMemo(() => {
    const g = new Map<string, NonNullable<MarkingItem["recordings"]>>();
    for (const r of item.recordings ?? []) g.set(r.stage, [...(g.get(r.stage) ?? []), r]);
    return [...g.entries()];
  }, [item]);
  return (
    <div className="space-y-5">
      {groups.map(([stage, recs]) => (
        <section key={stage}>
          <h2 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">Part {stage}</h2>
          <Card className="divide-y divide-zinc-950/[0.06]">
            {recs.map((r) => (
              <div key={r.part} className="px-4 py-3.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold tabular-nums text-zinc-400">Q{r.part}</span>
                  <span className="text-sm font-medium text-zinc-900">{r.question}</span>
                </div>
                <audio controls preload="metadata" src={r.url} className="mt-2.5 h-9 w-full" />
              </div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

function MarksPanel({
  section,
  item,
  parts,
  conversion,
  note,
  onSubmit,
}: {
  section: "W" | "S";
  item: MarkingItem;
  parts: MarkPart[];
  conversion: Conversion;
  note?: string;
  onSubmit: (id: string, marks: Record<string, number>) => Promise<void>;
}) {
  const router = useRouter();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { msg, say } = useToast();
  const num = (k: string) => (vals[k] === undefined || vals[k] === "" || Number.isNaN(Number(vals[k])) ? undefined : Number(vals[k]));
  const total = parts.reduce((a, p) => a + (num(p.key) ?? 0), 0);
  const maxTotal = parts.every((p) => p.max != null) ? parts.reduce((a, p) => a + (p.max ?? 0), 0) : null;
  const complete = parts.every((p) => num(p.key) !== undefined);
  const score = conversion?.find(([raw]) => raw === total)?.[1];
  const clamp = (v: number, max: number | null) => Math.max(0, max != null ? Math.min(max, v) : v);
  const step = (k: string, d: number, max: number | null) =>
    setVals((s) => ({ ...s, [k]: String(clamp((num(k) ?? (d > 0 ? -0.5 : 0)) + d, max)) }));
  const type = (k: string, raw: string, max: number | null) => {
    if (raw !== "" && !/^\d*(\.5?)?$/.test(raw)) return; // whole or half marks only
    setVals((s) => ({ ...s, [k]: raw !== "" && raw !== "." && Number(raw) > (max ?? Infinity) ? String(max) : raw }));
  };

  return (
    <Card className="sticky top-6 overflow-hidden max-xl:static">
      <div className="border-b border-zinc-950/[0.06] px-5 py-3.5 text-sm font-semibold text-zinc-950">Marks</div>
      <div className="divide-y divide-zinc-950/[0.06] px-5">
        {parts.map((p) => {
          const v = vals[p.key];
          return (
            <div key={p.key} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-zinc-900">{section === "W" ? "Task" : "Part"} {p.key}</div>
                {/* Not truncated: the hint is the only thing telling a teacher
                    what they are marking, and it was being cut to four
                    characters. */}
                {p.label ? <div className="text-xs leading-snug text-zinc-500">{p.label}</div> : null}
              </div>
              <div className="flex items-center rounded-lg bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-inset ring-zinc-950/10 focus-within:ring-2 focus-within:ring-blue-600">
                <button type="button" aria-label={`Lower ${p.key}`} onClick={() => step(p.key, -0.5, p.max)} className="grid size-8 place-items-center text-zinc-400 hover:text-zinc-900">
                  <Minus className="size-3.5" />
                </button>
                <input
                  inputMode="decimal"
                  aria-label={`Mark for ${p.key}`}
                  value={v ?? ""}
                  onChange={(e) => type(p.key, e.target.value, p.max)}
                  placeholder="–"
                  className="h-8 w-10 bg-transparent text-center text-sm font-semibold tabular-nums text-zinc-950 outline-none placeholder:text-zinc-300"
                />
                <button type="button" aria-label={`Raise ${p.key}`} onClick={() => step(p.key, 0.5, p.max)} className="grid size-8 place-items-center text-zinc-400 hover:text-zinc-900">
                  <Plus className="size-3.5" />
                </button>
              </div>
              <span className="w-10 text-right text-xs tabular-nums text-zinc-400" title={p.max != null ? undefined : "Maximum not set yet"}>{p.max != null ? `/ ${p.max}` : "/ —"}</span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-zinc-950/[0.06] bg-zinc-50/60 px-5 py-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-zinc-500">Total</span>
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-zinc-950">
            {total}
            {maxTotal != null ? <span className="text-base font-normal text-zinc-400"> / {maxTotal}</span> : null}
          </span>
        </div>
        <div className="mt-0.5 text-right text-xs text-zinc-500">
          {conversion ? (score != null ? <>Score <span className="font-semibold text-zinc-900">{score}</span> / 75</> : complete ? "Not in the conversion table" : " ") : "Conversion to 75 not set"}
        </div>
        <Button
          variant="primary"
          size="lg"
          className="mt-4 w-full"
          disabled={!complete || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSubmit(item.id, Object.fromEntries(parts.map((p) => [p.key, num(p.key) ?? 0])));
              router.replace("?", { scroll: false }); // next item in the queue
              router.refresh();
            } catch (e) {
              say(e instanceof Error ? e.message : "Couldn't submit", "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          Submit marks
        </Button>
        <p className="mt-2.5 text-xs text-zinc-500">{note ? `${note} ` : ""}Marks are final once submitted.</p>
      </div>
      <Toast message={msg} />
    </Card>
  );
}
