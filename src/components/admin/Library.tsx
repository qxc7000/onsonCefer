"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, FileText, History } from "lucide-react";
import { STATUS_LABEL, type Row, type Status, ago, titleOf } from "@/lib/admin/library";
import { NewPaper } from "@/components/admin/NewPaper";
import { Badge, Card, Empty, PageHeader, Segmented, cn } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button-styles";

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

  const shown = rows
    .filter((r) => exam === "all" || r.exam === exam)
    .filter((r) => skill === "all" || r.skill === skill);

  const resume = rows.find((r) => r.status === "in-progress" || r.status === "not-started");

  const open = (id: string) => router.push(`/admin/papers/${id}`);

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

      <div className="mb-3 flex flex-wrap gap-2">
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
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <Empty icon={<FileText />} title="No papers yet">
            Create one to start, or import a paper that is already written.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty icon={<FileText />} title="No papers match these filters">
            Clear a filter to see the rest.
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-zinc-950/[0.06]">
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
                        <State status={row.status} />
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
    </>
  );
}

function Th({ children, hide, right }: { children: React.ReactNode; hide?: boolean; right?: boolean }) {
  return (
    <th
      className={cn(
        "whitespace-nowrap px-5 py-2.5 text-[12px] font-medium text-zinc-500",
        right ? "text-right" : "text-left",
        hide && "max-md:hidden",
      )}
    >
      {children}
    </th>
  );
}

function Td({ children, hide, right }: { children: React.ReactNode; hide?: boolean; right?: boolean }) {
  return <td className={cn("px-5 py-3 align-middle", right && "text-right", hide && "max-md:hidden")}>{children}</td>;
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
