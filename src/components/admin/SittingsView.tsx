"use client";
// Sittings: toolbar filters, table, and the details panel with Writing photo upload.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Headphones,
  ImageUp,
  Inbox,
  Mic,
  PenLine,
  RotateCcw,
  Search,
  Send,
  X,
} from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, Input, PageHeader, Select, Toast, cn, useToast } from "./ui";
import { SECTION_NAME, SECTION_ORDER, type Section, type SectionState, type SittingRow } from "./types";
import type { ActionResult } from "@/lib/admin/result";

type Status = "all" | "upload" | "marking" | "sent";

export type SittingsActions = {
  uploadPages: (sittingId: string, files: File[]) => Promise<ActionResult>;
  removePage: (sittingId: string, pageId: string) => Promise<ActionResult>;
  reorderPages: (sittingId: string, pageIds: string[]) => Promise<ActionResult>;
  sendWriting: (sittingId: string) => Promise<ActionResult>;
  reopenSection: (sittingId: string, section: Section) => Promise<ActionResult>;
  resendResult: (sittingId: string) => Promise<ActionResult>;
};

const SECTION_ICON: Record<Section, typeof Headphones> = { L: Headphones, R: BookOpen, W: PenLine, S: Mic };

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const mockName = (s: SittingRow) => {
  const ks = SECTION_ORDER.filter((k) => s.sections[k]);
  return ks.length === 4 ? "Full mock" : `${SECTION_NAME[ks[0]]} only`;
};
const scoreText = (x: SectionState) =>
  x.score75 != null ? String(x.score75) : x.raw != null ? `${x.raw}${x.rawMax ? `/${x.rawMax}` : ""} raw` : "—";

function SectionChip({ k, x }: { k: Section; x: SectionState }) {
  const n = SECTION_NAME[k];
  if (x.state === "done") return <Badge tone="done" title={`${n}: marked`}>{k} · {scoreText(x)}</Badge>;
  if (x.state === "awaiting_upload") return <Badge tone="action" dot title={`${n}: photos needed`}>{k} · upload</Badge>;
  if (x.state === "marking") return <Badge tone="muted" title={`${n}: with teacher`}>{k} · marking</Badge>;
  return <Badge tone="muted" title={`${n}: in progress`}>{k} · …</Badge>;
}

function ResultBadge({ s }: { s: SittingRow }) {
  if (s.result.status === "sent") return <Badge tone="solid"><Send />Sent</Badge>;
  if (s.result.status === "failed") return <Badge tone="danger" dot>Not sent</Badge>;
  return <Badge tone="neutral" dot>Waiting</Badge>;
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
  const { msg, say } = useToast();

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
  // triggers a cascading render. Same rule either way — show what was
  // clicked, unless the filter has hidden it, and otherwise the first row.
  const shownId = (selId && list.some((s) => s.id === selId) ? selId : list[0]?.id) ?? null;
  const sel = sittings.find((s) => s.id === shownId) ?? null;

  const filtered = Boolean(q || status !== "all" || date);

  return (
    <>
      <PageHeader title="Sittings" description="Everyone who took a mock, their sections, and their result." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[160px]" />
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" className="w-64 pl-9" />
        </div>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-[212px]">
          <option value="all">All statuses</option>
          <option value="upload">Writing photos needed</option>
          <option value="marking">Being marked</option>
          <option value="sent">Result sent</option>
        </Select>
        {filtered ? (
          <Button variant="ghost" size="sm" onClick={() => { setDate(""); setQ(""); setStatus("all"); }}>
            <X />Clear filters
          </Button>
        ) : null}
        <div className="flex-1" />
        <span className="text-[13px] tabular-nums text-zinc-500">
          {list.length} {list.length === 1 ? "sitting" : "sittings"}
        </span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-5 max-xl:grid-cols-1">
        <Card className="overflow-hidden">
          {list.length ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-950/[0.06] bg-zinc-50/80 text-left text-xs text-zinc-500">
                    <th className="h-10 px-4 font-medium">Student</th>
                    <th className="h-10 px-4 font-medium max-md:hidden">Mock</th>
                    <th className="h-10 px-4 font-medium">Sections</th>
                    <th className="h-10 px-4 text-right font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => {
                    const on = s.id === shownId;
                    return (
                      <tr
                        key={s.id}
                        tabIndex={0}
                        onClick={() => setSelId(s.id)}
                        onKeyDown={(e) => e.key === "Enter" && setSelId(s.id)}
                        aria-selected={on}
                        className={cn(
                          "cursor-pointer border-b border-zinc-950/[0.06] outline-none transition-colors last:border-b-0 focus-visible:bg-blue-50/50",
                          on ? "bg-blue-50/60 shadow-[inset_2px_0_0_var(--color-blue-600)]" : "hover:bg-zinc-50",
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={s.name} />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-zinc-950">{s.name}</div>
                              <div className="text-xs tabular-nums text-zinc-500">
                                #{s.number}
                                {s.username ? ` · @${s.username}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 max-md:hidden">
                          <div className="text-zinc-900">{mockName(s)}</div>
                          <div className="text-xs text-zinc-500">{fmtDate(s.date)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {SECTION_ORDER.filter((k) => s.sections[k]).map((k) => (
                              <SectionChip key={k} k={k} x={s.sections[k]!} />
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right"><ResultBadge s={s} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={<Inbox />} title="No sittings match">Try another date, or clear the filters.</Empty>
          )}
        </Card>
        {sel ? <Details s={sel} teacherNames={teacherNames} actions={actions} say={say} /> : <div />}
      </div>
      <Toast message={msg} />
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
  say: (m: string, tone?: "ok" | "error") => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  /**
   * An action says whether it worked, and why not.
   *
   * It used to throw the sentence instead — which a production build
   * strips, so on the live server the owner would have read "An error
   * occurred in the Server Components render" for every refusal.
   */
  const run = async (fn: () => Promise<ActionResult>, ok?: string) => {
    setBusy(true);
    try {
      const result = await fn();
      router.refresh();
      if (!result.ok) say(result.error, "error");
      else if (ok) say(ok);
    } catch (e) {
      say(e instanceof Error ? e.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="sticky top-6 overflow-hidden max-xl:static">
      <div className="flex items-center gap-3 border-b border-zinc-950/[0.06] p-5">
        <Avatar name={s.name} className="size-10 text-sm" />
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-zinc-950">{s.name}</h2>
          <div className="text-xs tabular-nums text-zinc-500">
            #{s.number} · {fmtDate(s.date)} · {mockName(s)}
            {s.username ? ` · @${s.username}` : ""}
          </div>
        </div>
      </div>

      <div className="divide-y divide-zinc-950/[0.06]">
        {SECTION_ORDER.filter((k) => s.sections[k]).map((k) => {
          const x = s.sections[k]!;
          const Icon = SECTION_ICON[k];
          return (
            <div key={k} className="px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-zinc-50 text-zinc-500 ring-1 ring-zinc-950/[0.06]">
                  <Icon className="size-4" />
                </span>
                <span className="text-sm font-medium text-zinc-900">{SECTION_NAME[k]}</span>
                <span className="flex-1" />
                {x.state === "done" ? (
                  <>
                    <span className="text-sm font-semibold tabular-nums text-zinc-950">
                      {x.score75 != null ? <>{x.score75}<span className="font-normal text-zinc-400"> / 75</span></> : scoreText(x)}
                    </span>
                    {(k === "W" || k === "S") && s.result.status !== "sent" ? (
                      <Button variant="ghost" size="icon-sm" title="Send back to the teacher" aria-label={`Reopen ${SECTION_NAME[k]} marks`} disabled={busy}
                        onClick={() => run(() => actions.reopenSection(s.id, k), `${SECTION_NAME[k]} sent back to the teacher`)}>
                        <RotateCcw />
                      </Button>
                    ) : null}
                  </>
                ) : x.state === "awaiting_upload" ? (
                  <Badge tone="action" dot>Photos needed</Badge>
                ) : x.state === "marking" ? (
                  <Badge tone="muted">With {teacherNames[k] ?? "teacher"}</Badge>
                ) : (
                  <Badge tone="muted">In progress</Badge>
                )}
              </div>
              {k === "W" ? <WritingPages s={s} x={x} busy={busy} run={run} actions={actions} teacher={teacherNames.W} /> : null}
            </div>
          );
        })}
      </div>

      <div className="border-t border-zinc-950/[0.06] bg-zinc-50/60 p-5">
        {s.result.status === "sent" && s.result.message ? (
          <>
            <div className="mb-2.5 flex items-center gap-2 text-sm font-medium text-zinc-900"><Send className="size-4 text-blue-600" />Sent to Telegram</div>
            <div className="rounded-xl bg-[#dfe9f3] p-3">
              <div className="max-w-[290px] whitespace-pre-line rounded-[14px_14px_14px_4px] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-zinc-800 shadow-[0_1px_1px_rgb(15_23_42/0.08)]">
                <div className="mb-0.5 text-xs font-semibold text-blue-600">CeferMock bot</div>
                {s.result.message}
              </div>
            </div>
          </>
        ) : s.result.status === "failed" ? (
          <div className="flex items-center gap-3">
            <span className="flex-1 text-sm text-red-700">The result couldn&apos;t be sent to Telegram.</span>
            <Button size="sm" disabled={busy} onClick={() => run(() => actions.resendResult(s.id), "Result sent")}><Send />Resend</Button>
          </div>
        ) : (
          <p className="text-[13px] text-zinc-500">
            The result goes to {s.username ? <span className="font-medium text-zinc-700">@{s.username}</span> : "the student"} on Telegram automatically once every section is marked.
          </p>
        )}
      </div>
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
  run: (fn: () => Promise<ActionResult>, ok?: string) => Promise<void>;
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
    <div className="mt-3.5">
      {editable ? (
        <>
          <input id={inputId} type="file" accept="image/jpeg,image/png,image/heic,.heic" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <label
            htmlFor={inputId}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={cn(
              "flex cursor-pointer flex-col items-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
              over ? "border-blue-500 bg-blue-50/70" : "border-zinc-300 bg-zinc-50/50 hover:border-zinc-400 hover:bg-zinc-50",
            )}
          >
            <span className="mb-2.5 grid size-10 place-items-center rounded-full bg-white text-zinc-500 shadow-[0_1px_2px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/10">
              <ImageUp className="size-[18px]" />
            </span>
            <span className="text-sm font-medium text-zinc-900">Drop the Writing photos here</span>
            <span className="mt-0.5 text-xs text-zinc-500">or <span className="font-medium text-blue-600">browse</span> · JPG, PNG or HEIC · one photo per page</span>
          </label>
        </>
      ) : null}

      {pages.length ? (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {pages.map((p, i) => (
            <div
              key={p.id}
              draggable={editable}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => editable && e.preventDefault()}
              onDrop={() => dropOn(i)}
              className={cn(
                "group relative aspect-[3/4] overflow-hidden rounded-lg bg-white ring-1 ring-zinc-950/10",
                editable && "cursor-grab active:cursor-grabbing",
                drag === i && "opacity-40",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a page
                  behind /api/media, staff only. */}
              <img src={p.url} alt={`Page ${i + 1}`} className="size-full object-cover" />
              <span className="absolute bottom-1 left-1 rounded bg-zinc-950/70 px-1.5 text-[10px] font-medium tabular-nums text-white">{i + 1}</span>
              {editable ? (
                <button
                  type="button"
                  aria-label={`Remove page ${i + 1}`}
                  disabled={busy}
                  onClick={() => run(() => actions.removePage(s.id, p.id))}
                  className="absolute right-1 top-1 grid size-6 place-items-center rounded-md bg-zinc-950/70 text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {editable ? (
        <>
          <Button variant="primary" className="mt-3.5 w-full" disabled={!pages.length || busy}
            onClick={() => run(() => actions.sendWriting(s.id), `Sent to ${teacher ?? "the writing teacher"}`)}>
            <Send />Send to writing teacher
          </Button>
          <p className="mt-2 text-xs text-zinc-500">
            Check the name on the paper matches <span className="font-medium text-zinc-800">{s.name}</span>. Drag pages to reorder.
          </p>
        </>
      ) : null}
    </div>
  );
}
