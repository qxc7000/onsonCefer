"use client";

import { useReveal } from "@/components/ui/reveal";

import { useEffect, useRef, useState } from "react";
import { createPaper } from "@/lib/admin/actions";
import { ALL_EXAMS, ALL_SKILLS } from "@/lib/exam/spec";
import { Field } from "@/components/admin/editor/Field";

const NAME: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

/**
 * Two choices and done: which exam, which section.
 *
 * It asks for no title. A paper's shape is fixed at creation and its name is
 * not — naming it is the first thing you do in the editor, where you can see
 * what you are naming.
 */
export function NewPaper() {
  const [open, setOpen] = useState(false);
  const panel = useReveal(open);
  const [exam, setExam] = useState(ALL_EXAMS[0].id);
  const [skill, setSkill] = useState<string>("reading");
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
    <>
      {panel.rendered && (
        <div className="pop-scrim ui-backdrop" data-state={panel.props["data-state"]} />
      )}
      <div ref={box} className="pw">
      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        className="btn pri"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        New paper
      </button>

      {panel.rendered && (
        <div className="pop ui-pop" {...panel.props}>
          <h4>New paper</h4>
          <p className="sm muted mb-3.5">
            Parts are created from the exam&rsquo;s spec.
          </p>

          <Field label="Exam">
            <div className="seg full">
              {ALL_EXAMS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setExam(option.id)}
                  aria-pressed={exam === option.id}
                  className={exam === option.id ? "on" : undefined}
                >
                  {option.name}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Section">
            <div className="seg full">
              {ALL_SKILLS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSkill(id)}
                  aria-pressed={skill === id}
                  className={skill === id ? "on" : undefined}
                >
                  {NAME[id]}
                </button>
              ))}
            </div>
          </Field>

          <form action={createPaper} className="ft">
            <input type="hidden" name="exam" value={exam} />
            <input type="hidden" name="skill" value={skill} />
            <button type="button" onClick={() => setOpen(false)} className="btn out">
              Cancel
            </button>
            <button type="submit" className="btn pri">
              Create paper
            </button>
          </form>
        </div>
      )}
      </div>
    </>
  );
}
