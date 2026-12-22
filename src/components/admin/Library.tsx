"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, ArrowRight, FileText, History } from "lucide-react";
import { STATUS_LABEL, type Row, type Status, ago, titleOf } from "@/lib/admin/library";
import { NewPaper } from "@/components/admin/NewPaper";
import { Badge, Button, Card, Empty, PageHeader, Segmented, Toast, cn, useToast } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button-styles";
import { archivePapers } from "@/lib/admin/actions";

/**
 * Every paper, as a table.
 *
 * A table rather than cards because the catalogue is meant to grow past
 * forty, and the columns are what you compare: how far each one has got,
 * and whether it is live. Progress is a number beside a bar — the number
 * is exact, the bar is the glance.
 *
 * Built from components/admin/ui, like every other screen in the panel.
 * It used to carry its own CSS — `.tbl`, `.btn`, `.badge`, `.seg` — a
 * third design system living beside the other two.
 */
export function Library({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [exam, setExam] = useState<"all" | Row["exam"]>("all");
  const [skill, setSkill] = useState<"all" | Row["skill"]>("all");
  /** Archived papers are out of the way until somebody asks for them. */
  const [showing, setShowing] = useState<"current" | "archived">("current");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, start] = useTransition();
  const { msg: toast, say } = useToast();

  const shown = rows
    .filter((r) => (showing === "archived" ? r.archived : !r.archived))
    .filter((r) => exam === "all" || r.exam === exam)
    .filter((r) => skill === "all" || r.skill === skill);

  const resume = rows.find((r) => !r.archived && (r.status === "in-progress" || r.status === "not-started"));
  const archivedCount = rows.filter((r) => r.archived).length;

  const open = (id: string) => router.push(`/admin/papers/${id}`);

  const toggle = (id: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const archive = (archived: boolean) => {
    const ids = [...picked];
    start(async () => {
      try {
        await archivePapers(ids, archived);
        setPicked(new Set());
        say(`${ids.length} paper${ids.length === 1 ? "" : "s"} ${archived ? "archived" : "unarchived"}`);
        router.refresh();
      } catch (e) {
        say(e instanceof Error ? e.message : "That didn't work.", "error");
      }
    });
  };

  return (
    <>
      <PageHeader title="Papers" description="Every paper, and how far each one has got.">
        {/* Import takes the text format rather than a PDF. Reading a scan
            is still docs/import-build.md's job; this is for a paper that
            is already written. */}
        <Link href="/admin/papers/import" className={buttonClass("outline", "md")}>
          Import text
        </Link>
        <NewPaper />
      </PageHeader>

      {resume ? (
        <button type="button" onClick={() => open(resume.id)} className="mb-4 block w-full text-left">
          <Card className="flex items-center gap-3.5 p-3.5 transition-colors hover:bg-zinc-50">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/10">
              <History className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-zinc-500">Continue where you left off</span>
              <span className="block truncate text-sm font-medium text-zinc-950">
                {titleOf(resume)}{" "}
                <span className="font-normal text-zinc-500">
                  · {resume.done} of {resume.target}
                </span>
              </span>
            </span>
            <span className={buttonClass("outline", "sm", "shrink-0")}>
              Open
              <ArrowRight />
            </span>
          </Card>
        </button>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          value={showing}
          onChange={(v) => {
            setShowing(v);
            setPicked(new Set());
          }}
          options={[
            { value: "current", label: "Current" },
            { value: "archived", label: archivedCount > 0 ? `Archived (${archivedCount})` : "Archived" },
          ]}
        />
        <Segmented
          value={exam}
          onChange={setExam}
          options={[
            { value: "all", label: "All" },
            { value: "ielts-academic", label: "IELTS" },
            { value: "multilevel", label: "Multilevel" },
          ]}
        />
        <Segmented
          value={skill}
          onChange={setSkill}
          options={[
            { value: "all", label: "All" },
            { value: "listening", label: "Listening" },
            { value: "reading", label: "Reading" },
            { value: "writing", label: "Writing" },
            { value: "speaking", label: "Speaking" },
          ]}
        />
        <span className="flex-1" />

        {picked.size > 0 ? (
          <>
            <span className="text-[13px] tabular-nums text-zinc-500">{picked.size} selected</span>
            <Button size="sm" disabled={busy} onClick={() => archive(showing !== "archived")}>
              {showing === "archived" ? <ArchiveRestore /> : <Archive />}
              {showing === "archived" ? "Unarchive" : "Archive"}
            </Button>
          </>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <Empty icon={<FileText />} title="No papers yet">
            Create one to start, or import a paper that is already written.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty icon={showing === "archived" ? <Archive /> : <FileText />} title={showing === "archived" ? "Nothing archived" : "No papers match these filters"}>
            {showing === "archived"
              ? "Archiving puts a paper out of the way without deleting it."
              : "Clear a filter to see the rest."}
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-zinc-950/[0.06]">
                  <Th tight>
                    <input
                      type="checkbox"
                      aria-label="Select every paper shown"
                      className="size-4 accent-blue-600"
                      checked={picked.size > 0 && shown.every((r) => picked.has(r.id))}
                      onChange={(event) =>
                        setPicked(event.target.checked ? new Set(shown.map((r) => r.id)) : new Set())
                      }
                    />
                  </Th>
                  <Th>Title</Th>
                  <Th hide>Exam</Th>
                  <Th>Progress</Th>
                  <Th>Status</Th>
                  <Th hide right>
                    Edited
                  </Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => open(row.id)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") open(row.id);
                    }}
                    className="cursor-pointer border-b border-zinc-950/[0.06] outline-none last:border-0 hover:bg-zinc-50 focus-visible:bg-zinc-50"
                  >
                    <Td tight onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${titleOf(row)}`}
                        className="size-4 accent-blue-600"
                        checked={picked.has(row.id)}
                        onChange={() => toggle(row.id)}
                      />
                    </Td>
                    <Td>
                      <span className={cn("text-sm", row.title.trim() === "" ? "text-zinc-500" : "font-medium text-zinc-950")}>
                        {titleOf(row)}
                      </span>
                    </Td>
                    <Td hide>
                      <span className="text-[13px] text-zinc-500">
                        {row.examName} · {row.skillName}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex items-center gap-2.5 whitespace-nowrap text-[13px] tabular-nums text-zinc-700">
                        <Bar done={row.done} target={row.target} />
                        {row.done} / {row.target}
                        <span className="text-zinc-500">{row.unit}</span>
                      </span>
                    </Td>
                    <Td>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {row.archived ? <Badge tone="muted">Archived</Badge> : <State status={row.status} />}
                        {row.inUse ? <Badge tone="done">In use</Badge> : null}
                      </span>
                    </Td>
                    <Td hide right>
                      <span className="text-[13px] text-zinc-500">{ago(row.updatedAt)}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Toast message={toast} />
    </>
  );
}

function Th({
  children,
  hide,
  right,
  tight,
}: {
  children: React.ReactNode;
  hide?: boolean;
  right?: boolean;
  tight?: boolean;
}) {
  return (
    <th
      className={cn(
        "whitespace-nowrap py-2.5 text-[12px] font-medium text-zinc-500",
        tight ? "w-9 pl-5 pr-0" : "px-5",
        right ? "text-right" : "text-left",
        hide && "max-md:hidden",
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  hide,
  right,
  tight,
  onClick,
}: {
  children: React.ReactNode;
  hide?: boolean;
  right?: boolean;
  tight?: boolean;
  onClick?: (event: React.MouseEvent) => void;
}) {
  return (
    <td
      onClick={onClick}
      className={cn("py-3 align-middle", tight ? "pl-5 pr-0" : "px-5", right && "text-right", hide && "max-md:hidden")}
    >
      {children}
    </td>
  );
}

function Bar({ done, target }: { done: number; target: number }) {
  const pct = Math.min(100, target === 0 ? 0 : (done / target) * 100);
  return (
    <span className="h-1.5 w-[72px] overflow-hidden rounded-full bg-zinc-100 max-md:hidden" aria-hidden>
      <span className="block h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** State as a word with a dot. A draft with errors is only "in progress". */
function State({ status }: { status: Status }) {
  const tone = status === "live" ? "solid" : status === "ready" ? "done" : status === "in-progress" ? "neutral" : "muted";
  return (
    <Badge tone={tone} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
