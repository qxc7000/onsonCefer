"use client";

import { useState } from "react";
import { Trash2, X as XIcon } from "lucide-react";
import { Button, Field, Input, Segmented, Select, cn } from "@/components/admin/ui";
import type { Problem } from "@/lib/exam/validate";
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
    <div className="border-t border-zinc-950/[0.06] p-4 first:border-t-0" id={`q-${q.number}`}>
      <div className="mb-2.5 flex items-center gap-2">
        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-zinc-700">Q{q.number}</span>
        <span className="flex-1" />
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onDelete}
          title="Delete question"
          aria-label={`Delete question ${q.number}`}
        >
          <Trash2 />
        </Button>
      </div>

      {q.kind === "CHOICE" && (
        <>
          <Field label="Question">
            <Input defaultValue={q.prompt ?? ""} placeholder="Question text" onBlur={save("prompt")} />
          </Field>
          <Field label="Options" hint="Select the circle next to the correct option.">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="mb-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSave({ answerIndex: String(i) })}
                  title="Mark as correct"
                  aria-label={`Mark ${LETTER(i)} correct`}
                  aria-pressed={q.answerIndex === i}
                  className={cn(
                    "grid size-[18px] shrink-0 place-items-center rounded-full bg-white ring-[1.5px] ring-inset transition-colors",
                    q.answerIndex === i
                      ? "ring-blue-600 after:size-2 after:rounded-full after:bg-blue-600 after:content-['']"
                      : "ring-zinc-950/20 hover:ring-zinc-950/40",
                  )}
                />
                <span className="w-4 shrink-0 text-center text-[13px] font-semibold text-zinc-500">{LETTER(i)}</span>
                <Input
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
            <Input defaultValue={q.prompt ?? ""} placeholder="Statement" onKeyDown={last} onBlur={save("prompt")} />
          </Field>
          <Field label="Answer">
            <Segmented
              full
              value={q.answerTf ?? ""}
              onChange={(value) => onSave({ answerTf: value })}
              options={tfLabels.map((option) => ({ value: option.value, label: option.label }))}
            />
          </Field>
        </>
      )}

      {q.kind === "MATCH" && (
        <div className={grid2}>
          <Field label="Label">
            <Input defaultValue={q.label ?? ""} placeholder="e.g. Paragraph A" onKeyDown={last} onBlur={save("label")} />
          </Field>
          <Field label="Answer">
            <Select
              value={q.answerLetter ?? ""}
              onChange={(event) => onSave({ answerLetter: event.target.value })}
            >
              <option value="">Select letter</option>
              {letters.map((letter) => (
                <option key={letter} value={letter}>
                  {letter}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      {q.kind === "GAP" && (
        <>
          <Field
            label="Sentence"
            hint={`Include {${q.number}} where the gap goes. Leave empty if the gap is in the passage.`}
          >
            <Input
              defaultValue={q.sentence ?? ""}
              placeholder={`e.g. The produce is sold to {${q.number}}.`}
              onBlur={save("sentence")}
            />
          </Field>
          <div className={grid2}>
            <Field label="Accepted answers">
              <Chips
                values={q.accepted}
                onChange={(next) => onSave({ accepted: next.join(" / ") })}
                onEnterEmpty={onEnter}
              />
            </Field>
            <Field label="Word limit">
              <Select
                value={q.maxWords === null ? "" : String(q.maxWords)}
                onChange={(event) => onSave({ maxWords: event.target.value })}
              >
                <option value="">None</option>
                <option value="1">One word</option>
                <option value="2">Two words</option>
                <option value="3">Three words</option>
              </Select>
            </Field>
          </div>
        </>
      )}

      {error && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700 ring-1 ring-inset ring-red-600/15">{error.message}</p>
      )}
      {!error && warning && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 ring-1 ring-inset ring-amber-600/20">
          {warning.message}
        </p>
      )}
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
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg bg-white px-1.5 py-1 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-inset ring-zinc-950/10 focus-within:ring-2 focus-within:ring-blue-600">
      {values.map((value, i) => (
        <span key={`${value}-${i}`} className="inline-flex h-6 items-center gap-0.5 rounded bg-zinc-100 py-0 pl-2 pr-1 text-[13px] text-zinc-800">
          {value}
          <button
            type="button"
            aria-label={`Remove ${value}`}
            onClick={() => onChange(values.filter((_, k) => k !== i))}
            className="grid size-[18px] place-items-center rounded text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
          >
            <XIcon className="size-3" />
          </button>
        </span>
      ))}
      <input
        className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-zinc-400"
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

/** A wide control beside a narrow one: a sentence and its word limit. */
const grid2 = "grid grid-cols-[minmax(0,1fr)_200px] gap-3 max-sm:grid-cols-1";
