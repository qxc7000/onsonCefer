"use client";
// Teacher screen: queue on the left, the work in the middle, marks on the right.
// Teachers never see names: everything here is by candidate number.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Badge, Button, Card, Input, Toast, cn } from "./ui";
import type { Conversion, MarkPart, MarkingItem, QueueItem, RecentItem } from "./types";

const fmtDate = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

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
  const title = section === "W" ? "Writing marking" : "Speaking marking";
  return (
    <div className="grid min-h-screen grid-cols-[240px_minmax(0,1fr)] bg-white text-zinc-900 antialiased max-md:grid-cols-1">
      <aside className="flex flex-col border-r border-zinc-200 bg-zinc-50 p-3 max-md:border-r-0 max-md:border-b">
        <div className="mb-3 flex items-center gap-2 px-1.5 pt-1 font-semibold">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-md bg-zinc-900 text-[11px] font-bold text-white">oC</span>
          onsonCefer
        </div>
        <div className="px-2.5 pb-1 pt-2.5 text-xs font-medium text-zinc-500">To mark · {queue.length}</div>
        {queue.length ? (
          queue.map((q) => (
            <Link
              key={q.id}
              href={`?item=${q.id}`}
              scroll={false}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md border p-2.5 text-left",
                current?.id === q.id ? "border-zinc-200 bg-white shadow-sm" : "border-transparent hover:bg-zinc-100",
              )}
            >
              <span className="font-semibold tabular-nums">#{q.number}</span>
              <span className="text-xs text-zinc-500">
                {fmtDate(q.date)} · {q.count} {section === "W" ? (q.count === 1 ? "page" : "pages") : "recordings"}
              </span>
            </Link>
          ))
        ) : (
          <p className="px-2.5 text-xs text-zinc-500">All done.</p>
        )}
        {recent.length ? (
          <>
            <div className="mt-3 px-2.5 pb-1 pt-2.5 text-xs font-medium text-zinc-500">Marked recently</div>
            {recent.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 p-2.5">
                <span className="tabular-nums text-zinc-500">#{r.number}</span>
                <span className="flex-1" />
                <Badge tone="done">{r.score}</Badge>
              </div>
            ))}
          </>
        ) : null}
        <div className="flex-1" />
        <div className="mt-4 flex items-center gap-2 border-t border-zinc-200 px-1.5 pt-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium">{teacherName}</div>
            <div className="text-xs text-zinc-500">{section === "W" ? "Writing teacher" : "Speaking teacher"}</div>
          </div>
          <form action={logoutAction}>
            <button type="submit" title="Log out" aria-label="Log out" className="grid h-8 w-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 p-6 max-md:p-4">
        <div className="mb-4 flex items-center gap-3">
          <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
          {current ? <Badge>Candidate #{current.number}</Badge> : null}
        </div>
        {current ? (
          <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-5 max-lg:grid-cols-1">
            <div>{section === "W" ? <PageViewer item={current} /> : <Recordings item={current} />}</div>
            <MarksPanel key={current.id} section={section} item={current} parts={parts} conversion={conversion} note={note} onSubmit={onSubmit} />
          </div>
        ) : (
          <Card className="p-10 text-center">
            <h2 className="mb-1.5 text-lg font-semibold">Nothing to mark</h2>
            <p className="text-zinc-500">New work appears here as soon as it arrives.</p>
          </Card>
        )}
      </main>
    </div>
  );
}

function PageViewer({ item }: { item: MarkingItem }) {
  const pages = item.pages ?? [];
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const page = pages[Math.min(i, pages.length - 1)];
  if (!page) return <Card className="p-6 text-zinc-500">No pages.</Card>;
  return (
    <>
      <div className={cn("rounded-lg bg-zinc-100 p-4", zoom ? "max-h-[78vh] overflow-auto" : "grid place-items-center")}>
        <img
          src={page.url}
          alt={`Page ${i + 1}`}
          onClick={() => setZoom((z) => !z)}
          className={cn("bg-white shadow-[0_4px_16px_rgb(0_0_0/0.15)]", zoom ? "max-w-none cursor-zoom-out" : "max-h-[70vh] max-w-full cursor-zoom-in")}
        />
      </div>
      <div className="my-2.5 flex flex-wrap gap-2">
        {pages.map((p, n) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setI(n); setZoom(false); }}
            aria-label={`Page ${n + 1}`}
            className={cn("relative h-24 w-[72px] overflow-hidden rounded-md border border-zinc-200 bg-white", n === i && "outline-2 outline-blue-600")}
          >
            <img src={p.url} alt="" className="h-full w-full object-cover" />
            <span className="absolute bottom-[3px] left-[3px] rounded-[3px] bg-black/60 px-1 text-[10px] text-white">{n + 1}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-zinc-500">Click the page to zoom. The handwritten name is not hidden in the photo; mark by candidate number.</p>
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
    <>
      {groups.map(([stage, recs]) => (
        <div key={stage}>
          <div className="my-1.5 text-xs text-zinc-500">Part {stage}</div>
          {recs.map((r) => (
            <Card key={r.part} className="mb-2.5 px-4 py-3.5">
              <h4 className="text-[13px] font-semibold">Question {r.part}</h4>
              <div className="text-xs text-zinc-500">{r.question}</div>
              <audio controls preload="metadata" src={r.url} className="mt-2 h-9 w-full" />
            </Card>
          ))}
        </div>
      ))}
    </>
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
  const [toast, setToast] = useState<string | null>(null);
  const total = parts.reduce((a, p) => a + (Number(vals[p.key]) || 0), 0);
  const maxTotal = parts.every((p) => p.max != null) ? parts.reduce((a, p) => a + (p.max ?? 0), 0) : null;
  const complete = parts.every((p) => vals[p.key] !== undefined && vals[p.key] !== "");
  const score = conversion?.find(([raw]) => raw === total)?.[1];

  return (
    <Card className="sticky top-4 p-4 max-lg:static">
      <h3 className="mb-2 text-[15px] font-semibold">Marks</h3>
      {parts.map((p, n) => (
        <div key={p.key} className={cn("flex items-center gap-2.5 py-2.5", n > 0 && "border-t border-zinc-200")}>
          <div className="flex-1">
            <div className="font-medium">{section === "W" ? "Task" : "Part"} {p.key}</div>
            {p.label ? <div className="text-xs text-zinc-500">{p.label}</div> : null}
          </div>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            max={p.max ?? undefined}
            step={0.5}
            aria-label={`Mark for ${p.key}`}
            value={vals[p.key] ?? ""}
            onChange={(e) => {
              let v = e.target.value;
              if (v !== "" && p.max != null && Number(v) > p.max) v = String(p.max);
              if (v !== "" && Number(v) < 0) v = "0";
              setVals((s) => ({ ...s, [p.key]: v }));
            }}
            className="w-[72px] text-right"
          />
          <span className="w-12 text-xs text-zinc-500">{p.max != null ? `/ ${p.max}` : "max not set"}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-zinc-200 py-3 font-semibold">
        <span>Total</span>
        <span>
          {total}{maxTotal != null ? ` / ${maxTotal}` : ""}{" "}
          <span className="font-normal text-zinc-500">
            {conversion ? (score != null ? `= ${score} / 75` : complete ? "· not in the table" : "") : "· conversion not set"}
          </span>
        </span>
      </div>
      <Button
        variant="primary"
        className="w-full"
        disabled={!complete || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onSubmit(item.id, Object.fromEntries(parts.map((p) => [p.key, Number(vals[p.key])])));
            router.replace("?", { scroll: false }); // next item in the queue
            router.refresh();
          } catch (e) {
            setToast(e instanceof Error ? e.message : "Couldn't submit");
            setTimeout(() => setToast(null), 2600);
          } finally {
            setBusy(false);
          }
        }}
      >
        Submit marks
      </Button>
      <p className="mt-2 text-xs text-zinc-500">{note ? `${note} ` : ""}You can&apos;t change marks after submitting.</p>
      <Toast message={toast} />
    </Card>
  );
}
