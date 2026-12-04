"use client";

import { useState } from "react";
import type { ReactNode } from "react";

/**
 * Narrows the paper list to one exam and one section.
 *
 * Two exams times four sections is eight kinds of paper, and a flat list
 * cannot be read at a glance once there are more than a handful. The counts
 * sit on the buttons so an empty section is obvious without clicking it.
 */
export type Facet = { key: string; label: string; count: number };

export function PaperFilters({
  exams,
  skills,
  initialExam = "all",
  children,
}: {
  exams: Facet[];
  skills: Facet[];
  /** Pre-selected from the URL, so a sidebar link lands already filtered. */
  initialExam?: string;
  /** One child per paper, each tagged with data-exam and data-skill. */
  children: ReactNode;
}) {
  // Starts from the URL. Following a different sidebar link remounts this
  // component — the page gives it a key — so the state resets by construction
  // rather than being corrected afterwards in an effect.
  const [exam, setExam] = useState(initialExam);
  const [skill, setSkill] = useState("all");

  // Selected state is carried by aria-pressed, which .a-pill styles.
  const chip = "a-pill";

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className="mr-1 text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase">
          Exam
        </span>
        {exams.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setExam(f.key)}
            aria-pressed={exam === f.key}
            className={chip}
          >
            {f.label}
            <span className={exam === f.key ? "opacity-60" : "text-muted"}>
              {" "}
              {f.count}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className="mr-1 text-[11.5px] font-semibold tracking-[0.06em] text-muted uppercase">
          Section
        </span>
        {skills.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setSkill(f.key)}
            aria-pressed={skill === f.key}
            className={chip}
          >
            {f.label}
            <span className={skill === f.key ? "opacity-60" : "text-muted"}>
              {" "}
              {f.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filtering is done in CSS so the server keeps rendering the rows. */}
      <style>{`
        ${exam === "all" ? "" : `#papers > li:not([data-exam="${exam}"]) { display: none; }`}
        ${skill === "all" ? "" : `#papers > li:not([data-skill="${skill}"]) { display: none; }`}
      `}</style>

      <ul id="papers" className="mt-6 space-y-3">
        {children}
      </ul>
    </>
  );
}

/** The section's own colour, so a glance is enough to tell them apart. */
export function SkillBadge({ skill }: { skill: string }) {
  // Mixed from the accent rather than Tailwind's slate palette, so each tone
  // sits correctly on both the light and the dark admin surface.
  const hue =
    { reading: 220, listening: 280, writing: 40, speaking: 150 }[skill] ?? 220;
  const name = skill.charAt(0).toUpperCase() + skill.slice(1).toLowerCase();

  return (
    <span
      className="a-badge"
      style={{
        background: `color-mix(in oklab, hsl(${hue} 70% 50%) 14%, var(--card))`,
        color: `color-mix(in oklab, hsl(${hue} 70% 42%) 86%, var(--foreground))`,
      }}
    >
      {name}
    </span>
  );
}
