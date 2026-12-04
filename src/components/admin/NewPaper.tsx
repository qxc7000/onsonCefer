"use client";

import { useEffect, useRef, useState } from "react";
import { createPaper } from "@/lib/admin/actions";
import { ALL_EXAMS } from "@/lib/exam/spec";

/**
 * Two choices and done: which exam, which section.
 *
 * It asks for no title. A paper's shape is fixed at creation and its name is
 * not — naming it is the first thing you do in the editor, where you can see
 * what you are naming.
 */
export function NewPaper() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        className="a-btn a-btn--primary a-btn--sm"
      >
        New paper
      </button>

      {open && (
        <div className="absolute top-full right-0 z-20 mt-1.5 w-60 overflow-hidden rounded-[12px] border border-line bg-[var(--card)] py-1.5 shadow-[var(--shadow-lg)]">
          {ALL_EXAMS.map((spec, index) => (
            <div key={spec.id}>
              {index > 0 && <div className="my-1.5 h-px bg-line" />}
              <p className="px-3 py-1 text-[11px] font-semibold tracking-[0.06em] text-[var(--faint)] uppercase">
                {spec.name}
              </p>
              {spec.sections.map((section) => (
                <form key={section.id} action={createPaper}>
                  <input type="hidden" name="exam" value={spec.id} />
                  <input type="hidden" name="skill" value={section.id} />
                  <button
                    type="submit"
                    className="flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left text-[13px] transition-colors hover:bg-[var(--well)]"
                  >
                    <span>{section.name}</span>
                    <span className="a-num text-[11.5px] text-[var(--faint)]">
                      {section.parts} parts
                    </span>
                  </button>
                </form>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
