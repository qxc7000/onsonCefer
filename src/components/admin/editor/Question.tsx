"use client";

import { Editable } from "@/components/admin/Editable";
import type { Problem } from "@/lib/exam/validate";
import type { Q } from "./types";

/**
 * One question, drawn as the candidate sees it, with the answer key in a
 * faint strip beneath that their page never renders.
 *
 * Every save sends only the field that changed. Sending the whole question
 * means sending a copy read before the last keystroke, so clicking an option
 * would quietly undo the sentence just typed.
 */
export function Question({
  q,
  letters,
  tfLabels,
  problems,
  onSave,
  onDelete,
  onEnter,
}: {
  q: Q;
  /** The part's lettered list, for a matching question's answer. */
  letters: string[];
  /** True/False wording, which differs between the information and views sets. */
  tfLabels: { value: string; label: string }[];
  /** What the validator says about this question, if the author has earned it. */
  problems: Problem[];
  onSave: (changed: Record<string, string>) => void;
  onDelete: () => void;
  /** Enter at the end of the last field adds the next question of this kind. */
  onEnter: () => void;
}) {
  const enter = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      (event.target as HTMLElement).blur();
      onEnter();
    }
  };

  return (
    <div className="group relative grid grid-cols-[1.75rem_1fr_1.25rem] gap-x-2 py-2.5">
      <span className="a-num pt-px text-[13.5px] font-semibold text-muted">
        {q.number}
      </span>

      <div className="exam-type min-w-0 text-[15px] leading-7">
        {q.kind === "CHOICE" && (
          <>
            <Editable
              value={q.prompt ?? ""}
              placeholder="Question"
              onSave={(prompt) => onSave({ prompt })}
              className="block"
            />
            <div className="mt-1.5 space-y-0.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-baseline gap-2">
                  <button
                    type="button"
                    onClick={() => onSave({ answerIndex: String(i) })}
                    aria-pressed={q.answerIndex === i}
                    title="Mark as the answer"
                    className={`mt-0.5 grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full text-[10px] font-semibold transition-colors ${
                      q.answerIndex === i
                        ? "bg-accent text-accent-ink"
                        : "text-[var(--faint)] ring-1 ring-[var(--field)] ring-inset hover:ring-[var(--accent)]"
                    }`}
                  >
                    {String.fromCharCode(65 + i)}
                  </button>
                  <Editable
                    value={q.choices[i] ?? ""}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    multiline={false}
                    onSave={(text) =>
                      onSave({ choiceIndex: String(i), choiceText: text })
                    }
                    className="min-w-0 flex-1"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {q.kind === "TRUE_FALSE" && (
          <>
            <div onKeyDown={enter}>
              <Editable
                value={q.prompt ?? ""}
                placeholder="Statement"
                onSave={(prompt) => onSave({ prompt })}
                className="block"
              />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {tfLabels.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onSave({ answerTf: option.value })}
                  aria-pressed={q.answerTf === option.value}
                  className={`rounded-full px-2.5 py-0.5 text-[12px] transition-colors ${
                    q.answerTf === option.value
                      ? "bg-accent font-medium text-accent-ink"
                      : "text-muted ring-1 ring-[var(--field)] ring-inset hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </>
        )}

        {q.kind === "MATCH" && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <div onKeyDown={enter} className="min-w-[7rem]">
              <Editable
                value={q.label ?? ""}
                placeholder="Paragraph A"
                multiline={false}
                onSave={(label) => onSave({ label })}
              />
            </div>
            {letters.length === 0 ? (
              <span className="text-[12px] text-[var(--faint)] italic">
                add the lettered list first
              </span>
            ) : (
              <div className="flex flex-wrap gap-1">
                {letters.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => onSave({ answerLetter: letter })}
                    aria-pressed={q.answerLetter === letter}
                    className={`h-[22px] w-[22px] rounded-full text-[11.5px] font-semibold transition-colors ${
                      q.answerLetter === letter
                        ? "bg-accent text-accent-ink"
                        : "text-[var(--faint)] ring-1 ring-[var(--field)] ring-inset hover:text-foreground"
                    }`}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {q.kind === "GAP" && (
          <>
            <Editable
              value={q.sentence ?? ""}
              placeholder={`Sentence with {${q.number}} — or leave empty if the gap is in the passage`}
              onSave={(sentence) => onSave({ sentence })}
              className="block"
            />
            <div
              onKeyDown={enter}
              className="mt-1 flex flex-wrap items-baseline gap-2 text-[12.5px]"
            >
              <span className="text-[var(--faint)]">Answer</span>
              <Editable
                value={q.accepted.join(" / ")}
                placeholder="the answer / a variant"
                multiline={false}
                onSave={(accepted) => onSave({ accepted })}
                className="font-medium"
              />
            </div>
          </>
        )}

        {problems.length > 0 && (
          <ul className="mt-1.5 space-y-0.5">
            {problems.map((problem, i) => (
              <li
                key={i}
                className={`text-[12px] ${
                  problem.level === "error"
                    ? "text-[var(--bad)]"
                    : "text-[var(--faint)]"
                }`}
              >
                {problem.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete question ${q.number}`}
        className="mt-0.5 hidden h-5 w-5 place-items-center self-start rounded text-[13px] text-[var(--faint)] hover:text-[var(--bad)] group-hover:grid"
      >
        ×
      </button>
    </div>
  );
}
