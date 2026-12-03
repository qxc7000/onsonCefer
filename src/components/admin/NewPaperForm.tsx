"use client";

import { useState } from "react";
import { secondary } from "@/components/admin/ui";
import { createPaper } from "@/lib/admin/actions";
import { ALL_EXAMS } from "@/lib/exam/spec";

/**
 * Starts an empty paper for a chosen exam and section. The parts are created
 * for you, in the number that section requires, so the paper is never the
 * wrong shape to begin with.
 *
 * The slow path: for anything but a quick experiment, Paste a paper is faster.
 */
export function NewPaperForm() {
  const [open, setOpen] = useState(false);
  const [exam, setExam] = useState(ALL_EXAMS[0].id);

  const spec = ALL_EXAMS.find((e) => e.id === exam) ?? ALL_EXAMS[0];

  if (!open) {
    return (
      <button type="button" className={secondary} onClick={() => setOpen(true)}>
        Start an empty one
      </button>
    );
  }

  return (
    <form
      action={createPaper}
      className="flex flex-wrap items-center gap-2 rounded-full border border-line bg-tint p-1.5"
    >
      <select
        name="exam"
        value={exam}
        onChange={(event) => setExam(event.target.value as typeof exam)}
        aria-label="Exam"
        className="rounded-full border border-field bg-panel px-3 py-1.5 text-[12.5px]"
      >
        {ALL_EXAMS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>

      <select
        name="skill"
        defaultValue="reading"
        aria-label="Section"
        className="rounded-full border border-field bg-panel px-3 py-1.5 text-[12.5px]"
      >
        {spec.sections.map((section) => (
          <option key={section.id} value={section.id}>
            {section.name} · {section.parts} parts
          </option>
        ))}
      </select>

      <button
        type="submit"
        className="rounded-full bg-accent px-3.5 py-1.5 text-[12.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        Create
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="px-2 text-[12.5px] text-muted hover:text-foreground"
      >
        Cancel
      </button>
    </form>
  );
}
