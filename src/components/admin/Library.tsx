"use client";

import Link from "next/link";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STATUS_LABEL, type Row, type Status, ago, titleOf } from "@/lib/admin/library";
import { NewPaper } from "@/components/admin/NewPaper";
import { PageHeader } from "@/components/admin/ui";

/**
 * Every paper, as a table.
 *
 * A table rather than cards because the catalogue is meant to grow past
 * forty, and the columns are what you compare: how far each one has got,
 * and whether it is live. Progress is a number beside a bar — the number is
 * exact, the bar is the glance.
 */
export function Library({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [exam, setExam] = useState<"all" | Row["exam"]>("all");
  const [skill, setSkill] = useState<"all" | Row["skill"]>("all");

  const shown = rows
    .filter((r) => exam === "all" || r.exam === exam)
    .filter((r) => skill === "all" || r.skill === skill);

  const resume = rows.find(
    (r) => r.status === "in-progress" || r.status === "not-started",
  );

  return (
    <>
      {/* No app bar and no title of its own: the sidebar carries the brand,
          and PageHeader carries the title, as the other panel screens do. */}
      <PageHeader title="Papers">
        {/* Import takes the text format rather than a PDF. Reading a scan
            is still docs/import-build.md's job; this is for a paper that
            is already written. */}
        <Link href="/admin/papers/import" className="btn out">
          Import text
        </Link>
        <NewPaper />
      </PageHeader>
      <div className="lib !mx-0 !max-w-none !p-0">

        {resume && (
          <button
            type="button"
            onClick={() => router.push(`/admin/papers/${resume.id}`)}
            className="card resume w-full text-left"
          >
            <span className="ri" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </span>
            <span className="sp min-w-0">
              <span className="sm muted block">Continue where you left off</span>
              <span className="tt block truncate">
                {titleOf(resume)}{" "}
                <span className="muted font-normal">
                  · {resume.done} of {resume.target}
                </span>
              </span>
            </span>
            <span className="btn out">Open →</span>
          </button>
        )}

        <div className="toolbar">
          <Seg
            value={exam}
            onChange={setExam}
            options={[
              { id: "all", label: "All" },
              { id: "ielts-academic", label: "IELTS" },
              { id: "multilevel", label: "Multilevel" },
            ]}
          />
          <Seg
            value={skill}
            onChange={setSkill}
            options={[
              { id: "all", label: "All" },
              { id: "listening", label: "Listening" },
              { id: "reading", label: "Reading" },
              { id: "writing", label: "Writing" },
              { id: "speaking", label: "Speaking" },
            ]}
          />
        </div>

        <div className="card overflow-hidden">
          {rows.length === 0 ? (
            <p className="empty">No papers yet. Create one to start.</p>
          ) : shown.length === 0 ? (
            <p className="empty">No papers match these filters.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Title</th>
                  <th className="hx">Exam</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th className="r hx">Edited</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => router.push(`/admin/papers/${row.id}`)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") router.push(`/admin/papers/${row.id}`);
                    }}
                  >
                    <td>
                      <div className={`tt${row.title.trim() === "" ? " u" : ""}`}>
                        {titleOf(row)}
                      </div>
                    </td>
                    <td className="hx muted">
                      {row.examName} · {row.skillName}
                    </td>
                    <td>
                      <div className="pc">
                        <Bar done={row.done} target={row.target} />
                        {row.done} / {row.target}
                        <span className="muted">{row.unit}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <Badge status={row.status} />
                      {row.inUse && (
                        <span className="badge b-rd ml-1.5">In use</span>
                      )}
                    </td>
                    <td className="r hx muted">{ago(row.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function Bar({ done, target }: { done: number; target: number }) {
  const pct = Math.min(100, target === 0 ? 0 : (done / target) * 100);
  return (
    <span className="bar hx" aria-hidden>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

/** State as a word with a dot. A draft with errors is only "in progress". */
function Badge({ status }: { status: Status }) {
  const tone =
    status === "live" ? " b-lv" : status === "ready" ? " b-rd" : status === "in-progress" ? " b-ip" : "";
  return (
    <span className={`badge${tone}`}>
      <i aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

function Seg<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <span className="seg">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={value === option.id ? "on" : undefined}
        >
          {option.label}
        </button>
      ))}
    </span>
  );
}
