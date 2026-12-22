"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button, Field, Segmented, popClass } from "@/components/admin/ui";
import { useReveal } from "@/components/ui/reveal";
import { createPaper } from "@/lib/admin/actions";
import { ALL_EXAMS, ALL_SKILLS } from "@/lib/exam/spec";

const NAME: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

/**
 * Two choices and done: which exam, which section.
 *
 * It asks for no title. A paper's shape is fixed at creation and its name
 * is not — naming it is the first thing you do in the editor, where you
 * can see what you are naming.
 */
export function NewPaper() {
  const [open, setOpen] = useState(false);
  const panel = useReveal(open);
  const [exam, setExam] = useState<string>(ALL_EXAMS[0].id);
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
      {panel.rendered ? (
        <div
          className="fixed inset-0 z-[9] bg-zinc-950/40 ui-backdrop"
          data-state={panel.props["data-state"]}
        />
      ) : null}
      <div ref={box} className="relative">
        <Button variant="primary" onClick={() => setOpen((was) => !was)} aria-expanded={open}>
          <Plus />
          New paper
        </Button>

        {panel.rendered ? (
          <div className={`${popClass} ui-pop`} {...panel.props}>
            <h2 className="text-sm font-semibold text-zinc-950">New paper</h2>
            <p className="mb-3.5 mt-1 text-[13px] text-zinc-500">Parts are created from the exam&rsquo;s spec.</p>

            <Field label="Exam">
              <Segmented
                full
                value={exam}
                onChange={setExam}
                options={ALL_EXAMS.map((option) => ({ value: option.id, label: option.name }))}
              />
            </Field>

            <Field label="Section">
              <Segmented
                full
                value={skill}
                onChange={setSkill}
                options={ALL_SKILLS.map((id) => ({ value: id, label: NAME[id] }))}
              />
            </Field>

            <form action={createPaper} className="mt-4 flex justify-end gap-2">
              <input type="hidden" name="exam" value={exam} />
              <input type="hidden" name="skill" value={skill} />
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary">
                Create paper
              </Button>
            </form>
          </div>
        ) : null}
      </div>
    </>
  );
}
