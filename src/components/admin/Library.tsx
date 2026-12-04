"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { STATUS_LABEL, type Row, type Status, ago, titleOf } from "@/lib/admin/library";
import { NewPaper } from "@/components/admin/NewPaper";

/**
 * Every paper, one line each.
 *
 * Rows rather than cards because the catalogue is meant to grow past forty
 * papers, and a card list of forty is a scroll. The only colour is on a
 * paper's state; progress is a number, because a number is exact and a bar
 * is not.
 */
export function Library({ rows }: { rows: Row[] }) {
  const [exam, setExam] = useState<"all" | Row["exam"]>("all");
  const [skill, setSkill] = useState<"all" | Row["skill"]>("all");

  const shown = useMemo(
    () =>
      rows
        .filter((r) => exam === "all" || r.exam === exam)
        .filter((r) => skill === "all" || r.skill === skill),
    [rows, exam, skill],
  );

  // Picking work back up is the most common reason to open this page.
  const resume = rows.find((r) => r.status === "in-progress" || r.status === "not-started");

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-7">
      <header className="flex items-center justify-between gap-4">
        <span className="text-[15px] font-semibold tracking-[-0.02em]">
          onsonCefer
        </span>
        <NewPaper />
      </header>

      {resume && (
        <Link
          href={`/admin/papers/${resume.id}`}
          className="mt-5 flex items-baseline gap-2 text-[13px] text-muted transition-colors hover:text-foreground"
        >
          <span className="text-[var(--faint)]">Continue</span>
          <span className="truncate font-medium text-foreground">
            {titleOf(resume)}
          </span>
          <span className="a-num shrink-0 text-[var(--faint)]">
            {resume.done} / {resume.target}
          </span>
        </Link>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Chips
          value={exam}
          onChange={setExam}
          options={[
            { id: "all", label: "All" },
            { id: "ielts-academic", label: "IELTS" },
            { id: "multilevel", label: "Multilevel" },
          ]}
        />
        <Chips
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

      {rows.length === 0 ? (
        <p className="mt-10 text-[13.5px] text-muted">No papers yet.</p>
      ) : shown.length === 0 ? (
        <p className="mt-10 text-[13.5px] text-muted">
          Nothing matches those filters.
        </p>
      ) : (
        <ul className="mt-5 border-t border-line">
          {shown.map((row) => (
            <li key={row.id} className="border-b border-line">
              <Link
                href={`/admin/papers/${row.id}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2.5 transition-colors hover:bg-[var(--well)] sm:grid-cols-[1fr_9.5rem_4.5rem_6rem_3rem]"
              >
                <span className="truncate text-[13.5px] font-medium">
                  {titleOf(row)}
                </span>

                <span className="truncate text-[12.5px] text-[var(--faint)]">
                  {row.examName} · {row.skillName}
                </span>

                <span className="a-num text-[12.5px] text-muted sm:text-right">
                  {row.done} / {row.target}
                  <span className="text-[var(--faint)]">{row.unit}</span>
                </span>

                <span className="sm:text-right">
                  <StatusWord status={row.status} />
                </span>

                <span className="a-num hidden text-[12px] text-[var(--faint)] sm:block sm:text-right">
                  {ago(row.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * State as a word, not a tile. A draft with errors is only "in progress" —
 * the number beside it already says how far there is to go, and colouring
 * unfinished work red says nothing true.
 */
function StatusWord({ status }: { status: Status }) {
  const label = STATUS_LABEL[status];

  if (status === "live") {
    return (
      <span className="inline-block rounded-full bg-accent px-2 py-0.5 text-[11.5px] font-medium text-accent-ink">
        {label}
      </span>
    );
  }
  if (status === "ready") {
    return (
      <span className="inline-block rounded-full px-2 py-0.5 text-[11.5px] font-medium text-link ring-1 ring-[var(--accent)]/45 ring-inset">
        {label}
      </span>
    );
  }
  return (
    <span
      className={`text-[12.5px] ${status === "not-started" ? "text-[var(--faint)]" : "text-muted"}`}
    >
      {label}
    </span>
  );
}

function Chips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={`rounded-full px-2.5 py-1 text-[12.5px] transition-colors ${
            value === option.id
              ? "bg-[var(--soft)] font-medium text-[var(--on-soft)]"
              : "text-muted hover:text-foreground"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
