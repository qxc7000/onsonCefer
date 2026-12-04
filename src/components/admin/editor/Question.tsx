"use client";

import { useState } from "react";
import type { Problem } from "@/lib/exam/validate";
import { Field } from "./Field";
import type { Q } from "./types";

const LETTER = (i: number) => String.fromCharCode(65 + i);

/**
 * One question inside its group's card.
 *
 * Only the passage is written in place; a question is a set of ordinary
 * controls, because its parts are a prompt, a list of options and an answer
 * rather than a run of prose. Each saves when focus leaves it.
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
  /** True/False wording, which differs between the two variants. */
  tfLabels: { value: string; label: string }[];
  problems: Problem[];
  onSave: (changed: Record<string, string>) => void;
  onDelete: () => void;
  /** Enter in the last field writes the next question of the same kind. */
  onEnter: () => void;
}) {
  const error = problems.find((p) => p.level === "error");
  const warning = problems.find((p) => p.level === "warning");

  const last = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
      onEnter();
    }
  };

  const save =
    (name: string) => (event: React.FocusEvent<HTMLInputElement>) =>
      onSave({ [name]: event.target.value });

  return (
    <div className="qi" id={`q-${q.number}`}>
      <div className="qh">
        <span className="qn">Q{q.number}</span>
        <span className="sp" />
        <button
          type="button"
          onClick={onDelete}
          title="Delete question"
          aria-label={`Delete question ${q.number}`}
          className="btn ico sm"
        >
          <Trash />
        </button>
      </div>

      {q.kind === "CHOICE" && (
        <>
          <Field label="Question">
            <input
              className="input"
              defaultValue={q.prompt ?? ""}
              placeholder="Question text"
              onBlur={save("prompt")}
            />
          </Field>
          <Field label="Options" hint="Select the circle next to the correct option.">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="orow">
                <button
                  type="button"
                  onClick={() => onSave({ answerIndex: String(i) })}
                  title="Mark as correct"
                  aria-label={`Mark ${LETTER(i)} correct`}
                  aria-pressed={q.answerIndex === i}
                  className={`radio${q.answerIndex === i ? " on" : ""}`}
                />
                <span className="olet">{LETTER(i)}</span>
                <input
                  className="input"
                  defaultValue={q.choices[i] ?? ""}
                  placeholder={`Option ${LETTER(i)}`}
                  onKeyDown={i === 3 ? last : undefined}
                  onBlur={(event) =>
                    onSave({ choiceIndex: String(i), choiceText: event.target.value })
                  }
                />
              </div>
            ))}
          </Field>
        </>
      )}

      {q.kind === "TRUE_FALSE" && (
        <>
          <Field label="Statement">
            <input
              className="input"
              defaultValue={q.prompt ?? ""}
              placeholder="Statement"
              onKeyDown={last}
              onBlur={save("prompt")}
            />
          </Field>
          <Field label="Answer">
            <div className="seg full">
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
            </div>
          </Field>
        </>
      )}

      {q.kind === "MATCH" && (
        <div className="grid2">
          <Field label="Label">
            <input
              className="input"
              defaultValue={q.label ?? ""}
              placeholder="e.g. Paragraph A"
              onKeyDown={last}
              onBlur={save("label")}
            />
          </Field>
          <Field label="Answer">
            <select
              className="select"
              value={q.answerLetter ?? ""}
              onChange={(event) => onSave({ answerLetter: event.target.value })}
            >
              <option value="">Select letter</option>
              {letters.map((letter) => (
                <option key={letter} value={letter}>
                  {letter}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      {q.kind === "GAP" && (
        <>
          <Field
            label="Sentence"
            hint={`Include {${q.number}} where the gap goes. Leave empty if the gap is in the passage.`}
          >
            <input
              className="input"
              defaultValue={q.sentence ?? ""}
              placeholder={`e.g. The produce is sold to {${q.number}}.`}
              onBlur={save("sentence")}
            />
          </Field>
          <div className="grid2">
            <Field label="Accepted answers">
              <Chips
                values={q.accepted}
                onChange={(next) => onSave({ accepted: next.join(" / ") })}
                onEnterEmpty={onEnter}
              />
            </Field>
            <Field label="Word limit">
              <select
                className="select"
                value={q.maxWords === null ? "" : String(q.maxWords)}
                onChange={(event) => onSave({ maxWords: event.target.value })}
              >
                <option value="">None</option>
                <option value="1">One word</option>
                <option value="2">Two words</option>
                <option value="3">Three words</option>
              </select>
            </Field>
          </div>
        </>
      )}

      {error && <div className="err">{error.message}</div>}
      {!error && warning && <div className="err w">{warning.message}</div>}
    </div>
  );
}

/**
 * The accepted answers, which are a list and so are edited as chips.
 *
 * A single text box with slashes in it would be shorter to build and worse
 * to use: you cannot see at a glance how many answers there are, and
 * deleting one means finding the right slash.
 */
function Chips({
  values,
  onChange,
  onEnterEmpty,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  /** Enter on an empty box means "this question is done, write the next". */
  onEnterEmpty: () => void;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const word = draft.trim();
    if (word === "") return false;
    onChange([...values, word]);
    setDraft("");
    return true;
  };

  return (
    <div className="tags">
      {values.map((value, i) => (
        <span key={`${value}-${i}`} className="tag">
          {value}
          <button
            type="button"
            aria-label={`Remove ${value}`}
            onClick={() => onChange(values.filter((_, k) => k !== i))}
          >
            <X />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={values.length ? "Add another" : "Type and press Enter"}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!add()) onEnterEmpty();
          }
          // Backspace in an empty box takes the last chip back.
          if (event.key === "Backspace" && draft === "" && values.length > 0) {
            onChange(values.slice(0, -1));
          }
        }}
        onBlur={add}
      />
    </div>
  );
}

const Trash = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
  </svg>
);

const X = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);
