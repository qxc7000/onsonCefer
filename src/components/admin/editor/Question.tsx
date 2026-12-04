"use client";

import { Editable } from "@/components/admin/Editable";
import type { Problem } from "@/lib/exam/validate";
import type { Q } from "./types";

const KIND_NAME: Record<string, string> = {
  CHOICE: "Multiple choice",
  TRUE_FALSE: "True / False / Not Given",
  MATCH: "Matching",
  GAP: "Gap fill",
};

/**
 * One question, as a card.
 *
 * The answer key sits inside it, which the candidate's page never renders,
 * and whatever the validator says about this question sits underneath —
 * next to the field it is about rather than in a list somewhere else.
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
  letters: string[];
  tfLabels: { value: string; label: string }[];
  problems: Problem[];
  onSave: (changed: Record<string, string>) => void;
  onDelete: () => void;
  onEnter: () => void;
}) {
  // Enter in the last field writes the next question of the same kind.
  const enter = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      (event.target as HTMLElement).blur();
      onEnter();
    }
  };

  const error = problems.find((p) => p.level === "error");
  const warning = problems.find((p) => p.level === "warning");

  return (
    <div className="qi">
      <div className="qh">
        <span className="qn">{q.number}</span>
        <span className="muted sm">{KIND_NAME[q.kind] ?? q.kind}</span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete question ${q.number}`}
          className="btn ico sm"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
          </svg>
        </button>
      </div>

      {q.kind === "CHOICE" && (
        <>
          <Editable
            value={q.prompt ?? ""}
            placeholder="Question text"
            onSave={(prompt) => onSave({ prompt })}
            className="ce"
          />
          <div className="mt-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="orow">
                <button
                  type="button"
                  onClick={() => onSave({ answerIndex: String(i) })}
                  aria-pressed={q.answerIndex === i}
                  title="Mark as correct"
                  className={`radio${q.answerIndex === i ? " on" : ""}`}
                />
                <span className="olet">{String.fromCharCode(65 + i)}</span>
                <Editable
                  value={q.choices[i] ?? ""}
                  placeholder="Option text"
                  multiline={false}
                  onSave={(text) => onSave({ choiceIndex: String(i), choiceText: text })}
                  className="ce"
                />
              </div>
            ))}
          </div>
          <p className="hint">Select the circle next to the correct option.</p>
        </>
      )}

      {q.kind === "TRUE_FALSE" && (
        <>
          <div onKeyDown={enter}>
            <Editable
              value={q.prompt ?? ""}
              placeholder="Statement"
              onSave={(prompt) => onSave({ prompt })}
              className="ce"
            />
          </div>
          <div className="mt-2.5">
            <span className="seg full">
              {tfLabels.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onSave({ answerTf: option.value })}
                  aria-pressed={q.answerTf === option.value}
                  className={q.answerTf === option.value ? "on" : undefined}
                >
                  {option.label}
                </button>
              ))}
            </span>
          </div>
        </>
      )}

      {q.kind === "MATCH" && (
        <>
          <div onKeyDown={enter}>
            <Editable
              value={q.label ?? ""}
              placeholder="e.g. Paragraph A"
              multiline={false}
              onSave={(label) => onSave({ label })}
              className="ce"
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {letters.length === 0 ? (
              <span className="hint">Add the lettered list above first.</span>
            ) : (
              letters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => onSave({ answerLetter: letter })}
                  aria-pressed={q.answerLetter === letter}
                  className={`btn sm ${q.answerLetter === letter ? "pri" : "out"}`}
                >
                  {letter}
                </button>
              ))
            )}
          </div>
        </>
      )}

      {q.kind === "GAP" && (
        <>
          <Editable
            value={q.sentence ?? ""}
            placeholder={`Sentence with {${q.number}} — leave empty if the gap is in the passage`}
            onSave={(sentence) => onSave({ sentence })}
            className="ce"
          />
          <p className="lbl mt-2.5">Accepted answers</p>
          <div onKeyDown={enter}>
            <Editable
              value={q.accepted.join(" / ")}
              placeholder="the answer / a variant"
              multiline={false}
              onSave={(accepted) => onSave({ accepted })}
              className="ce"
            />
          </div>
          <p className="hint">
            Separate answers that both earn the mark with /. Or press Enter in
            the last field to add the next question.
          </p>
        </>
      )}

      {error && (
        <p className="err">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          {error.message}
        </p>
      )}
      {!error && warning && <p className="err w">{warning.message}</p>}
    </div>
  );
}
