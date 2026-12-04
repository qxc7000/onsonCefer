"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STATUS_LABEL, type Row, type Status, ago, titleOf } from "@/lib/admin/library";
import { NewPaper } from "@/components/admin/NewPaper";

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
      <header className="appbar">
        <span className="brand">
          <span className="logo">oC</span>
          onsonCefer
        </span>
        <span className="flex-1" />
        <NewPaper />
      </header>

      <div className="lib">
        <div className="ph">
          <h1>Papers</h1>
          <span className="muted sm">
            {rows.length === 0
              ? ""
              : `${rows.length} paper${rows.length === 1 ? "" : "s"}`}
          </span>
        </div>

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
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[var(--mut)]">Continue</span>
              <span className="block truncate font-medium">{titleOf(resume)}</span>
            </span>
            <span className="pc ed-hide">
              {resume.done} / {resume.target}
              <Bar done={resume.done} target={resume.target} />
            </span>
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
                  <th>Paper</th>
                  <th className="hx">Exam</th>
                  <th className="hx">Section</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th className="hx r">Edited</th>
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
                      <span className={`tt${row.title.trim() === "" ? " u" : ""}`}>
                        {titleOf(row)}
                      </span>
                    </td>
                    <td className="hx muted">{row.examName}</td>
                    <td className="hx muted">{row.skillName}</td>
                    <td>
                      <span className="pc">
                        {row.done} / {row.target}
                        <span className="muted ed-hide">{row.unit}</span>
                        <Bar done={row.done} target={row.target} />
                      </span>
                    </td>
                    <td>
                      <Badge status={row.status} />
                    </td>
                    <td className="hx r muted sm">{ago(row.updatedAt)}</td>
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
    <span className="bar" aria-hidden>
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
