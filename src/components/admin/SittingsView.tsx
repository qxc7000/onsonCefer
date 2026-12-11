"use client";
// Sittings: filters, table, and the details panel with Writing photo upload.
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Send, Trash2, Upload, RotateCcw } from "lucide-react";
import { Badge, Button, Card, Input, PageHeader, Select, Toast, cn } from "./ui";
import { SECTION_NAME, SECTION_ORDER, type Section, type SectionState, type SittingRow } from "./types";

type Status = "all" | "upload" | "marking" | "sent";

export type SittingsActions = {
  uploadPages: (sittingId: string, files: File[]) => Promise<void>;
  removePage: (sittingId: string, pageId: string) => Promise<void>;
  reorderPages: (sittingId: string, pageIds: string[]) => Promise<void>;
  sendWriting: (sittingId: string) => Promise<void>;
  reopenSection: (sittingId: string, section: Section) => Promise<void>;
  resendResult: (sittingId: string) => Promise<void>;
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fmtDate = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const mockName = (s: SittingRow) => {
  const ks = SECTION_ORDER.filter((k) => s.sections[k]);
  return ks.length === 4 ? "Full mock" : `${SECTION_NAME[ks[0]]} only`;
};
const scoreText = (x: SectionState) =>
  x.score75 != null ? String(x.score75) : x.raw != null ? `${x.raw}${x.rawMax ? `/${x.rawMax}` : ""} raw` : "—";

function SectionChip({ k, x }: { k: Section; x: SectionState }) {
  const n = SECTION_NAME[k];
  if (x.state === "done") return <Badge tone="done" title={n}>{k} {scoreText(x)}</Badge>;
  if (x.state === "awaiting_upload") return <Badge tone="action" title={`${n}: photos needed`}>{k} upload</Badge>;
  if (x.state === "marking") return <Badge title={`${n}: with teacher`}>{k} marking</Badge>;
  return <Badge title={`${n}: in progress`}>{k} …</Badge>;
}

function ResultBadge({ s }: { s: SittingRow }) {
  if (s.result.status === "sent") return <Badge tone="solid"><Send size={11} />Sent</Badge>;
  if (s.result.status === "failed") return <Badge tone="danger">Not sent</Badge>;
  return <Badge>Waiting</Badge>;
}

export function SittingsView({
  sittings,
  teacherNames,
  actions,
}: {
  sittings: SittingRow[];
  teacherNames: Partial<Record<Section, string>>;
  actions: SittingsActions;
}) {
  const [date, setDate] = useState<string>(todayISO());
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [selId, setSelId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sittings.filter((s) => {
      if (date && s.date !== date) return false;
      if (needle && !s.name.toLowerCase().includes(needle) && !String(s.number).includes(needle)) return false;
      const w = s.sections.W?.state;
      if (status === "upload") return w === "awaiting_upload";
      if (status === "marking") return s.result.status !== "sent" && w !== "awaiting_upload";
      if (status === "sent") return s.result.status === "sent";
      return true;
    });
  }, [sittings, date, q, status]);

  // Derived rather than synced with an effect: setState inside useEffect
  // triggers a cascading render, and the rule is the same either way —
  // default to the first row, keep whatever was clicked.
  const shownId = selId ?? list[0]?.id ?? null;
  const sel = sittings.find((s) => s.id === shownId) ?? null;

  return (
    <>
      <PageHeader title="Sittings" />
      <div className="mb-3 flex flex-wrap gap-2">
        <Input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[160px]" />
        <Button variant="ghost" size="sm" className="h-[34px]" onClick={() => setDate(date ? "" : todayISO())}>
          {date ? "All dates" : "Today"}
        </Button>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-2.5 top-[9px] text-zinc-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" className="w-60 pl-8" />
        </div>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-[210px]">
          <option value="all">All statuses</option>
          <option value="upload">Writing photos needed</option>
          <option value="marking">Being marked</option>
          <option value="sent">Result sent</option>
        </Select>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-4 max-lg:grid-cols-1">
        <Card className="overflow-hidden">
          {list.length ? (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                  <th className="px-3.5 py-2.5 font-medium">No.</th>
                  <th className="px-3.5 py-2.5 font-medium">Name</th>
                  <th className="px-3.5 py-2.5 font-medium max-md:hidden">Mock</th>
                  <th className="px-3.5 py-2.5 font-medium max-md:hidden">Date</th>
                  <th className="px-3.5 py-2.5 font-medium">Sections</th>
                  <th className="px-3.5 py-2.5 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr
                    key={s.id}
                    tabIndex={0}
                    onClick={() => setSelId(s.id)}
                    onKeyDown={(e) => e.key === "Enter" && setSelId(s.id)}
                    className={cn(
                      "cursor-pointer border-b border-zinc-200 last:border-b-0 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600",
                      s.id === shownId && "bg-zinc-50",
                    )}
                  >
                    <td className="px-3.5 py-3 tabular-nums text-zinc-500">#{s.number}</td>
                    <td className="px-3.5 py-3">
                      <div className="font-medium">{s.name}</div>
                      {s.username ? <div className="text-xs text-zinc-500">@{s.username}</div> : null}
                    </td>
                    <td className="px-3.5 py-3 max-md:hidden">{mockName(s)}</td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-zinc-500 max-md:hidden">{fmtDate(s.date)}</td>
                    <td className="px-3.5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {SECTION_ORDER.filter((k) => s.sections[k]).map((k) => (
                          <SectionChip key={k} k={k} x={s.sections[k]!} />
                        ))}
                      </div>
                    </td>
                    <td className="px-3.5 py-3"><ResultBadge s={s} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="px-4 py-10 text-center text-zinc-500">No sittings match. Try another date or name.</div>
          )}
        </Card>
        {sel ? <Details s={sel} teacherNames={teacherNames} actions={actions} say={say} /> : <div />}
      </div>
      <Toast message={toast} />
    </>
  );
}

function Details({
  s,
  teacherNames,
  actions,
  say,
}: {
  s: SittingRow;
  teacherNames: Partial<Record<Section, string>>;
  actions: SittingsActions;
  say: (m: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      router.refresh();
      if (ok) say(ok);
    } catch (e) {
      say(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="sticky top-4 p-[18px] max-lg:static">
      <div className="text-xs tabular-nums text-zinc-500">#{s.number} · {fmtDate(s.date)} · {mockName(s)}</div>
      <h2 className="text-lg font-semibold">{s.name}</h2>
      {s.username ? <div className="mb-2.5 text-xs text-zinc-500">@{s.username}</div> : <div className="mb-2.5" />}

      {SECTION_ORDER.filter((k) => s.sections[k]).map((k) => {
        const x = s.sections[k]!;
        return (
          <div key={k} className="flex flex-wrap items-center gap-2.5 border-t border-zinc-200 py-2.5">
            <span className="font-medium">{SECTION_NAME[k]}</span>
            <span className="flex-1" />
            {x.state === "done" ? (
              <>
                <Badge tone="done">{x.score75 != null ? `${x.score75} / 75` : scoreText(x)}</Badge>
                {(k === "W" || k === "S") && s.result.status !== "sent" ? (
                  <Button variant="ghost" size="icon-sm" title="Reopen marks" aria-label={`Reopen ${SECTION_NAME[k]} marks`} disabled={busy}
                    onClick={() => run(() => actions.reopenSection(s.id, k), `${SECTION_NAME[k]} sent back to the teacher`)}>
                    <RotateCcw size={14} />
                  </Button>
                ) : null}
              </>
            ) : x.state === "awaiting_upload" ? (
              <Badge tone="action">Photos needed</Badge>
            ) : x.state === "marking" ? (
              <Badge>With {teacherNames[k] ?? "teacher"}</Badge>
            ) : (
              <Badge>In progress</Badge>
            )}
            {k === "W" ? <WritingPages s={s} x={x} busy={busy} run={run} actions={actions} teacher={teacherNames.W} /> : null}
          </div>
        );
      })}

      {s.result.status === "sent" && s.result.message ? (
        <div className="border-t border-zinc-200 py-2.5">
          <div className="font-medium">Sent to Telegram</div>
          <div className="mt-2.5 rounded-[10px] bg-[#e7f0f8] p-3.5">
            <div className="max-w-[300px] whitespace-pre-line rounded-[10px_10px_10px_2px] bg-white px-3 py-2.5 text-[13px] shadow-sm">
              <div className="mb-1 text-xs font-semibold text-blue-600">onsonCefer bot</div>
              {s.result.message}
            </div>
          </div>
        </div>
      ) : s.result.status === "failed" ? (
        <div className="flex items-center gap-2 border-t border-zinc-200 py-2.5">
          <span className="text-[13px] text-red-600">The result couldn&apos;t be sent to Telegram.</span>
          <span className="flex-1" />
          <Button size="sm" disabled={busy} onClick={() => run(() => actions.resendResult(s.id), "Result sent")}>Resend</Button>
        </div>
      ) : (
        <p className="border-t border-zinc-200 pt-2.5 text-xs text-zinc-500">
          The result goes to {s.username ? `@${s.username}` : "the student"} on Telegram automatically once every section is marked.
        </p>
      )}
    </Card>
  );
}

function WritingPages({
  s,
  x,
  busy,
  run,
  actions,
  teacher,
}: {
  s: SittingRow;
  x: SectionState;
  busy: boolean;
  run: (fn: () => Promise<void>, ok?: string) => Promise<void>;
  actions: SittingsActions;
  teacher?: string;
}) {
  const [over, setOver] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const inputId = `w-upload-${s.id}`;
  const editable = x.state === "awaiting_upload";
  const pages = s.writingPages;
  if (!editable && !pages.length) return null;

  const add = (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => /^image\/(jpeg|png|heic|heif)$/.test(f.type) || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    void run(() => actions.uploadPages(s.id, list), `${list.length} page${list.length > 1 ? "s" : ""} added`);
  };
  const dropOn = (to: number) => {
    if (drag == null || drag === to) return;
    const ids = pages.map((p) => p.id);
    const [moved] = ids.splice(drag, 1);
    ids.splice(to, 0, moved);
    setDrag(null);
    void run(() => actions.reorderPages(s.id, ids));
  };

  return (
    <div className="w-full">
      {editable ? (
        <>
          <input id={inputId} type="file" accept="image/jpeg,image/png,image/heic,.heic" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <label
            htmlFor={inputId}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={cn(
              "mt-2.5 flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-[18px] text-center text-[13px] text-zinc-500 transition-colors",
              over ? "border-blue-600 bg-blue-50" : "border-zinc-200 hover:border-blue-600 hover:bg-blue-50",
            )}
          >
            <Upload size={16} className="text-zinc-900" />
            <span><b className="font-medium text-zinc-900">Upload photos</b> or drag them here</span>
            <span className="text-xs">One photo per page, in order</span>
          </label>
        </>
      ) : null}
      {pages.length ? (
        <div className="my-2.5 flex flex-wrap gap-2">
          {pages.map((p, i) => (
            <div
              key={p.id}
              draggable={editable}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => editable && e.preventDefault()}
              onDrop={() => dropOn(i)}
              className={cn("relative h-24 w-[72px] overflow-hidden rounded-md border border-zinc-200 bg-white", editable && "cursor-grab")}
            >
              <img src={p.url} alt={`Page ${i + 1}`} className="h-full w-full object-cover" />
              <span className="absolute bottom-[3px] left-[3px] rounded-[3px] bg-black/60 px-1 text-[10px] text-white">{i + 1}</span>
              {editable ? (
                <button type="button" aria-label={`Remove page ${i + 1}`} disabled={busy}
                  onClick={() => run(() => actions.removePage(s.id, p.id))}
                  className="absolute right-[3px] top-[3px] grid h-5 w-5 place-items-center rounded bg-black/60 text-white">
                  <Trash2 size={11} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {editable ? (
        <>
          <Button variant="primary" className="mt-1" disabled={!pages.length || busy}
            onClick={() => run(() => actions.sendWriting(s.id), `Sent to ${teacher ?? "the writing teacher"}`)}>
            <Send size={14} />Send to writing teacher
          </Button>
          <p className="mt-1.5 text-xs text-zinc-500">
            Check the name written on the paper matches <b className="font-medium text-zinc-900">{s.name}</b>. Drag pages to reorder.
          </p>
        </>
      ) : null}
    </div>
  );
}
